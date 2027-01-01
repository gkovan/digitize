# Test Results

Inputs: `code-generation-plan.md`, `unit-test-instructions.md`, `code-summary.md`.

## Build

`npm run build --workspace @digitize/frontend`: success, exit 0. One warning: JavaScript chunk 504.87 kB, over Vite's 500 kB warning limit.

## Tests

| Command | Result |
|---------|--------|
| `npm test --workspace @digitize/frontend -- src/__tests__/home-and-session.test.tsx` | 11 passed, 0 failed |
| `npm test --workspace @digitize/frontend -- src/__tests__/StatusBadge.test.tsx src/__tests__/utils.test.ts` | 4 passed, 0 failed |
| `npm test` (whole project) | 98 passed, 0 failed (backend 69, frontend 15, infrastructure 14) |

The frontend tests run in jsdom, a DOM emulator, not a real browser. No coverage tool is configured and no coverage floor applies.

## Target Verification Matrix

| Target ID | Source | Expected | Actual | Evidence | Owning Stage | Verdict |
|-----------|--------|----------|--------|----------|--------------|---------|
| NFR1 | requirements.md | No sideways scrolling at 375 px; name, graphic and Login readable | Not measured | No real browser run | build-and-test | Unverified |
| NFR2 | requirements.md | Tokens stay in sessionStorage; no protected data when signed out | Storage unchanged; protected pages redirect | `main.tsx` unchanged; jsdom tests | build-and-test | Met |
| NFR3 | requirements.md | Login usable by keyboard | Native button element | jsdom test and code; no real browser run | build-and-test | Unverified |
| TC-SUITE | Testing Contract | Existing tests stay green | 98 of 98 passed | `npm test` | build-and-test | Met |

NFR1 and NFR3 are unverified only because no real browser ran them.
