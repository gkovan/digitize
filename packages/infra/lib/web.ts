import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Duration } from 'aws-cdk-lib';
import {
  AllowedMethods,
  CachePolicy,
  Distribution,
  HttpVersion,
  PriceClass,
  ResponseHeadersPolicy,
  S3OriginAccessControl,
  ViewerProtocolPolicy,
} from 'aws-cdk-lib/aws-cloudfront';
import { S3BucketOrigin } from 'aws-cdk-lib/aws-cloudfront-origins';
import { BucketDeployment, Source } from 'aws-cdk-lib/aws-s3-deployment';
import { Construct } from 'constructs';
import type { Bucket } from 'aws-cdk-lib/aws-s3';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_FRONTEND_DIST = path.resolve(__dirname, '../../frontend/dist');

/** Resolves the built-SPA directory, overridable with the `frontendDist` context. */
function resolveFrontendDist(scope: Construct): string {
  const override = scope.node.tryGetContext('frontendDist') as string | undefined;
  return override ? path.resolve(override) : DEFAULT_FRONTEND_DIST;
}

/** CloudFront distribution serving the staff SPA from the web bucket via OAC. */
export class DigitizeWebDistribution extends Construct {
  readonly distribution: Distribution;
  readonly url: string;

  constructor(scope: Construct, id: string, props: { webBucket: Bucket; nameSuffix?: string }) {
    super(scope, id);

    // Origin access control names are global in CloudFront, and the generated
    // one is the same in every region, so suffixed environments name their own.
    // PROD keeps the generated name.
    const originAccessControl = props.nameSuffix
      ? new S3OriginAccessControl(this, 'OriginAccessControl', {
          originAccessControlName: `digitize-web${props.nameSuffix}`,
        })
      : undefined;
    const origin = S3BucketOrigin.withOriginAccessControl(props.webBucket, { originAccessControl });

    this.distribution = new Distribution(this, 'Distribution', {
      comment: 'digitize-web',
      defaultRootObject: 'index.html',
      httpVersion: HttpVersion.HTTP2_AND_3,
      priceClass: PriceClass.PRICE_CLASS_100,
      defaultBehavior: {
        origin,
        viewerProtocolPolicy: ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
        allowedMethods: AllowedMethods.ALLOW_GET_HEAD,
        cachePolicy: CachePolicy.CACHING_OPTIMIZED,
        responseHeadersPolicy: ResponseHeadersPolicy.SECURITY_HEADERS,
      },
      // SPA fallback: a 403/404 from the origin returns index.html with 200.
      errorResponses: [
        {
          httpStatus: 403,
          responseHttpStatus: 200,
          responsePagePath: '/index.html',
          ttl: Duration.seconds(0),
        },
        {
          httpStatus: 404,
          responseHttpStatus: 200,
          responsePagePath: '/index.html',
          ttl: Duration.seconds(0),
        },
      ],
    });

    this.url = `https://${this.distribution.distributionDomainName}`;
  }
}

interface WebDeploymentProps {
  webBucket: Bucket;
  distribution: Distribution;
  config: {
    region: string;
    userPoolId: string;
    clientId: string;
    cognitoDomain: string;
    apiUrl: string;
  };
}

/** Uploads the built SPA and writes config.json, then invalidates the CDN. */
export class DigitizeWebDeployment extends Construct {
  constructor(scope: Construct, id: string, props: WebDeploymentProps) {
    super(scope, id);

    // The CloudFront invalidation path uses the `invalidation_completed`
    // waiter, which the local emulator doesn't implement. For `-c localDev=true`
    // deploys, skip the invalidation (nothing browses the CDN locally); the SPA
    // still uploads to the bucket. Production keeps distribution invalidation.
    const localDev =
      this.node.tryGetContext('localDev') === true ||
      this.node.tryGetContext('localDev') === 'true';

    new BucketDeployment(this, 'Deployment', {
      destinationBucket: props.webBucket,
      ...(localDev
        ? {}
        : { distribution: props.distribution, distributionPaths: ['/*'] }),
      memoryLimit: 256,
      sources: [
        Source.asset(resolveFrontendDist(this)),
        Source.jsonData('config.json', props.config),
      ],
    });
  }
}
