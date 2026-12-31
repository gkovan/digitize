# Deployment runbook for 2026-12-31 release

## Deploy CDK stack

CDK Diff
```
 npx cdk diff -c env=prod -c senderEmail="davidkovan12+sender@gmail.com
```

CDK Deploy
```
npx cdk deploy -c env=prod -c senderEmail="davidkovan12+sender@gmail.com"
```

## Create accounts (service provider) 

For David
```
node packages/backend/scripts/create-account.mjs --user-pool-id us-east-1_ZfxubUSZE --email davidkovan12@gmail.com
```

For Gerry
```
node packages/backend/scripts/create-account.mjs --user-pool-id us-east-1_ZfxubUSZE --email gkovan@hotmail.com
```

## Migrate data

Dry run
```
node packages/backend/scripts/migrate-data.mjs --account-id a1a15444-3b18-4b47-9597-64e1328eb505
```

Apply
```
node packages/backend/scripts/migrate-data.mjs --account-id a1a15444-3b18-4b47-9597-64e1328eb505 --apply
```


