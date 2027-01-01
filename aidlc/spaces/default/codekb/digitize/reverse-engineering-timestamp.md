# Reverse Engineering Timestamp

## Run Record

- Date: 2026-12-31T21:24:02Z
- Commit: 303ca452390de487c27b17e70a0d0a1f6d57167a

## Scope of Analysis

```yaml
scope_version: 1
kind: partial
intent: landing-token-expiry
fingerprint: 10dcb5c59bd11af059b5446df4b3609354192b49
analyzed:
  paths:
    - packages/frontend/src/
    - packages/frontend/index.html
    - packages/frontend/package.json
    - packages/frontend/vite.config.ts
    - packages/frontend/vitest.config.ts
    - packages/frontend/tsconfig.json
    - packages/frontend/tsconfig.app.json
    - packages/frontend/tsconfig.node.json
    - packages/infra/lib/
  components:
    - Staff Web App
    - Infrastructure Stack
shallow:
  paths:
    - ./
    - packages/infra/bin/digitize.ts
    - packages/infra/test/
    - packages/infra/cdk.json
    - packages/infra/package.json
    - packages/infra/tsconfig.json
    - packages/infra/vitest.config.ts
    - packages/backend/
    - README.md
    - package.json
    - .gitignore
    - package-lock.json
    - docs/
```
