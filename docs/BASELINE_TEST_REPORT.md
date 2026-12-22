# ZF-002 verification | 19 December 2026

The local baseline ran on Windows from f714ed3 plus the V2 changes in this checkpoint. The original application was excluded from execution. No dependency junctions or symlinks found. All synthetic writes targeted the demo emulators. This report does not establish production readiness.

## Workflow results

| Workflow | Result | Observation |
|---|---|---|
| Local authentication | Passed | Two verified accounts via emulator REST, email/password login via existing UI, reload and sign-out |
| Data isolation | Passed | Authenticated owner writes succeeded. Cross-account GET denied with 403 under existing rules. |
| Dashboard and holdings | Passed | 2 active and 1 closed. Invested 2,000, value 2,100, unrealized +100 and realized +40. |
| Manual transaction | Passed | Added ZFNEW at 120 × 3, edited quantity to 4 and confirmed after reload. |
| FIFO and valuation | Passed | Existing code matched the synthetic buy and sale. Zero basis and empty calculations passed. |
| History filters | Passed | 7 Days hid the older sale, All Time restored it. |
| Watchlist and alerts | Passed for display | ZFDELTA and ZFALPHA visible. Live trigger delivery and CRUD not verified. |
| Navigation and account menu | Passed | 13 sections at 3 widths, plus account menu and Add Trade dialog. |
| Empty and error states | Passed for observed states | Empty account showed no sample holdings. Provider calls explicitly unavailable. |
| Loading transitions | Partial | Startup and reload completed. Individual transient loader states not independently asserted. |
| Multiple portfolio selector | Not applicable | One owner snapshot per account. No standalone selector observed. |
| Live financial services | Blocked by design | No real broker, external quotes, news, AI, OAuth or order flow. |
| Production build | Blocked by design | No authorized production configuration. |

## Technical evidence

- node local/services.mjs, then seed, browser, trade and stop succeeded. Auth 9099 and Firestore 8188 returned 200. Vite 5197 served Chromium. Node bridge 8789 dispatched into local Miniflare on a dynamic loopback port. /api/local-health returned 200 and KV ok, /api/health returned the existing handler's 401, and /api/quotes returned 503 LOCAL_DISABLED. Fixed port 8788 had timed out in earlier probes. Other production handlers were deliberately excluded.
- Fresh Playwright context measured localStorage 0 to 1, sessionStorage 0, IndexedDB 2 after SDK startup and after login, cookies 0, registered service workers 0, Cache Storage 0. Authentication survived reload. Browser HTTP origins were limited to 127.0.0.1 on 5197, 9099 and 8188. The browser route guard saw no additional origin. Console reported CSP blocks, unavailable resources and disabled AI analysis. These checks are not a packet capture.
- 49 PNG files checked for viewport dimensions and completeness. The login, dashboard and portfolio mobile screenshots were visually inspected. All views were captured from the existing UI, including the emulator warning.
- npm run test with the filters in LOCAL_DEVELOPMENT.md passed 219/219 in 16 files. node local/check.mjs passed financial fixtures, build-mode rejection, external setting rejection and SDK wiring checks. npm run lint exited 1 with the inherited 12 errors and 14 warnings, all in untouched files. npm run build exited 1 at missing Firebase configuration. No new lint findings. ESLint configuration primarily targets TypeScript. No production bundle or live E2E test was attempted beyond the guarded build.
- Recovery and startup details are in LOCAL_DEVELOPMENT.md. Do not run remote scripts or import any personal financial records.
