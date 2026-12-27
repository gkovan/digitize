import { Stack } from 'aws-cdk-lib';
import { EmailIdentity, Identity } from 'aws-cdk-lib/aws-ses';
import { Effect, PolicyStatement } from 'aws-cdk-lib/aws-iam';
import { Construct } from 'constructs';

/** SES email identities and the shared ses:SendEmail policy statement. */
export class DigitizeEmail extends Construct {
  /** One statement attached to both Lambda roles: SendEmail limited to the sender From. */
  readonly sendEmailStatement: PolicyStatement;

  constructor(
    scope: Construct,
    id: string,
    props: { senderEmail: string; notifyEmail: string },
  ) {
    super(scope, id);

    new EmailIdentity(this, 'SenderIdentity', {
      identity: Identity.email(props.senderEmail),
    });

    // A separate identity for the notify address only when it differs.
    if (props.notifyEmail.toLowerCase() !== props.senderEmail.toLowerCase()) {
      new EmailIdentity(this, 'NotifyIdentity', {
        identity: Identity.email(props.notifyEmail),
      });
    }

    const stack = Stack.of(this);
    this.sendEmailStatement = new PolicyStatement({
      effect: Effect.ALLOW,
      actions: ['ses:SendEmail'],
      // Wildcard resource is deliberate: the sandbox also checks the recipient
      // identity. The From-address condition keeps the sender pinned.
      resources: [
        `arn:${stack.partition}:ses:${stack.region}:${stack.account}:identity/*`,
      ],
      conditions: {
        StringEquals: { 'ses:FromAddress': props.senderEmail },
      },
    });
  }
}
