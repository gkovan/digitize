# Build Instructions: Multi-user support

## Dependencies

Run `npm install` from the workspace root. Node 22.12 or later is required. The account SDK dependency was added by `code-generation-plan` Step 1.

## Environment

No AWS account or emulator is needed to build or test. The infrastructure synth needs a sender address; any well-formed one works. The build synthesizes the DEV environment (`-c env=dev`); PROD is `-c env=prod`.

## Build

```bash
npm run typecheck
```

```bash
SENDER_EMAIL=sender@example.com npm run build
```

The build compiles the frontend, typechecks the backend and synthesizes the CDK stack, which also bundles both Lambdas.

## Verification

Both commands exit 0. Nothing is deployed.

## Troubleshooting

- A synth error about `senderEmail` means `SENDER_EMAIL` is not set.
- See `code-summary` for the steps needed before and after deploying.
