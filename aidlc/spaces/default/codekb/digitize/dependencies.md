# Dependencies

## Internal

```mermaid
flowchart LR
  I[infra] -->|bundles handler source| B[backend]
  I -->|uploads dist| F[frontend]
  F -.HTTP contract only.-> B
```

Text fallback: infra depends on backend source and the frontend build output, so the frontend must be built before synth. The frontend has no code import from the backend.

## External packages

| Package | Runtime dependencies |
|---|---|
| backend (earlier scan; `package.json` has changed since) | @aws-sdk client-dynamodb, client-s3, client-sesv2, lib-dynamodb, s3-request-presigner |
| frontend | react, react-dom, react-router, react-router-dom, oidc-client-ts, react-oidc-context, class-variance-authority, clsx, tailwind-merge, lucide-react |
| infra | aws-cdk-lib, constructs |

The frontend lists `@radix-ui/*` under `devDependencies` although the UI imports them; the Vite bundle still includes them. Versions are in `technology-stack.md`.

## External services and deploy inputs

- AWS account bootstrapped for CDK.
- `env` CDK context (`dev` or `prod`), required in the project's AWS account.
- `senderEmail` CDK context value, verified in SES.
- SES production access is needed to mail unverified recipients.

No advisory or outdated-version audit was run.
