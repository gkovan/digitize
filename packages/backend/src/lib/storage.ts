/** S3 access: pre-signed PUT/GET URLs and HeadObject existence checks. */

import {
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { logInfo } from './logger.js';

const PRESIGN_SECONDS = 15 * 60; // 15 minutes

// WHEN_REQUIRED keeps the browser PUT simple: no checksum header is demanded.
const s3 = new S3Client({ requestChecksumCalculation: 'WHEN_REQUIRED' });

/** A pre-signed PUT URL (15 minutes) for a browser upload. */
export async function presignUpload(bucket: string, key: string): Promise<string> {
  logInfo('storage.presignUpload', { key });
  const command = new PutObjectCommand({ Bucket: bucket, Key: key });
  return getSignedUrl(s3, command, { expiresIn: PRESIGN_SECONDS });
}

/** True when the object exists; false on a 404/NotFound; rethrows otherwise. */
export async function objectExists(bucket: string, key: string): Promise<boolean> {
  try {
    await s3.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
    return true;
  } catch (error) {
    if (error instanceof Error) {
      const name = error.name;
      const status = (error as { $metadata?: { httpStatusCode?: number } }).$metadata
        ?.httpStatusCode;
      if (name === 'NotFound' || name === 'NoSuchKey' || status === 404) {
        return false;
      }
    }
    throw error;
  }
}

/**
 * A pre-signed GET URL (15 minutes) that forces a download with the given
 * original file name.
 */
export async function presignDownload(
  bucket: string,
  key: string,
  originalFileName: string,
): Promise<string> {
  logInfo('storage.presignDownload', { key });
  const encoded = encodeURIComponent(originalFileName);
  const command = new GetObjectCommand({
    Bucket: bucket,
    Key: key,
    ResponseContentDisposition: `attachment; filename*=UTF-8''${encoded}`,
  });
  return getSignedUrl(s3, command, { expiresIn: PRESIGN_SECONDS });
}
