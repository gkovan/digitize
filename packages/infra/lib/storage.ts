import { Duration, RemovalPolicy, Stack } from 'aws-cdk-lib';
import {
  BlockPublicAccess,
  Bucket,
  BucketAccessControl,
  BucketEncryption,
  HttpMethods,
  ObjectOwnership,
} from 'aws-cdk-lib/aws-s3';
import { Construct } from 'constructs';

/** The files bucket (customer downloads) and the web bucket (staff SPA). */
export class DigitizeStorage extends Construct {
  readonly filesBucket: Bucket;
  readonly webBucket: Bucket;

  constructor(scope: Construct, id: string, props: { nameSuffix?: string } = {}) {
    super(scope, id);

    const account = Stack.of(this).account;
    const suffix = props.nameSuffix ?? '';

    const common = {
      blockPublicAccess: BlockPublicAccess.BLOCK_ALL,
      encryption: BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      objectOwnership: ObjectOwnership.BUCKET_OWNER_ENFORCED,
      accessControl: BucketAccessControl.PRIVATE,
      removalPolicy: RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
    } as const;

    this.filesBucket = new Bucket(this, 'FilesBucket', {
      bucketName: `digitize-files-${account}${suffix}`,
      lifecycleRules: [{ abortIncompleteMultipartUploadAfter: Duration.days(7) }],
      ...common,
    });

    this.webBucket = new Bucket(this, 'WebBucket', {
      bucketName: `digitize-web-${account}${suffix}`,
      ...common,
    });
  }

  /**
   * Allows browser pre-signed PUT uploads to the files bucket from the given
   * CloudFront web origin only.
   */
  allowBrowserUploadsFrom(webOrigin: string): void {
    this.filesBucket.addCorsRule({
      allowedMethods: [HttpMethods.PUT],
      allowedOrigins: [webOrigin],
      allowedHeaders: ['*'],
      exposedHeaders: ['ETag'],
      maxAge: 3000,
    });
  }
}
