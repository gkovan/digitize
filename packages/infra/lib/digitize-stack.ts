import { CfnOutput, Stack, Tags, type StackProps } from 'aws-cdk-lib';
import { Construct } from 'constructs';
import { DigitizeApi } from './api.js';
import { DigitizeAuth } from './auth.js';
import { DigitizeData } from './data.js';
import { DigitizeEmail } from './ses.js';
import { DigitizeStorage } from './storage.js';
import { DigitizeWebDeployment, DigitizeWebDistribution } from './web.js';

export interface DigitizeStackProps extends StackProps {
  senderEmail: string;
  notifyEmail: string;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** The single `digitize-stack` CloudFormation stack. */
export class DigitizeStack extends Stack {
  constructor(scope: Construct, id: string, props: DigitizeStackProps) {
    super(scope, id, props);

    // Validate the email inputs up front.
    if (!EMAIL_RE.test(props.senderEmail)) {
      throw new Error(
        'senderEmail is required and must be a valid email address (pass -c senderEmail=...)',
      );
    }
    if (!EMAIL_RE.test(props.notifyEmail)) {
      throw new Error(
        'notifyEmail is required and must be a valid email address (pass -c notifyEmail=...)',
      );
    }

    Tags.of(this).add('app', 'digitize');

    const data = new DigitizeData(this, 'Data');
    const storage = new DigitizeStorage(this, 'Storage');

    const web = new DigitizeWebDistribution(this, 'Web', {
      webBucket: storage.webBucket,
    });

    // The web origin feeds uploads CORS, Cognito callback/logout URLs and API CORS.
    storage.allowBrowserUploadsFrom(web.url);

    const auth = new DigitizeAuth(this, 'Auth', {
      callbackUrl: `${web.url}/`,
      logoutUrl: `${web.url}/`,
    });

    const email = new DigitizeEmail(this, 'Email', {
      senderEmail: props.senderEmail,
      notifyEmail: props.notifyEmail,
    });

    const api = new DigitizeApi(this, 'Api', {
      data,
      storage,
      auth,
      webOrigin: web.url,
      senderEmail: props.senderEmail,
      notifyEmail: props.notifyEmail,
      sendEmailStatement: email.sendEmailStatement,
    });

    const cognitoDomain = `https://${auth.cognitoDomainPrefix}.auth.${this.region}.amazoncognito.com`;

    new DigitizeWebDeployment(this, 'WebDeployment', {
      webBucket: storage.webBucket,
      distribution: web.distribution,
      config: {
        region: this.region,
        userPoolId: auth.userPool.userPoolId,
        clientId: auth.userPoolClient.userPoolClientId,
        cognitoDomain,
        apiUrl: api.apiUrl,
      },
    });

    new CfnOutput(this, 'WebUrl', { value: web.url });
    new CfnOutput(this, 'ApiUrl', { value: api.apiUrl });
    new CfnOutput(this, 'UserPoolId', { value: auth.userPool.userPoolId });
    new CfnOutput(this, 'FilesBucketName', { value: storage.filesBucket.bucketName });
  }
}
