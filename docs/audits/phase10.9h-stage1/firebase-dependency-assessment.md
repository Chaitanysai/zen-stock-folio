# Firebase and local development boundary

Read-only assessment. HEAD `d884a58729435e906b24c9399b264dc665ff2c46`. No configuration, credential or build script was touched.

## Current situation

- `npm run build` (`vite build`) fails for the production build because legitimate Firebase configuration is unavailable (`docs/audits/phase10.9g-stage2/remaining-blockers.json`: exit 1, "Firebase configuration unavailable. Only example file and no required shell variables. Guard preserved. No retry.").
- `src/lib/firebase/env.ts` and `src/lib/config/firebaseConfig.ts` read `VITE_FIREBASE_*` variables; missing configuration is meant to fail the build (project rule 1), not to fall back.
- The production build failure is a **release limitation**, not a financial defect. The Stage 3 acceptance scored it under external blockers and no financial penalty.
- No placeholder credentials exist and none were added by this investigation.

## Boundaries

| Mode | What it can verify | Firebase needed |
|---|---|---|
| Local source development (`vite` / `npm run dev:v2`, `local/services.mjs`) | UI runs against local mocks; `usePortfolioSync`/`useAuth` can be replaced by local stubs (the audit harness pattern). | No (dev only) |
| Isolated synthetic financial tests (`vitest run src/lib/...`) | `statementImport`, `positions`, `valuation`, `csvImport`, `transactionContract`, `parseSnapshot`: full financial logic, including the protected sanitized fixtures and the H01–H04 probes. | No |
| Offline browser harness (Stage 2 `browser.cjs`, Stage 3 `chrome.cjs`, this stage's `geometry-probe.cjs`) | Bundle with esbuild substituting `usePortfolioSync`, `AuthContext`, `useBrokerConnections`, `useLivePrices`, `useFxRate`; Playwright drives the real UI (import dialog, holdings, dashboard, exports, reload via `sessionStorage` ledger) and `parseSnapshot`. | No |
| Browser import tests against the real dev server | Would require the dev server and its mocks; same as offline harness for financial logic. | No for mocks |
| Firebase emulator tests (`npm run test:rules`, `npm run test:migration`, emulators auth 9099 / Firestore 8080) | Firestore rules, migration import/readback, ownership, permissions. | Emulator only (no production) |
| Production Firebase configuration | Anything that depends on real Firestore persistence, real Auth tokens, or deployment. | Yes |
| Production build | `vite build` needs legitimate `VITE_FIREBASE_*` configuration; fails today. | Yes |
| Deployment | Out of scope; requires owner action. | Yes |

## What the financial architecture verification still needs

All four findings (H01–H04) are reproducible and were reproduced in this investigation **without** Firebase credentials:

- H01: `vitest` probe against `statementImport.parseStatementSheets` + `statementPreview` (offline).
- H02: `vitest` probe against the protected sanitized Groww fixtures through `parseStatementSheets` + `statementPreview` + `findDuplicateImports` + `reconcileLots`; plus the frozen Stage 3 browser evidence (`fresh-*`, `retry-*` exports).
- H03: `vitest` probe against `parseStatementSheets` + `statementPreview`.
- H04: Playwright offline harness with the bundled page and `sessionStorage`-backed synchronous store; DOM measurements confirm the layout shift.

So the financial pipeline (`statementImport` → `positions` → `valuation` → `ExportPortfolio` → `Index.tsx` presentation) is **fully verifiable in isolation** on synthetic and protected-sanitized inputs. The `parseSnapshot` round-trip is also verifiable offline (Stage 2/3 `persistence-independent-verification.json`; my probes re-parsed through JSON).

## What genuinely depends on Firebase

1. **Production build output** — cannot be produced or inspected until legitimate `VITE_FIREBASE_*` config is supplied; any claim about the production bundle (e.g. chunk sizes, packages included) is currently unverifiable.
2. **Real Firestore persistence semantics** — that `setDoc` writes and `getDoc` reads the snapshot in production, and that Firestore security rules allow only the owner. Unit tests cover the adapter with mocks; the rules tests are emulator-only and were not run here.
3. **Production Auth flows** — sign-in, uid ownership, account switching.
4. **Anything quoting production data** — none exists in this investigation; all evidence is synthetic/sanitized.

## Verification gaps (honest list)

- `npm run build` and `npm run test:rules` were not run in this Stage 1 (no Firebase config; emulator not started). Stage 3 recorded that the build guard passes and the build is blocked by missing configuration; no retry was attempted here.
- The browser harness used an in-memory/sessionStorage snapshot store and aborted all external network requests, so it verifies UI + projection but not real persistence.
- The protected real workbooks were hash-verified and their header rows inspected, but not re-imported end-to-end in this stage; the sanitized fixtures and the Stage 3 independent reconciliation cover the numbers.

## Conclusion

Missing Firebase configuration is a release/deployment prerequisite; it does not prevent any of the financial verification in this stage. It should remain tracked as an external blocker, not folded into the financial defect list.
