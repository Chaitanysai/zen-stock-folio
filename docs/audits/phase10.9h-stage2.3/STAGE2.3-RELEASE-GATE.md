# Phase 10.9H Stage 2.3 — Final Release Gate & Persistence Compatibility Assessment

- **Repository:** `E:\workspace\ZenFolio-V2-Release`
- **Branch:** `release/zenfolio-c2`
- **HEAD:** `d884a58729435e906b24c9399b264dc665ff2c46` (empty staging area; `177` `git status --short` entries preserved untouched)
- **Files modified in Stage 2.3:** `0` source, test, rules, config, or dependency files (audit artifacts created solely under `docs/audits/phase10.9h-stage2.3/`)
- **Verdict:** **CONDITIONAL PASS** (NOT a full `PASS`; NOT authorized for commit, push, merge, deployment, or Stage 3)

## 1. Gate Summary

| Area | Status | Evidence / Blocker |
|---|---|---|
| Working tree & Stage 2.2 manifest integrity | **PASS** | Branch/HEAD/empty index verified; `0` source/test files altered since Stage 2.2 (`28` modified, `5` added, `0` unauthorized, `0` historical mismatches). |
| Historical archive discrepancy (`RB-109H22-04`) | **CLOSED (NON-BLOCKING)** | `docs/audits/phase10.9a/historical-archive-inventory.json` has an impossible **65-hex-char** string (extra `'9'` at index 39). Removing index 39 equals both on-disk `stage2.patch` and sibling `stage2.manifest.sha256` (`7fdc88275cf24b1add73cd3adb41f2fb5c9edfc397a2947436f8f0dc6cea2df2`). Unrelated old AssistZF B1 UI patch; zero impact on current release provenance. |
| Firebase emulator rules & migration (`RB-109H22-01`) | **NOT RUN / BLOCKED** | Java `17.0.21.1` (`JAVA_HOME` set), global `firebase-tools@15.34.1`, npx cache `16.0.1`. `local/test-emulators.mjs` strictly requires `firebase-tools@14.11.0` AND `%USERPROFILE%\.cache\firebase\emulators\cloud-firestore-emulator-v1.19.8.jar` (folder absent). All 27 emulator tests remain skipped (22 rules, 3 firestore migration, 2 auth migration). |
| Older-client compatibility (`RB-109H22-03`) | **OPEN (REQUIRES APPROVAL)** | New browser clients (`firestorePortfolioStore.ts`) use `runTransaction` + `preservesLedger` when `ledger` is set and `mergeFields` omitting `snapshot.ledger` when omitted. However, `firestore.rules:126-128` allows any owner update passing `validPortfolio(uid)` without checking `resource.data.snapshot.ledger`, so an older already-deployed client sending a full `snapshot` without `mergeFields` can silently drop or alter `snapshot.ledger`. `firestore.rules` is `protected` and requires explicit approval (+ `firestore-rules-author`). |
| Direct-call `commitSnapshot` safety (`RB-109H22-08`) | **OPEN (REQUIRES APPROVAL)** | Only production caller is `functions/api/broker/indmoney/sync.ts:227`, which carries `ledger` through `readPortfolio -> buildSyncPlan -> commitSnapshot`. However, direct callers invoking `commitSnapshot(..., { updateTime })` with `snapshot.ledger === undefined` hit fallback `updateMask: ['uid', 'snapshot']`, overwriting the full snapshot map. Hardening the default update mask to `['uid', 'snapshot.stocks', 'snapshot.executions']` requires updating `functions/api/broker/indmoney/sync.test.ts:176`, which is outside the Stage 2.2 manifest. |
| Production `vite build` & `dist/` inspection (`RB-109H22-02`) | **BLOCKED** | Only `.env.example` exists; no `VITE_FIREBASE_*` env vars are set. Build fails closed with `FirebaseConfigError` as designed. Source-level checks found zero secret-bearing `VITE_` variables (only Firebase public client keys + stale-switch guards) and zero `MarketCalendarQa` files in `src/`. Actual `dist/` inspection remains BLOCKED. |
| Full regression suite (baseline from unchanged Stage 2.2 tree) | **PASS (baseline; not re-run)** | No source files changed since Stage 2.2, so Stage 2.2 verified results stand: Vitest `172 passed \| 3 skipped (175)` (`2145 passed \| 27 skipped (2172)`), `APP_TSC=0`, `FN_TSC=0`, `ESLINT=0`, `headers: 225/225`, `matrices` pass, `fixture-final: 33/33`, `export-verification: 68/68` + `csvVsXlsx: 34/34`, `visual22: 42/42`, `geometry-final: 14/15` `18px` (`conflicting-revision` `36px`, `gap: 24`). |

## 2. Complete Inventory of `portfolios/{uid}` Write Paths

1. `src/lib/data/firestorePortfolioStore.ts:61` (`saveSnapshot`) — browser SDK client.
   - `snapshot.ledger` truthy: `runTransaction` reads `old`, verifies `old.uid === userId && preservesLedger(old.snapshot?.ledger, snapshot.ledger)`, then `tx.set`.
   - `snapshot.ledger` falsy/undefined: `setDoc(ref, data, { mergeFields })` omitting `"snapshot.ledger"`.
   - `handleHistoryReset` (`src/pages/Index.tsx:594`) spreads `current`, preserving `current.ledger` through the transaction path.
2. `functions/api/_lib/firestore.ts:258` (`commitSnapshot`) — Cloudflare Pages Function REST write.
   - Only production caller: `functions/api/broker/indmoney/sync.ts:227`.
   - Safe on current sync path when `ledger` exists (`updateMask: ['uid', 'snapshot.stocks', 'snapshot.executions']`, ledger bytes counted in 1 MiB check).
   - Risk on direct update calls omitting `ledger` (`RB-109H22-08`): falls back to `updateMask: ['uid', 'snapshot']`.
3. `scripts/migration/import.ts` -> `src/lib/migration/firestoreImport.ts:53` (`applyImportPlan`) — emulator-only (`assertEmulatorOnly()` refuses without `FIRESTORE_EMULATOR_HOST`), create-only (`ref.create(...)` cannot overwrite existing documents).
4. `src/lib/broker/connectionStore.ts` writes `users/{uid}/private/brokerConnection` only (does not touch `portfolios/{uid}`).
5. Older already-deployed browser clients (external to current working tree) writing full `snapshot` without `mergeFields` — **NOT blocked by `firestore.rules:126-128`** (`RB-109H22-03`).

## 3. Proposed Owner Authorizations Required to Reach `PASS`

See [proposed-authorization-request.json](proposed-authorization-request.json):
1. **`AUTH-23-01` (`RB-109H22-03`):** Approve modifying `firestore.rules` (via `firestore-rules-author`) and `src/lib/firestore.rules.test.ts` to enforce server-side `snapshot.ledger` preservation on `/portfolios/{uid}` updates.
2. **`AUTH-23-02` (`RB-109H22-08`):** Approve adding `functions/api/broker/indmoney/sync.test.ts` (and optionally `sync.ts`) to harden `commitSnapshot` defaults on `updateTime` preconditions so omitted `ledger` can never silently replace `snapshot`.
3. **`AUTH-23-03` (`RB-109H22-01`):** Approve caching `firebase-tools@14.11.0` + `cloud-firestore-emulator-v1.19.8.jar` (or updating `local/test-emulators.mjs` for `15.34.1` + downloading the JAR) to run live `test:rules` and `test:migration`.
4. **`AUTH-23-04` (`RB-109H22-02`):** Provide authorized non-secret `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_PROJECT_ID`, and `VITE_FIREBASE_APP_ID` to run `npm run build` and inspect `dist/`.
