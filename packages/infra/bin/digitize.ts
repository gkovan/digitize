#!/usr/bin/env node
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { App } from 'aws-cdk-lib';
import { DigitizeStack } from '../lib/digitize-stack.js';
import { resolveEnvironment } from '../lib/environments.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FRONTEND_DIST = path.resolve(__dirname, '../../frontend/dist');

const app = new App();

const frontendDistOverride = app.node.tryGetContext('frontendDist') as string | undefined;
const frontendDist = frontendDistOverride
  ? path.resolve(frontendDistOverride)
  : FRONTEND_DIST;

// The frontend must be built before synth: the web deployment uploads its dist.
if (!fs.existsSync(path.join(frontendDist, 'index.html'))) {
  throw new Error(
    `Frontend build not found at ${frontendDist}. ` +
      'Run `npm run build -w packages/frontend` first.',
  );
}

const senderEmail = (app.node.tryGetContext('senderEmail') as string) ?? '';

const { account, region, nameSuffix } = resolveEnvironment(
  app.node.tryGetContext('env') as string | undefined,
  { account: process.env.CDK_DEFAULT_ACCOUNT, region: process.env.CDK_DEFAULT_REGION },
);

new DigitizeStack(app, 'digitize-stack', {
  env: { account, region },
  senderEmail,
  nameSuffix,
});
