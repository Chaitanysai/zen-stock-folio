# Phase 10.9B — Historical Database Forensic Report

**Project:** ZenFolio V2  
**Repository:** `E:/workspace/ZenFolio-V2-Release` (`release/zenfolio-c2`, HEAD `d884a58729435e906b24c9399b264dc665ff2c46`)  
**Backup inspected:** `E:/Projects/Zen-Stock-Folio/app/db_cluster-21-10-2026@15-06-23.backup.gz`  
**Mode:** Strictly read-only, offline forensic inspection (zero network, zero live DB/broker calls, zero source/test edits, zero DB writes, zero Git staging/commit/push/merge)  
**Date:** 2026-12-24  
**Final recommendation:** **`C. BACKUP CONTAINS NO USEFUL HISTORICAL FINANCIAL DATA`**

---

## Executive summary

Offline forensic inspection of `db_cluster-21-10-2026@15-06-23.backup.gz` confirms it is an authentic, intact, unencrypted **PostgreSQL 17.6 Supabase cluster dump (`pg_dumpall`)** from the pre-Firebase ZenFolio app.

However, **the backup contains zero historical portfolio snapshots, zero user profiles, zero transactions/trades/orders/executions, zero broker records, and zero synchronization logs**:
- `public.portfolio_snapshots`: **0 rows**
- `public.profiles`: **0 rows**
- `public.eod_price_cache`: **13 rows** (disposable Yahoo Chart EOD market-quote cache only — no ownership, quantities, dates, costs, or P&L)
- All other non-empty tables (8 of 9) are internal Supabase `auth`, `realtime`, and `storage` platform/migration tables (`231` rows total; `244` rows across all `41` tables).
- Zero occurrences of `groww`, `zerodha`, `indmoney`, `indstocks`, `upstox`, `dhan`, `broker`, `trade`, `holding`, `isin`, `pnl`, `dividend`, `corporate`, `bonus`, or `fno` exist anywhere in the 8,260-line SQL dump.

This independently reconfirms `docs/migration/architecture.md` (2026-10-28), which recorded that `portfolio_snapshots` and `profiles` held `0` rows when migrating off Supabase.

---

## Backup integrity and provenance

See `backup-integrity.json`, `backup-provenance.json`, and `database-format.json`.

- **Path:** `E:/Projects/Zen-Stock-Folio/app/db_cluster-21-10-2026@15-06-23.backup.gz`
- **Size:** `47,823` bytes
- **Modified:** `2026-10-26T17:43:33.452Z` (filename timestamp `21-10-2026@15-06-23`)
- **SHA-256 (before and after):** `4d9468abaa771bb67665468f9f74f1c41eec21948bd81bec69a4c5f5d9401604` (**unchanged**)
- **Format:** Standard RFC 1952 gzip (`magicHex: 1f8b0800...`), unencrypted, integrity **PASS**
- **Extracted (outside repo):** `%TEMP%/zenfolio-phase-10.9b/backup.extracted` (`315,436` bytes, `8,260` lines, SHA-256 `620654cc1859fed2246fa5a9b455d8bcb05d16bfd088e47e5c542644ba55e4b9`)
- **Engine / tool:** PostgreSQL `17.6`, `pg_dump 17.11 (Debian 17.11-1.pgdg12+2)`, complete footer at line `8257` (`-- PostgreSQL database cluster dump complete`)
- **Provenance (HIGH confidence):** Matches `scripts/migration/parse-backup.ts:15` (hard-coded exact filename), `docs/migration/architecture.md`, and commits `695a1d9` (`2026-03-09`) through `a2d56a9` (`2026-10-14`). Predates Firebase cutover `a4db426` (`2026-10-28`), INDmoney sync `21a9251` (`2026-11-01`), and `cdd1f44` (`2026-12-19`).

---

## Database architecture

See `database-schema-inventory.json` and `table-record-counts.json`.

- **Schemas created:** `auth`, `extensions`, `graphql`, `graphql_public`, `pgbouncer`, `realtime`, `storage`, `vault` (`vault` has **0 tables**).
- **Tables:** `41` total (`auth`: 27, `public`: 3, `realtime`: 3, `storage`: 8); `41` `COPY ... FROM stdin;` blocks (`9` non-empty, `32` empty); `0` `INSERT` statements; `244` total rows.
- **`public` schema (entire application schema):**
  1. `public.eod_price_cache` (`ticker` PK, `price`, `week_high52`, `week_low52`, `change_percent`, `change`, `fetched_at`, `source`) — **13 rows** (public SELECT/INSERT/UPDATE RLS policies).
  2. `public.portfolio_snapshots` (`user_id` PK/FK → `auth.users(id)`, `snapshot jsonb`, `updated_at`) — **0 rows** (strict `auth.uid() = user_id` CRUD RLS policies).
  3. `public.profiles` (`id` PK/FK → `auth.users(id)`, `display_name`, `updated_at`) — **0 rows** (strict `auth.uid() = id` RLS policies).
- **Missing domain tables:** No normalized `accounts`, `portfolios`, `holdings`, `positions`, `trades`, `transactions`, `orders`, `executions`, `broker_accounts`, `import_histories`, `sync_histories`, `corporate_actions`, or `fno_records` tables exist.

---

## Financial data inventory

See `historical-transaction-inventory.json`, `historical-portfolio-inventory.json`, `historical-broker-records.json`, and `historical-sync-records.json`.

- **Transactions / trades / orders / executions:** `0`
- **Portfolio snapshots / holdings / closed lots / P&L:** `0`
- **User profiles:** `0`
- **Broker records / sync histories / storage objects:** `0`
- **EOD market-quote cache (`public.eod_price_cache`):** `13` Yahoo Chart rows (`source = 'yahoo-chart'`), fetched across 3 dates:
  - `2026-03-27T06:09:21.211Z` (4 rows): `GENUSPOWER`, `IRCTC`, `POLYCAB`, `DEEPAKNTR` (exact 4 `INITIAL_WATCHLIST` tickers in `sampleData.ts:152–155`).
  - `2026-04-19T14:52:17.090Z` & `2026-04-20T10:50:58.639Z` (2 rows): `SARDAEN`, `SILVERBEES` (present in `sampleData.ts:128–129` sector map only).
  - `2026-10-13T10:55:07.142Z` (7 rows): `ASTERDM`, `WIPRO`, `TCS`, `INFY`, `SBIN`, `RELIANCE`, `HDFCBANK` (exact 7 `INITIAL_PORTFOLIO` tickers in `sampleData.ts:133–140`, fetched ~4 minutes after the lone email-OTP sign-in at `2026-10-13T10:50:59Z`).

---

## Production versus synthetic classification

See `production-vs-synthetic-classification.json`.

- **Verified historical production financial data:** **0 rows**.
- **Probable historical market-quote cache data (non-financial for reconciliation):** `13` rows in `public.eod_price_cache` (live Yahoo Chart prices differ from static `sampleData.ts` CMPs — e.g., `RELIANCE` `1166.7` vs `2612.35`, `TCS` `2269.3` vs `3845.2`).
- **Verified non-financial cluster auth metadata:** `1` email/OTP user (`created_at: 2026-10-13T10:38:00.699192Z`, `last_sign_in_at: 2026-10-13T10:50:59.263289Z`, `auth.refresh_tokens_id_seq = 48` with `4` surviving rows, 1 unrevoked from `2026-10-14T20:20:35Z`). No PII, UUIDs, emails, password hashes, or tokens were printed or written.
- **Supabase platform metadata:** `223` migration rows across `auth.schema_migrations` (`82`), `realtime.schema_migrations` (`68`), and `storage.migrations` (`73`).

---

## Historical financial reconstruction

**`NOT_AVAILABLE`** (`historical-financial-reconstruction.json`). With `0` transaction or portfolio rows, no purchase quantity, sold quantity, effective quantity, acquisition cost, market value, or realised/unrealised P&L can be computed. Nothing was fabricated or forced to balance.

---

## Historical versus V2 comparison

See `legacy-v2-financial-comparison.json`.

- The backup reflects an **earlier single-JSONB-blob Supabase architecture** (prior to Firebase migration `a4db426`, INDmoney sync `21a9251`, and Nov 2–3 `positions.ts`/`statementImport.ts`/`brokerImport.ts`).
- All five Phase 10.8 findings (`F108-01`–`F108-05`) are **`CANNOT_EVALUATE`** against this backup because it contains zero CSV imports, zero ISINs, zero trades, and zero `portfolio_snapshots` rows.
- Zero evidence justifies rolling back V2.

---

## INDmoney findings

**`NOT_AVAILABLE`** (`indmoney-record-investigation.json`). The backup (`2026-10-21`) predates INDmoney sync commit `21a9251` (`2026-11-01`) by 11 days. It contains `0` INDmoney/INDstocks records, `0` keyword hits, and `0` API payloads.

---

## Recoverability & sensitive data handling

See `recoverable-data-register.json`, `unavailable-data-register.json`, and `sensitive-data-handling.json`.
- **Recoverable (non-portfolio):** 13 Yahoo Chart EOD cache quotes + pre-Firebase schema DDL.
- **Unavailable:** All historical portfolio snapshots, profiles, trades, broker statements, sync logs, corporate actions, F&O records, WAL/PITR history, and any client-side browser `localStorage` data.
- **Privacy note:** The unencrypted temp extract `%TEMP%/zenfolio-phase-10.9b/backup.extracted` contains 1 `auth.users` row (with password hash) and 1 unrevoked 2026-10-14 refresh token; zero secrets/PII were exposed in any output or file, and the owner should delete the temp extract once review completes.

---

## Repository preservation

Verified in `repository-preservation.json`:
- Branch `release/zenfolio-c2`, HEAD `d884a58729435e906b24c9399b264dc665ff2c46`, **0 staged files**, `git status --short` count `164`.
- Original backup verified **unchanged** (`47,823` bytes, `mtimeIso: 2026-10-26T17:43:33.452Z`, SHA-256 `4d9468abaa771bb67665468f9f74f1c41eec21948bd81bec69a4c5f5d9401604`).
- Prior audit directories (`phase10.6`, `phase10.7a`, `phase10.7`, `phase10.8`, `phase10.9a` [23 files]) intact.
- Only `docs/audits/phase10.9b/` was added. Zero source/test modifications, zero DB writes.

---

## Remaining blockers

See `remaining-unknowns.json`:
1. No real historical broker statements (Groww, Zerodha, INDmoney, Upstox, Dhan) or populated portfolio snapshots exist in any authorized local source or backup inspected in Phases 10.9A and 10.9B.
2. Live INDstocks holdings and trade-book API shapes (`X02`) remain unverified.
3. Phase 10.8 P2 findings (`F108-01`–`F108-05`), `brokerImport.ts` replacement vs incremental policy, break-even/contradictory status label policy, 6 historical OpenSpec strict failures, and external checks `X01`–`X04` remain open pending owner decisions.

---

## Final recommendation

**`C. BACKUP CONTAINS NO USEFUL HISTORICAL FINANCIAL DATA`**

The backup is authentic and intact, proving the pre-Firebase Supabase database held **zero portfolio snapshots and zero transaction/broker/sync records** as of `2026-10-21` (only 13 disposable Yahoo Chart EOD price quotes and 1 email-OTP auth record).

**Next step awaits explicit owner authorization:** since no historical broker statements or database financial records are recoverable locally, the pragmatic path forward is to either (a) authorize a targeted **Phase 10.9** hardening pass for `F108-01`–`F108-04` + `ISIN` persistence in `syncPlan.ts` (plus owner policy for `F108-05` and break-even labels) using V2's stronger reconciliation engine, and/or (b) execute a read-only live INDstocks payload capture (`X02`) and supply redacted future broker statement exports when available.

**Stopped here as instructed. No Phase 10.9 remediation started.**
