# ZF-002 update

Start with LOCAL_DEVELOPMENT.md for the current procedure. Review BASELINE_TEST_REPORT.md and BASELINE_SCREENSHOTS.md. Services stopped after verification. No deployment, external handoff or redesign was performed. The following ZF-001 notes are historical.

## Historical ZF-001 record

# Handoff for the Product Owner

Work only in E:\Projects\Zen-Stock-Folio\ZenFolio-V2. Original sibling app was on feat/indmoney-sync at 16cd88ea3e268bf002891566ca4b1b517b293bb8. Git status -uall showed 11 modified, 11 deleted and 337 untracked entries including tooling. No recovery of deleted paths was attempted.

Read DATA_SAFETY.md first. The copied README and migration instructions describe original operations. Do not follow their service setup or migration steps in V2. The Vite configuration is deliberately locked. No deploy or external sync is authorized.

Review original.sha256 for the 316-file import inventory. The two intentional differences afterward are vite.config.ts and .gitignore. Environment templates were regenerated with empty values. working-tree.txt is a filtered record of local changes. No original Git metadata, cloud config, agent directories, real financial exports, build output or browser profiles were imported. Dependencies were copied locally after an offline cache miss, excluding caches and junctions.

Next approval requested: local-only emulator wiring and browser checks without production access or financial data. No redesign until separately authorized.
