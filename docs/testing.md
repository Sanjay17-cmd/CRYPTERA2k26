# Automated testing

Run the API tests from the repository root:

```powershell
npm test
```

The API workspace also supports:

```powershell
npm run test --workspace=@cryptera/api
```

Use Cloudflare `wrangler dev --local` and local D1 when validating database behavior beyond mocked unit tests.

## Coverage

Vitest coverage includes:

- Admin and Superuser authentication
- Invalid login
- Cross-role Superuser access denial
- Viewer modification denial
- QR replacement, creation restrictions, and history
- Verification-password role restrictions
- Login-password changes
- Registration open/close windows and immediate deadline changes
- Duplicate emails
- Concurrent participant IDs
- Transaction-reference normalization and duplicates
- Optimistic-concurrency edits
- Audit record creation
- Selected-field CSV export
- CSV formula neutralization
- Phase 2 database indexes and atomic capacity trigger
- Duplicate UTR detection across orders and payment submissions

Tests should be rerun after every API or schema change. Do not claim a feature is working unless its relevant test has passed.
