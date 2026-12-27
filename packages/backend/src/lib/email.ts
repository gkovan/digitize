/** Plain-text email via Amazon SES v2. */

import { SendEmailCommand, SESv2Client } from '@aws-sdk/client-sesv2';
import { logError, logInfo } from './logger.js';

const ses = new SESv2Client({});

/**
 * Sends a plain-text email. Returns true on success, false on failure (the
 * caller decides whether a failure is fatal). Never logs recipients' content.
 */
export async function sendPlainTextEmail(params: {
  from: string;
  to: string;
  subject: string;
  body: string;
}): Promise<boolean> {
  try {
    await ses.send(
      new SendEmailCommand({
        FromEmailAddress: params.from,
        Destination: { ToAddresses: [params.to] },
        Content: {
          Simple: {
            Subject: { Data: params.subject, Charset: 'UTF-8' },
            Body: { Text: { Data: params.body, Charset: 'UTF-8' } },
          },
        },
      }),
    );
    logInfo('email.sent', { subject: params.subject });
    return true;
  } catch (error) {
    logError('email.send', error, { subject: params.subject });
    return false;
  }
}
