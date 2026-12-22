## Integration checks for Phase 7A

Use the integration root, installed dependencies, Java, the existing Firestore v1.19.8 JAR under the user Firebase emulator cache and firebase-tools 14.11.0 installed locally or in the npm execution cache. Free loopback ports 4400, 8080, 9099 and 9150 before starting. Run separately in PowerShell.

~~~powershell
npm run test:rules
npm run test:migration
$env:ZF_FLOWS='phase7a'
node local/c2-local.mjs
Remove-Item Env:ZF_FLOWS
~~~

Each npm command pins a demo project and isolated configuration under .zf. The CLI runs from the new directory so the root review log is left alone. Checks require the expected executed inventory and fail if prerequisites are missing. No Firebase default project is used. The browser command uses the existing local C2 tooling and synthetic fixtures. See [the register](PHASE7A.md) for exact evidence and limitations.

# V2 local runbook

Run PowerShell in E:\Projects\Zen-Stock-Folio\ZenFolio-V2. Use the existing npm dependency tree. No cloud login, configuration values or browser profile imports are needed.

## Prerequisites checked on this PC

- Node 24.22.3, npm 11.19.1, global firebase-tools 15.34.1 and Wrangler 4.153.0 under %APPDATA%/npm/node_modules.
- The launcher uses the installed AuthEmulator class and Wrangler's bundled Miniflare directly. Their internal APIs are version-sensitive. It does not invoke deployment or auto-download commands.
- Java 17.0.21.1 ran the existing ~/.cache/firebase/emulators/cloud-firestore-emulator-v1.19.8.jar directly. This verifies that specific combination, not future CLI releases. The application uses the existing firestore.rules. Index deployment and production index behavior are outside this run.
- Browser automation defaults to existing Windows caches under AppData/Local. Set ZF_PLAYWRIGHT to a trusted installed Playwright module path and ZF_CHROME to the compatible headless Chromium executable if the cache moves. The launcher performs no install.

## Start and verify

1. Open a terminal in the V2 root. Run `npm.cmd --offline run dev:v2` or `node local/services.mjs`. Keep the terminal open. Use the same process tree for automation because separate shell sandboxes may not share loopback.
2. Wait for the local command prompt after Auth 200, Firestore 200, KV 200 ok, anonymous health 401 and quotes 503 LOCAL_DISABLED. Stop if any response differs. Do not start a second instance.
3. Enter `seed` once. Wait for both accounts and exit code 0. The expected Firestore permission-denied log is the cross-owner test. Use only these synthetic accounts. Their passwords are random per run and passed to the test children in memory.
4. For ZF-007B enter `shell-check` after seed and wait for `shell-check 0`. This uses the sample account and writes eleven app captures to `docs/screenshots/zf007b`. Then use step 5 for the separate empty-account trade test. The historical baseline command below rewrites baseline evidence and is unnecessary for B.

   Enter `browser` to run the authenticated Chromium checks and refresh the screenshot inventory. Wait for browser 0. Use a fresh profile for any manual viewing at http://127.0.0.1:5197/login. Do not enter real credentials or broker tokens.
5. Enter `trade` after capturing the empty scenario. This changes only the empty fixture account. Check for quantity 4 after refresh.
6. Enter `stop` in the same terminal. Auth and Firestore are ephemeral. On failure stop the launcher and verify local ports are free before retrying. Never terminate an unrelated listener.

## Addresses and persistence

All hosts are 127.0.0.1. Auth uses 9099, Firestore 8188 with a dynamic local WebSocket, Vite 5197, and the API bridge 8789. Miniflare selects a dynamic port. The bridge drops bodies, credentials and query strings. Only health probes are enabled. Other requests are rejected by the local Worker. Local scratch, logs and temporary KV databases are under ignored .zf/ including miniflare-*/kv. Do not rely on KV surviving restart. Vite uses the V2 dependency cache.

## Checks

- `node local/check.mjs` tests configuration rejection, SDK wiring and financial fixtures. Two expected Vite configuration error messages precede success.
- `npm.cmd --offline run test -- src/lib/portfolio src/lib/config/firebaseConfig.test.ts src/lib/market/ src/lib/alerts/evaluator.test.ts src/lib/dashboard/presentation.test.ts --maxWorkers=3 --minWorkers=1`
- `npm.cmd --offline run lint` and `npm.cmd --offline run build`. The latter is expected to fail closed without approved production configuration. Never supply real settings.

## Recovery and destructive resets

No reset command is provided. A destructive cleanup requires separate owner authorization and verification of the exact V2-only target. Do not clear shared browser state or use original migration, remote CLI, broker or live E2E scripts.
