import { Duration, RemovalPolicy, Stack } from 'aws-cdk-lib';
import {
  AccountRecovery,
  Mfa,
  OAuthScope,
  UserPool,
  UserPoolClient,
  UserPoolClientIdentityProvider,
  UserPoolDomain,
} from 'aws-cdk-lib/aws-cognito';
import { Construct } from 'constructs';

/** Cognito user pool, hosted domain and the public SPA app client. */
export class DigitizeAuth extends Construct {
  readonly userPool: UserPool;
  readonly userPoolClient: UserPoolClient;
  readonly userPoolDomain: UserPoolDomain;
  readonly cognitoDomainPrefix: string;

  constructor(
    scope: Construct,
    id: string,
    props: { callbackUrl: string; logoutUrl: string },
  ) {
    super(scope, id);

    const account = Stack.of(this).account;
    this.cognitoDomainPrefix = `digitize-${account}`;

    // Local emulator runs can't satisfy Cognito's rule that OPTIONAL/REQUIRED
    // MFA needs SMS config. Pass `-c localDev=true` to turn MFA off for those
    // deploys; production keeps optional OTP MFA (the default below).
    const localDev =
      this.node.tryGetContext('localDev') === true ||
      this.node.tryGetContext('localDev') === 'true';

    this.userPool = new UserPool(this, 'UserPool', {
      userPoolName: 'digitize-staff',
      selfSignUpEnabled: false,
      signInAliases: { email: true },
      signInCaseSensitive: false,
      autoVerify: { email: true },
      standardAttributes: {
        email: { required: true, mutable: true },
      },
      passwordPolicy: {
        minLength: 12,
        requireLowercase: true,
        requireUppercase: true,
        requireDigits: true,
        requireSymbols: false,
        tempPasswordValidity: Duration.days(3),
      },
      mfa: localDev ? Mfa.OFF : Mfa.OPTIONAL,
      mfaSecondFactor: localDev ? undefined : { sms: false, otp: true },
      accountRecovery: AccountRecovery.EMAIL_ONLY,
      removalPolicy: RemovalPolicy.DESTROY,
    });

    this.userPoolDomain = this.userPool.addDomain('UserPoolDomain', {
      cognitoDomain: { domainPrefix: this.cognitoDomainPrefix },
    });

    this.userPoolClient = this.userPool.addClient('WebClient', {
      userPoolClientName: 'digitize-web',
      generateSecret: false,
      oAuth: {
        flows: { authorizationCodeGrant: true },
        scopes: [OAuthScope.OPENID, OAuthScope.EMAIL, OAuthScope.PROFILE],
        callbackUrls: [props.callbackUrl],
        logoutUrls: [props.logoutUrl],
      },
      supportedIdentityProviders: [UserPoolClientIdentityProvider.COGNITO],
      preventUserExistenceErrors: true,
      accessTokenValidity: Duration.hours(1),
      idTokenValidity: Duration.hours(1),
      refreshTokenValidity: Duration.days(1),
    });
  }
}
