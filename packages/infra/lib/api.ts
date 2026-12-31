import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Duration } from 'aws-cdk-lib';
import {
  CorsHttpMethod,
  HttpApi,
  HttpMethod,
  HttpRoute,
  HttpRouteKey,
} from 'aws-cdk-lib/aws-apigatewayv2';
import { HttpUserPoolAuthorizer } from 'aws-cdk-lib/aws-apigatewayv2-authorizers';
import { HttpLambdaIntegration } from 'aws-cdk-lib/aws-apigatewayv2-integrations';
import { PolicyStatement } from 'aws-cdk-lib/aws-iam';
import { Architecture, Runtime } from 'aws-cdk-lib/aws-lambda';
import { NodejsFunction, OutputFormat } from 'aws-cdk-lib/aws-lambda-nodejs';
import { Construct } from 'constructs';
import type { DigitizeAuth } from './auth.js';
import type { DigitizeData } from './data.js';
import type { DigitizeStorage } from './storage.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BACKEND_SRC = path.resolve(__dirname, '../../backend/src/handlers');

interface ApiProps {
  data: DigitizeData;
  storage: DigitizeStorage;
  auth: DigitizeAuth;
  webOrigin: string;
  senderEmail: string;
  sendEmailStatement: PolicyStatement;
}

/** HTTP API, two Lambda functions, routes, the JWT authorizer and IAM grants. */
export class DigitizeApi extends Construct {
  readonly httpApi: HttpApi;
  readonly apiUrl: string;

  constructor(scope: Construct, id: string, props: ApiProps) {
    super(scope, id);

    const { data, storage, auth } = props;

    const commonFnProps = {
      runtime: Runtime.NODEJS_22_X,
      architecture: Architecture.ARM_64,
      memorySize: 512,
      timeout: Duration.seconds(15),
      bundling: {
        minify: true,
        sourceMap: true,
        format: OutputFormat.CJS,
        target: 'node22',
        externalModules: [] as string[],
      },
      environment: {
        NODE_OPTIONS: '--enable-source-maps',
      },
    } as const;

    // The API endpoint is needed as LINK_BASE_URL, but the function is created
    // before the API exists. The endpoint is set via an environment variable
    // after the API is built (addEnvironment below).
    const apiFn = new NodejsFunction(this, 'ApiFunction', {
      ...commonFnProps,
      functionName: 'digitize-api',
      entry: path.join(BACKEND_SRC, 'api.ts'),
      environment: {
        ...commonFnProps.environment,
        CUSTOMER_TABLE: data.customerTable.tableName,
        REQUEST_TABLE: data.requestTable.tableName,
        ITEM_TABLE: data.itemTable.tableName,
        LINK_TABLE: data.linkTable.tableName,
        ACCOUNT_TABLE: data.accountTable.tableName,
        FILES_BUCKET: storage.filesBucket.bucketName,
        SENDER_EMAIL: props.senderEmail,
      },
    });

    const downloadFn = new NodejsFunction(this, 'DownloadFunction', {
      ...commonFnProps,
      functionName: 'digitize-download',
      entry: path.join(BACKEND_SRC, 'download.ts'),
      environment: {
        ...commonFnProps.environment,
        CUSTOMER_TABLE: data.customerTable.tableName,
        REQUEST_TABLE: data.requestTable.tableName,
        ITEM_TABLE: data.itemTable.tableName,
        LINK_TABLE: data.linkTable.tableName,
        ACCOUNT_TABLE: data.accountTable.tableName,
        FILES_BUCKET: storage.filesBucket.bucketName,
        SENDER_EMAIL: props.senderEmail,
        USER_POOL_ID: auth.userPool.userPoolId,
      },
    });

    // ---- IAM grants (least privilege) ----
    // digitize-api
    data.customerTable.grantReadWriteData(apiFn);
    data.requestTable.grantReadWriteData(apiFn);
    data.itemTable.grantReadWriteData(apiFn);
    data.linkTable.grantWriteData(apiFn);
    data.accountTable.grantReadData(apiFn);
    storage.filesBucket.grantPut(apiFn);
    storage.filesBucket.grantRead(apiFn);
    apiFn.addToRolePolicy(props.sendEmailStatement);

    // digitize-download
    data.customerTable.grantReadData(downloadFn);
    data.requestTable.grantReadWriteData(downloadFn);
    data.itemTable.grantReadWriteData(downloadFn);
    data.linkTable.grantReadData(downloadFn);
    data.accountTable.grantReadData(downloadFn);
    storage.filesBucket.grantRead(downloadFn);
    downloadFn.addToRolePolicy(props.sendEmailStatement);
    // The download notice goes to the owning provider's sign-in email.
    auth.userPool.grant(downloadFn, 'cognito-idp:AdminGetUser');

    // ---- HTTP API ----
    this.httpApi = new HttpApi(this, 'HttpApi', {
      apiName: 'digitize-api',
      createDefaultStage: false,
      corsPreflight: {
        allowOrigins: [props.webOrigin],
        allowMethods: [CorsHttpMethod.GET, CorsHttpMethod.POST, CorsHttpMethod.OPTIONS],
        allowHeaders: ['authorization', 'content-type'],
        maxAge: Duration.hours(1),
      },
    });

    this.httpApi.addStage('DefaultStage', {
      stageName: '$default',
      autoDeploy: true,
      throttle: { rateLimit: 20, burstLimit: 50 },
    });

    this.apiUrl = this.httpApi.apiEndpoint;

    const authorizer = new HttpUserPoolAuthorizer('digitize-staff-jwt', auth.userPool, {
      authorizerName: 'digitize-staff-jwt',
      userPoolClients: [auth.userPoolClient],
    });

    const apiIntegration = new HttpLambdaIntegration('ApiIntegration', apiFn);
    const downloadIntegration = new HttpLambdaIntegration('DownloadIntegration', downloadFn);

    const staffRoutes: Array<{ method: HttpMethod; path: string }> = [
      { method: HttpMethod.GET, path: '/api/customers' },
      { method: HttpMethod.POST, path: '/api/customers' },
      { method: HttpMethod.GET, path: '/api/customers/{customerId}' },
      { method: HttpMethod.POST, path: '/api/customers/{customerId}/requests' },
      { method: HttpMethod.GET, path: '/api/requests/{requestId}' },
      { method: HttpMethod.POST, path: '/api/requests/{requestId}/items' },
      { method: HttpMethod.POST, path: '/api/items/{itemId}/upload-url' },
      { method: HttpMethod.POST, path: '/api/items/{itemId}/upload-complete' },
      { method: HttpMethod.POST, path: '/api/requests/{requestId}/send-links' },
    ];

    for (const route of staffRoutes) {
      this.httpApi.addRoutes({
        path: route.path,
        methods: [route.method],
        integration: apiIntegration,
        authorizer,
      });
    }

    // Public download route: no authorizer.
    new HttpRoute(this, 'DownloadRoute', {
      httpApi: this.httpApi,
      routeKey: HttpRouteKey.with('/d/{token}', HttpMethod.GET),
      integration: downloadIntegration,
    });

    // Now that the API endpoint is known, give the staff API its base URL for links.
    apiFn.addEnvironment('LINK_BASE_URL', this.apiUrl);
  }
}
