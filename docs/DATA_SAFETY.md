# ZF-002 update

The original ZF-001 lock remains on build and ordinary dev. Only serve mode v2 injects fixed demo settings. VITE_ overrides are rejected. Fresh Chromium, CSP, isolated temp directories and worker outbound denial were tested within the limits in BASELINE_TEST_REPORT.md. Do not use real credentials. Auth and Firestore are ephemeral.

## Historical ZF-001 record

# Data boundaries
The original app was read only. No Git mutations, live queries, backups or browser sessions there. The local legacy database archive was excluded. Its contents and recovery value are unknown. Verify an owner-approved backup and restore procedure before any future data work.

Firebase Auth identifies users. Firestore stores account and portfolio state. Guest and user snapshots use browser localStorage. Treat SDK-managed browser storage as sensitive too. Use a clean browser profile and 127.0.0.1:5197 only after isolation approval. Never import browser sessions.

V2 omits real environment files, Firebase project selection, Wrangler bindings, CI, deployment state and migration output. Templates contain names only. No server credentials belong in VITE_ variables. Vite rejects supplied VITE_ settings and retains the original missing-config check. No API proxy. No server, scheduled job, webhook, emulator or KV namespace provisioned. Direct migration, broker, E2E and cloud CLI commands are outside this guard and must remain unused.

Future work requires explicit approval for isolated Auth and Firestore emulators with a demo project, local-only API and KV, no provider egress and tests proving endpoints are isolated. Never use the original default Firebase alias.
