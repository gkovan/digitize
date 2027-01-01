# Build Instructions

## Dependencies

Node 22.12 or later. From the workspace root: `npm install`. No new dependencies were added.

## Environment

The build needs no environment variables. At run time the app reads `/config.json`, which the CDK deployment writes.

## Build

`npm run build --workspace @digitize/frontend`

Runs `tsc -b` (type check) and `vite build`.

## Tests

- This work: `npm test --workspace @digitize/frontend -- src/__tests__/home-and-session.test.tsx`
- Earlier frontend tests: `npm test --workspace @digitize/frontend -- src/__tests__/StatusBadge.test.tsx src/__tests__/utils.test.ts`
- Whole project: `npm test`

## Verify

`packages/frontend/dist/` holds `index.html` and `assets/`.

## Troubleshooting

- The `typecheck` script checks no files; use the build to type check.
- Vite warns that the JavaScript chunk is just over 500 kB. It does not fail the build.
- Sign-in cannot be tried from a local server, because no localhost callback address is registered.
