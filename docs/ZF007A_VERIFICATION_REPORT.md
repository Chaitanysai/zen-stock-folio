# ZF-007A.2 | Verification report

19 December 2026 · PARTIAL · Independent review required

All commands ran in E:\Projects\Zen-Stock-Folio\ZenFolio-V2. Git optional locking disabled. Offline npm and existing modules only. No production credentials, installs, live APIs or build bypass. Runtime captures cover synthetic accounts only. See ZF007A_RECOVERY_REPORT.md for individual files and rollback.

## Engineering verification

Logs under .zf/recovery/checks-20261219222518. Commands and process exits follow.

| Command | Exit | Interpretation |
|---|---:|---|
| node local/check.mjs | 0 | PASS fixture, FIFO, valuation, zero basis, demo wiring, production and override rejection. Two intentional Vite rejection messages. |
| .\node_modules\.bin\tsc.cmd --noEmit -p tsconfig.app.json | 0 | PASS |
| .\node_modules\.bin\tsc.cmd --noEmit -p tsconfig.node.json | 0 | PASS |
| npm.cmd --offline run test -- src/lib/portfolio src/lib/config/firebaseConfig.test.ts src/lib/market/ src/lib/alerts/evaluator.test.ts src/lib/dashboard/presentation.test.ts --maxWorkers=3 --minWorkers=1 | 0 | PASS 219 tests in 16 files |
| npm.cmd --offline run test -- src/pages/Index.test.tsx -t theme --maxWorkers=1 --minWorkers=1 | 0 | PASS two theme tests, 15 filtered out |
| npm.cmd --offline run lint | 1 | FAIL 21 errors and 22 warnings including the required snapshot |
| npm.cmd --offline run build | 1 | BLOCKED as designed by missing Firebase configuration. No production artifact or chunk check. |
| npm.cmd --offline run dev:v2 | 0 | Completed isolated launcher run with seed 0, theme-check 0 and stop. First interactive process interrupted after seed when terminal did not progress. |

The 26 application lint diagnostics match the previous .zf/after7.log by relative file, severity, column, rule, message and multiplicity. Three Index.tsx positions moved from 1484/1485/1573 to 1480/1481/1569 with the shorter palette. Additional 9 errors and 8 warnings originate solely from snapshot copies in .zf/recovery/zf007a2-pre-correction/files. ESLint ignores dist but traverses this ignored Git directory. No lint settings were weakened. See comparison.json in the check folder for the individual pairs.

### Source linkage

Source identifiers are SHA-256 hashes of the corresponding JSON inventories under .zf/recovery. Each inventory covers 309 application, configuration, dependency lock, local tooling and fixture files against HEAD 0c2ca51. Source verification ran before and after the completed browser checks. Raw results in each run directory bind each capture to its manifest. The absolute-path inventory below includes failed attempts for audit only.

- Engineering start 69e46e9eafb8f2904dc55b534490f4a3ebc987844a5e7c7d973926cbe59f2194. Only the launcher line endings and browser probe changed during these checks. No application or engineering-test input changed. The launcher was then exercised at its final hash.
- Initial failed capture 1797699660342 at 134c85e91b35602bf4cb0e1794d2ffe80661aa0a77706a8a88cb57fa42367e92. Disregard for acceptance. Login animation made some signup labels unreliable. First Escape dismissed the toast. The automation timed out at the open dialog.
- Full run 1797699783315 at 994489c19c05e02ba200de43b7f2d8da2984f478335510046f791ddc2eb3da92. Preserved exact harness .zf/recovery/full-probe.txt. 60 images. Both requested login modes explicitly checked after settling. A separate Escape dismissed the dialog after the validation toast.
- Supplemental harness ded08511982c3786ec4313969de21f0a64d49d4849088b161f0895f14aef7ca5. Only local/theme-check.mjs differs from the full inventory. The additional probes address portal transition settling, tooltip and zoom-equivalent reflow. Same application bytes throughout.

## Isolation and reproducibility

The V2 launcher uses demo-zenfolio-v2 on loopback. Auth 9099 returned 200, Firestore 8188 returned 200, Vite 5197 served the application via bridge 8789, isolated Miniflare KV returned 200 ok, anonymous health 401, quotes 503 LOCAL_DISABLED. Use the project-specific 8188, not generic 8080. Local worker rejects outbound requests. Vite CSP, browser route allowlist, blocked service workers and host resolver restrictions were active. The full browser observer saw only 5197, 9099 and 8188, zero disallowed routed origins. Console categories included 32 CSP, 45 resource and 2 disabled AI errors. These counts do not identify every cause. No system-level packet or firewall audit. OS listener enumeration was unavailable. Exclusive loopback bind probes succeeded before testing.

Node 24.22.3, npm 11.19.1, Firebase tools 15.34.1 and Wrangler 4.153.0 used installed locations. The Playwright 1.67.0-alpha-2026-12-17 package metadata and Chromium 1254 executable were checked against canonical cached paths and locally recorded SHA-256 pins. These checks establish local consistency only. No vendor signature verification or download. The Firestore JAR was the existing 1.19.8 copy.

To reproduce with the final inventory, first validate all entries and ensure no services already own the four ports. Set ZF_RECOVERY=1, ZF_CACHE_ROOT to the current Windows profile's AppData\Local, ZF_SOURCE_ID to the final inventory identifier, and use offline npm. Leave ZF_FOLLOWUP unset for the full suite or set it to 1 for the supplemental suite. Launch npm.cmd --offline run dev:v2, require the five readiness gates, then issue seed, theme-check and stop separately, waiting for successful exits. Each suite needs a fresh emulator session. Never use the historical browser capture command here. Launcher transcripts are under .zf/recovery/runtime-*.log. No browser profile import.

## Browser measurements

| Probe | Observed result |
|---|---|
| Preferences | PASS ten combinations. Both fresh OS schemes produced light. Invalid and empty recovered to light. Legacy 0/1 respected. Invalid modern + legacy 1 retained dark. Explicit modern preferences won conflicts. System tracked OS and remained stored. |
| Denied storage and paint | PARTIAL login rendered light with denied storage. Five sampled content frames in each ordinary startup case matched expected theme. This cannot rule out an earlier pre-content flash. |
| Login | PASS Sign in and Create account activated by keyboard in both themes at 320/390/1440. Selected contrast 6.38 light and 8.68 dark. Targets 114/149/172 by 44px respectively. |
| Dashboard | PASS measured document widths equalled 320/390/768/1024/1200/1440 in both themes. Hero text contrast 17.31. Dark hero edge rgb(117,103,212) measured 3.83 against its surface. |
| Add Trade | PASS mobile dialog widths 296/366 at 320/390, height 582. Date and other full rows 262/332px. Inputs 44px tall. No measured mobile field or label horizontal overflow. Input edge contrast 4.76 light and 6.75 dark. Mobile label contrast 7.58/10.36. |
| Nested overlays | PASS market listbox opened by Space in dialog. Escape closed list. Validation toast contrast 6.29/9.15. It temporarily covers the title area. Escaping toast then dialog returned focus to Add Trade in all six tested combinations. |
| Focus | PARTIAL Tab produced a 2px outline. Account menu Enter and Escape worked in both themes but focus returned to BODY. This inherited account pattern needs focus restoration review. |
| Hit targets | FAIL universal 44px criterion. Inherited sidebar collapse 26×26, header buttons 36×36, active desktop nav height 38px, desktop close 32px and desktop select 40px. Some header edges 1.12/1.66 depend on high-contrast icons rather than boundaries. Navigation changes deferred. |
| Motion | PASS sampled reduced-motion panel, dialog and buttons reported 1ms transition/animation durations. Zero running document animations after 100ms in each theme. Canvas and assistive technology coverage incomplete. |
| Button states | PARTIAL light submit measured brightness 0.95 hover and 0.90 active. Disabled broker action opacity 0.5 in both themes. No broker request. No exhaustive disabled contrast claim. |
| Table scrolling | PASS horizontal scroll moved to 178/960/1030px and back to zero at 1440/390/320 in each theme. No destructive action exercised. |
| Zoom | PARTIAL CSS 200% at 1440 kept document width but compressed cards, truncated title and wrapped signed value. A CSS zoom probe does not establish native browser zoom compliance. |
| Authentication | PASS synthetic email login, switch/reload in both directions and sign-out with sample data removed from view. No provider, real login or new registration. |

Contrast samples derive from computed foreground and composited solid ancestor backgrounds. They exclude animated intermediates, filters, opacity, antialiasing and arbitrary overlays. Transparent border ratios in raw JSON are not meaningful edge measurements. Physical keyboard, screen-reader flow, browser-native zoom, device keyboards and full contrast compliance remain NOT VERIFIED.

## Financial regression

PASS synthetic arithmetic in local/check.mjs. Active ZFALPHA 10 × ₹100 marked ₹120, ZFBETA 5 × ₹200 marked ₹180. Code asserted ₹2,000.00 invested, ₹2,100.00 current, +₹100.00 unrealised and +5.00%. Closed two ZFGAMMA at ₹100 against ₹80 yielded +₹40.00 via FIFO. The UI showed two open positions and one closed. Both initial samples and a fresh login after trade matched compact values and excluded ZFNEW. No production data or market claim.

PASS fresh empty fixture, missing-field warning, synthetic ZFNEW submitted with price 120 and quantity 3. Reopened edit recorded 3, changed to 4, reloaded and reopened to verify 4. Loading and disabled quote error were captured with a deliberate delay of the local response. This was a UI persistence check, not a direct database export. Dense and empty states captured separately. The dense case establishes rendering only. Financial blockers 020 and 031 remain open.

## Supplemental run 1797699970754 | PASS for sampled states

Both open dialogs changed via a simulated cross-tab theme storage event. After settling, white changed to rgb(36,32,68) and the reverse produced white. The early measurements from the full run were taken during transitions. Hovered chart tooltips rendered in both themes with sampled label contrast 7.58 and 10.36. At 720×480, the equivalent layout viewport for 200% of 1440×960, page scroll width was 720 and the date input took focus in each theme. This supplements the CSS zoom captures. Candlestick fetching remained disabled. All eight supplemental images and their metadata are below. Both launcher processes exited 0 after the full and supplemental suites. No services left running.

## Section reachability | PASS

Each visit required the existing section control to become aria-current=page at 1440px. Wider checks cover dashboard and form responsiveness. This is not an action-by-action certification of every section.

| Section | Light | Dark |
|---|---|---|
| Dashboard | PASS | PASS |
| Portfolio | PASS | PASS |
| Trades | PASS | PASS |
| History | PASS | PASS |
| Journal | PASS | PASS |
| Charts | PASS | PASS |
| Sectors | PASS | PASS |
| Performance | PASS | PASS |
| Watchlist | PASS | PASS |
| Alerts | PASS | PASS |
| News Feed | PASS | PASS |
| AI Insights | PASS | PASS |
| Export | PASS | PASS |

## Evidence inventory

Capture paths are absolute. Width × height is both viewport and PNG size at unit device scale. The run heading supplies the SHA-256 source identifier for every row. Authentication images are unsigned sessions. The loading/error images use a draft in the empty fixture. All capture hashes and dimensions were read back. The HTML emulator banner obscures the bottom of some mobile frames, particularly sign-up. Do not infer missing application fields from that obstruction. Failed attempt names indicate intended states only.

### 1797699660342 | FAIL excluded | 21 PNGs

Source SHA-256 134c85e91b35602bf4cb0e1794d2ffe80661aa0a77706a8a88cb57fa42367e92

| Absolute path | Fixture | Theme | Viewport / PNG | SHA-256 |
|---|---|---|---|---|
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699660342\signin-light-320.png` | login | light | 320×740 | 17d8f6daf43797d1b0838cfe5c9f7ce37d689e980a40b271c26c1972749efea3 |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699660342\signup-light-320.png` | login | light | 320×740 | 94a4cb591d9f5218ea2e2ebe2fdee43b7e80b099482224450e7d92375f032d08 |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699660342\signin-light-390.png` | login | light | 390×844 | a1fff184f48aa4f7dc5bb7d5e4e9f2b2f905a507bb503e3f5b379cdd5f454ea0 |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699660342\signup-light-390.png` | login | light | 390×844 | 72dff4019b9c42785362cd66e516d65d980d8493f33d1a7101e1adb46e6f5e80 |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699660342\signin-light-1440.png` | login | light | 1440×960 | 374063d35a15779dcddc22f24973f0726c4dd5843491d758b1c5eddde6d9006e |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699660342\signup-light-1440.png` | login | light | 1440×960 | 1a978c4dc0fc3e703b48b53f5206ce17f19557bbaaf1057394b0f48c7437eeff |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699660342\focus-light-1440.png` | sample | light | 1440×960 | f28f61968f5b2be7674297d405533991ab567050b15346b21379bc23fb57f42c |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699660342\account-light-1440.png` | sample | light | 1440×960 | ed849dd67c8ea3d65cf162656c0adcaf43f7ab9211287219dd853cc4b3ad7c99 |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699660342\dashboard-light-1440.png` | sample | light | 1440×960 | 1500f5110d6a1e6e0ba9973b0a51bebf4fea0121255e217d86b15c56a2f6fa03 |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699660342\holdings-light-1440.png` | sample | light | 1440×960 | 0e17aee183e0cea3dbac1e2492fc076c8ae45fc28aaf836bb2ac296db6b111c3 |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699660342\trade-light-1440.png` | sample | light | 1440×960 | de8718d7f6b503c44bac18959342607f75e8d8d2f567163f783811217d99e806 |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699660342\select-light-1440.png` | sample | light | 1440×960 | 645f6797cdc41b166906fae19b9bb186d3c2ce439864bb0d57acab26114d022c |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699660342\dashboard-light-1200.png` | sample | light | 1200×900 | 299a641f85c8d2cc066d1b92d2ecbfcc6d07a0e5f3a84cd997b627fa50e28e5b |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699660342\dashboard-light-1024.png` | sample | light | 1024×900 | 165ea4caf515e91b7a0de3b9e3a0dc7628ec9e91cd81ff28d2f26a6ca51121ff |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699660342\dashboard-light-768.png` | sample | light | 768×1024 | 515cc93acd5bf5755bb50bd2d9fcc271c2e9ad10e5a1bd96abff35cdabd61ac5 |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699660342\dashboard-light-390.png` | sample | light | 390×844 | f987d04b0423c3ebbaa6f2c4a36678b7849ff6ad5f8a66656f96aeebb5973d5e |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699660342\holdings-light-390.png` | sample | light | 390×844 | 46955fcaed6f64098de441c6f86719a6deb5f0e30298f2fa126387111ff992e2 |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699660342\trade-light-390.png` | sample | light | 390×844 | bfc8630ce7da46ea624b89fa1cce447c8d2e57da757c7c5f294fbdc92986bf8f |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699660342\select-light-390.png` | sample | light | 390×844 | 4f6c5f1e98c1eca626ad8a9dc57cc4d9c25da2c1b306720c507028a148f0e000 |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699660342\date-light-390.png` | sample | light | 390×844 | dcc4b3b4c8d066d3575416ec31807a10889615eca83941aab57f0fe15e3347e1 |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699660342\validation-light-390.png` | sample | light | 390×844 | 9ebfccd6ca2d4a6fca0dcbec2cf4d9884f564e95740e0c132a1e1ed19d61f619 |

### 1797699783315 | PASS capture | 60 PNGs

Source SHA-256 994489c19c05e02ba200de43b7f2d8da2984f478335510046f791ddc2eb3da92

| Absolute path | Fixture | Theme | Viewport / PNG | SHA-256 |
|---|---|---|---|---|
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699783315\signin-light-320.png` | login | light | 320×740 | 696096f8a5f5b25f54d661b940ccfe1da0aa960c3b65652f19bbdb0429c8689f |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699783315\signup-light-320.png` | login | light | 320×740 | b4d5781dee21b05a5cc5129952740c255d40abc761174848bb0146fcff9ecda5 |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699783315\signin-light-390.png` | login | light | 390×844 | 3adbe72c7c9059b4fe0a6c7dedff7d8f51c2aa40bba651f5d4cba3ff8d4a4e6a |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699783315\signup-light-390.png` | login | light | 390×844 | 9914ca50ac65fe69e5736100aa7e9c7463a32092d1887f1ea78b69ad40b0ddb4 |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699783315\signin-light-1440.png` | login | light | 1440×960 | eee894f217116aa1d190d809f51853fcbcd7b9e3ea5f413103d94dc7e411d73f |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699783315\signup-light-1440.png` | login | light | 1440×960 | 36ee5ac2d6ba56b5802f4009a24e629f9aae72ad81642c60e8d5d653d62f177f |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699783315\focus-light-1440.png` | sample | light | 1440×960 | 44337b6a5f776c0c715b65226b44d35fb3c18d7fd45f7e8f7cb21abaf9ad8ddf |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699783315\account-light-1440.png` | sample | light | 1440×960 | 27b4349981266af774eabc23321038d753b04152c7f28c0c5629403ce643eff9 |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699783315\dashboard-light-1440.png` | sample | light | 1440×960 | d93c253a265fa9aa64ad563b3a3bb510f8060e5ba31dcfdb641783138c4f26b1 |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699783315\holdings-light-1440.png` | sample | light | 1440×960 | 4f3e92da62d7259ca91819cf21ca32ea74ee27be7c942590d37ce6239bbe0e3d |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699783315\trade-light-1440.png` | sample | light | 1440×960 | 36ebb67c34239df7404b56ec01ea13d28c35f06fac5b46b5501ec5cd46731988 |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699783315\select-light-1440.png` | sample | light | 1440×960 | fd59d9d54b962ea1f92c58291e9302f74a8e2b736f7c838284b339277bb3eb2e |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699783315\dashboard-light-1200.png` | sample | light | 1200×900 | fc475913f29d087f2c8c6399ab67e0b80d16d95f5b85b1872d89a9076cff25fa |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699783315\dashboard-light-1024.png` | sample | light | 1024×900 | f8e88769f3e77a1a6b625ee7afa342d71656b6ee9966a6fb15caf82fc5ed1a11 |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699783315\dashboard-light-768.png` | sample | light | 768×1024 | 9136647636454b48227277016362802a3a61ae9d47095f5589c33fc9771ce97f |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699783315\dashboard-light-390.png` | sample | light | 390×844 | e0a28b96f368420a8f541627830b63575b49ca54cec06ac861fe5bbcafa94385 |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699783315\holdings-light-390.png` | sample | light | 390×844 | 100e1b82253074d63dad1386fb20779dad0d0a54b9c5a47bde93d7ceab65bbc4 |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699783315\trade-light-390.png` | sample | light | 390×844 | da1ca96e0e47272766c992d9a9fc2cf65204eee50283fe54ad5cd63f1276cf2c |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699783315\select-light-390.png` | sample | light | 390×844 | c33bae9bc7bbf50df98bc25fc8491a6c6eb22b7c6c8e3021021b9c3689cf6f23 |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699783315\date-light-390.png` | sample | light | 390×844 | 4ed2b3814a58443648cfe53b65eee7fb8a2e061df450197f1e05ade2495e423f |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699783315\validation-light-390.png` | sample | light | 390×844 | f72397efe78509c89a0ee591ca22c69497e73777075242f915c76c25ea7925ad |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699783315\dashboard-light-320.png` | sample | light | 320×740 | 6963a17e2086d1815a56e39bfddacffedf2d843891aec40b3ab1b59a44c29b29 |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699783315\holdings-light-320.png` | sample | light | 320×740 | 63bf0d2ecc77c7233d1565f9e72c7a4c11bdb13d359c62e97bc2b44eb9f2452b |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699783315\trade-light-320.png` | sample | light | 320×740 | cc3a43e6549332269c9ece5524aae8b39e0f0efcf6835964b2092ea4cb55586d |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699783315\select-light-320.png` | sample | light | 320×740 | 3522e40572380612603e8a55b94f69bcfda4c8d53f81516515c148844cf15818 |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699783315\date-light-320.png` | sample | light | 320×740 | 59a08f5844f235ef732546eaff86cb74d9ff38ddf76ae78e9a0921822a875a89 |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699783315\validation-light-320.png` | sample | light | 320×740 | 58b8dbe653a202d5f302ff4a29a50ff84a9d87ec1436b52ba840fd368c272706 |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699783315\zoom-light-1440.png` | sample | light | 1440×960 | a6f770d4e9f9eeaa7c824fd456f5b3c4bbf6fda46638e9fece2f3306bf76f90f |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699783315\signin-dark-320.png` | login | dark | 320×740 | 8c9f562b188d9d880a3ad9bdb97c2f9c241dd222999e43c1d50c94d196918fa7 |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699783315\signup-dark-320.png` | login | dark | 320×740 | bf152bfd966d675f7d24dd0947a4bed7eaa83cd3bf51f0d78b1c3829ec29fbf2 |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699783315\signin-dark-390.png` | login | dark | 390×844 | c8a8eb9555b72b74b87ac41efbbc27a5641919fb640c67bd4f5f73ed393eaec5 |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699783315\signup-dark-390.png` | login | dark | 390×844 | d0f209ba79bb345c7f64868ad777956a85b92fa8136bfced80b8ff7b20319c42 |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699783315\signin-dark-1440.png` | login | dark | 1440×960 | c44be7ee3ea49054c2f74f7488231e4129fca24044bc9f64d72259fa283e816f |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699783315\signup-dark-1440.png` | login | dark | 1440×960 | fb38106be2f89443ec85fa2d1a5be4754f55ab0077013b0bb396dc9ad04086f1 |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699783315\focus-dark-1440.png` | sample | dark | 1440×960 | 500fe399e5fb6f9c38429bc75ee3d56fd54a8221f895121b02b998654f7376fe |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699783315\account-dark-1440.png` | sample | dark | 1440×960 | 24ffb1cd80f377a0babc3fdff58a509fe1ac855b3b22bb8fd6ce65aa36ada766 |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699783315\dashboard-dark-1440.png` | sample | dark | 1440×960 | 3c4e96938e9f5f14bc82dcd2e03ffdc3084828f468e59243aadb86adbbf00cfc |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699783315\holdings-dark-1440.png` | sample | dark | 1440×960 | bbdb70ad30fecf03be4ccab139a3e9b2843f3111714668355eef72813dc7d0f2 |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699783315\trade-dark-1440.png` | sample | dark | 1440×960 | 9c25b6dfdf6850ac62f20a6eb31350850cac4673cc8b69ac0625fb269891d820 |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699783315\select-dark-1440.png` | sample | dark | 1440×960 | 4aeda477182832779839a041b34a2e949355146c00d4210f7ac3d12250d36315 |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699783315\dashboard-dark-1200.png` | sample | dark | 1200×900 | 137bd290331eb68f3c789c627ce2d4e8e21546e25322276cc38400e8d5870ccc |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699783315\dashboard-dark-1024.png` | sample | dark | 1024×900 | 1b22cba3dc3a6c94536b76873d99559b41968d60d638a087be72ff3a980c2463 |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699783315\dashboard-dark-768.png` | sample | dark | 768×1024 | 3acf8f9e47f3da8e35464d7c4e9867e247050b27ac1e309c4f6ee34ab6bc42f6 |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699783315\dashboard-dark-390.png` | sample | dark | 390×844 | 68f6439df33498211e99ad7ae4995da4950cfb0d5121798494df2759574c10ab |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699783315\holdings-dark-390.png` | sample | dark | 390×844 | fb0777f32a8b8bf9a2e497e9edf267ab24e9d091b00fd24ecabee6213c2d9edd |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699783315\trade-dark-390.png` | sample | dark | 390×844 | edd129d361f3bd3bd2f9e5d11581643bb1f700b78512a3a248cfbae13764444d |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699783315\select-dark-390.png` | sample | dark | 390×844 | 7d6333bf2494e35af45886054edb207e4a4f9f0012660fefd6aa3ebb0292ff1a |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699783315\date-dark-390.png` | sample | dark | 390×844 | 299b720ade43981a3cd5ed67a55bb3355f9ee25de2043c29bc3c4bf47e005976 |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699783315\validation-dark-390.png` | sample | dark | 390×844 | e46d4d4a5ef14cfce02cd10259e89e8cd78179f0a0650ba42b05d89d575ff709 |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699783315\dashboard-dark-320.png` | sample | dark | 320×740 | 576ecf14edb516b97b676a319e450f6781de9c69cd061a6aec55b72c95df6268 |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699783315\holdings-dark-320.png` | sample | dark | 320×740 | ac15f29f9a16699e0561ec47af5a53835f4b2fb7576394b2812782ab128db34f |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699783315\trade-dark-320.png` | sample | dark | 320×740 | e68823c4cbf89656efbccfdac3765c22ed3a43309589a395411658c43280c589 |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699783315\select-dark-320.png` | sample | dark | 320×740 | b954926bde1942dd4d114fd5472d9d2f3f28240a79abb0126e7e66f536c4121c |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699783315\date-dark-320.png` | sample | dark | 320×740 | 0e987dbe83cb08f995d2a5d0cb1f34e66d7a7b489def44c4458d8f8f167ee579 |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699783315\validation-dark-320.png` | sample | dark | 320×740 | 0b182a09c3a421888d56dec310990bf6fa956619509beae201b67721d3a50ad6 |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699783315\zoom-dark-1440.png` | sample | dark | 1440×960 | 5b6f8cc120b0549e590f1a5946da9381fc47282e48f74448481b064d91971d98 |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699783315\dense-light-1440.png` | dense | light | 1440×960 | f8b02534340e4a32bba3ec5b864ee51c94686e400b4aec3f34c4eedeaa29d399 |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699783315\empty-light-1440.png` | empty | light | 1440×960 | 75bb4a10cb560a5960a21024fef8c84331041a36361a23655f17a1cd811f5b67 |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699783315\loading-light-1440.png` | empty | light | 1440×960 | 7242a6a6db93ac5d76a4098110f6186ed323fb80f6cb71413b29a65a2720a36d |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699783315\error-light-1440.png` | empty | light | 1440×960 | 08a2e3ca68e86107cf05f018b06508789e1d966fa86d4fa8edb645e88c0e97c4 |

### 1797699970754 | PASS capture | 8 PNGs

Source SHA-256 ded08511982c3786ec4313969de21f0a64d49d4849088b161f0895f14aef7ca5

| Absolute path | Fixture | Theme | Viewport / PNG | SHA-256 |
|---|---|---|---|---|
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699970754\tooltip-light-1440.png` | sample | light | 1440×960 | d3732a27c6cdd08fccbf50cb7f679bd2f886bd727ced15592ab82cb1e7755bf2 |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699970754\switched-dark-1440.png` | sample | dark | 1440×960 | 5a7ee6cad9ca16853f29edac15396a9693011a0fe2e5857e9194fe6167f529d7 |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699970754\reflow-light-720.png` | sample | light | 720×480 | 391e9f4decd8ce0667f542b557fd8e120d5e53036f5d07ef2949281bc3575687 |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699970754\reflow-form-light-720.png` | sample | light | 720×480 | bc543f437fdcf455ac6ec979a3987526339dd0bb5ffddb4f26f86db323a4a5cd |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699970754\tooltip-dark-1440.png` | sample | dark | 1440×960 | 948dbc9cf47d367e6f132ba6e132f1eb378cc51c9aa02994995f7ef1cc765706 |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699970754\switched-light-1440.png` | sample | light | 1440×960 | fababe9bcae6bc93fdb4221553694cd330636e256216b65d824f444bee4cbac6 |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699970754\reflow-dark-720.png` | sample | dark | 720×480 | 8c85fe645c10f0b125392ad5cb62bd5bfa29431d270fbf835e72d7307eb15941 |
| `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a-recovery\1797699970754\reflow-form-dark-720.png` | sample | dark | 720×480 | 2d583eb77614d7dbbf63a9d0d1a1637c84147f9c9eb42da57014c3174c98f1f5 |

## Original application and Git state

PASS before and after. E:\Projects\Zen-Stock-Folio\app was read only. All 316 docs/original.sha256 records matched, with 22 tracked status entries and all 28 filtered baseline lines present. The remaining 331 untracked paths lie outside the baseline. No claim about their integrity. The 50 historical PNGs and eight reviewed local artifacts matched the snapshot after recovery. No tracked baseline or ZF-006 image changed. No staged changes, no remote and HEAD unchanged. git diff --check reports CRLF as whitespace on existing CRLF paths. Inspection found zero added lines ending in spaces or tabs before the line terminator. No blanket normalization.

All 26 tracked edits are unstaged. Additional untracked entries comprise the 50 original PNGs, original untracked probe now updated, 89 new PNGs, three results JSON files and four recovery documents. The complete final status including the documents is preserved under .zf/recovery/final-status.txt. No staging, release or archival authority.

### Modified tracked files and final digest

| Path | SHA-256 |
|---|---|
| index.html | 7fc75bde7f98c7e629cd5e54f3bb53496b508912ec014cfdf16513614822509d |
| local/seed.mjs | 3cfc09c03b84cb3fe71a0b14fdbe35d91b43e7a65a27172c25b0cefbfa159a68 |
| local/services.mjs | 4203c5c1fc6254c38dec62786bcef9a8096259d8c0b225a1633d7937c884d897 |
| openspec/changes/zf005-design-governance/proposal.md | 9a3cca534a1d084b6cf6630e032e374263e883b67377f3e7980f11ea4d2fb0b9 |
| openspec/changes/zf005-design-governance/tasks.md | 7e5d4eb4c0e633316ab7355a739341040e175dd8e06bca50da089ef005f7ced7 |
| src/App.tsx | 9126a577b351bf1be0807eba34d5c3402755689bb7910149258ac4b6972e4c29 |
| src/components/AddTransactionDialog.tsx | 09418b5d31940db2ff1102dd2ec9ac70e0045f64fd47760f1b640be08b492e1f |
| src/components/ErrorBoundary.tsx | 9bb912d66d3d2ccf669456e884bcef99e8d4a036b9e8c44b97c213e262ceb539 |
| src/components/FnOTable.tsx | 754f0c23422063dfb7bed33b6e856b6af5766713a2a0e39189f1cb0eff9e5328 |
| src/components/HealthPanel.tsx | b1f9ab062bb61d4f6c526e72fdee8ba77d5f2ecc179ba547ed9421b25f2af99c |
| src/components/MarketCandlestick.tsx | a850870ddfcb14c2fe309842b35ee619b69c16a1608aeb27ec2f1c5cac575d73 |
| src/components/PortfolioCharts.tsx | d2ce544ef3c6db3d47b406eebcaba57db0a7ed4cd14cc5dcfe0db8ea3b93c2ff |
| src/components/ThemeToggle.tsx | 493e303f0590a0ff32000b1e3f559c309a6284d89bff325ce7ad90b7660d7fd7 |
| src/components/ui/badge.tsx | e36d74fca3cedcd5942c9754e49c130c78a552d9799637baa15b2c9ebdebdb9a |
| src/components/ui/button.tsx | 1b8b8294c06b5d7ca7c3aa31bbd4867ef2554b59d52fb61749384022714c7566 |
| src/components/ui/input.tsx | f6c49701d5cd9c75d7ade15abb42cc79caea7bf977aa09db617d1d54b420bbf3 |
| src/components/ui/select.tsx | ff1d385331143484d6d96eb992ed6da2d03a2f817e6bd33df42260628c1f0db5 |
| src/components/ui/skeleton.tsx | 230ba01b88e6d456cdba345dd301e39c98d4c69253df967364725190d6812d59 |
| src/components/ui/tabs.tsx | caae84e76a8fe1ca8562b81bfdf68e3319fc24f38d1c7dc284226a4c7f01a2ee |
| src/index.css | ea83d88d90538cd82faa042dc08c22148e00cd6484f442ede736e79449a99948 |
| src/main.tsx | bb2bd1afa62aeefd7d75b0279ed6da31f63ea7a982a618f247534803bdaf603c |
| src/pages/Index.tsx | 99049ba5a4c6a444295df64cb2a09f84d049564974f3f6793a3d9f541bfdaee4 |
| src/pages/Login.tsx | 5893bf0b4fc00fb53ede6a24e3172b3bb406e5bec4230403daa589544ededd52 |
| src/styles/dashboard.css | 5d0fe25fa7294d142a2371cc1dd13426a658e29e816dd500ac21516351244ab6 |
| src/styles/landing.css | cf21555b93178605d06d533408a8c92f6f050b45a2c5920ebf856f8c58c3674c |
| tailwind.config.ts | ad0812d6254097d4c551fbeda21e6d35b4ef2c78abcd8f0a9ddcdbc74f951530 |
| local/theme-check.mjs | 5797ec9f994c5e61fec83786cb4be2ecbb2a182fdcb56cce76810792ece27272 |

### Final implementation inventory

SHA-256 ded08511982c3786ec4313969de21f0a64d49d4849088b161f0895f14aef7ca5. Relative paths below resolve under E:\Projects\Zen-Stock-Folio\ZenFolio-V2.

```text
1b55b1d844ca520d6df6293c24d1366839511cf2d00a285300574327eb61ac27  components.json
a4cd6dafce32a4548f5e2dcfd420692c7cb930d3b6b445e113c63e80bb127dcd  eslint.config.js
244f5cd12bc39edffc0a412dfc27af0e8cdf3f1847d65ce1cd3c39e59c49b883  firestore.indexes.json
42a6ed012343ad1f7d8adbd827f92cf8835e928756384c792a29bb810ab03116  firestore.rules
9a85fe9304f2aa25254d89ff13ab63920f41782c74e0699319287fbd99e2ff88  functions/api/_lib/__fixtures__/indstocks/holdings.ts
bd940133fc61a3e904dcd33a684e45ff907ca9650750fbda5e23a4e6a134a20e  functions/api/_lib/__fixtures__/indstocks/tradeBook.ts
84dc68b469ca006c5cafd633a92e557f2feb1381d98ada62770291b7b756e9e3  functions/api/_lib/auth.test.ts
a65b19c9fc92474c82ebe8d24e9b662987be36e85060e8495daff9a9ad571b10  functions/api/_lib/auth.ts
21cb0aac9c12eca4cdbc6dad3b2ad424ff0e7bef49b90910fff81d4a5c7e11bf  functions/api/_lib/brokerToken.test.ts
ce88d6ed50d5890458e7cccf0b2ba48b01c1f32c2e6265133d6ecd1fbd101c8c  functions/api/_lib/brokerToken.ts
d34ac1999d204ae7aabc168df4ae12338873b0bccba406f6fe4c2130e624f81e  functions/api/_lib/dailyLimit.test.ts
9ac803f7adf0d1f2c4825681db9eb9b91725ec9c61eb37d0ef0fc3d501c77ac3  functions/api/_lib/dailyLimit.ts
643eef3accc1157a2b43125dfbd8c8d103acc36791dcb1d881c693fd2a5e6c68  functions/api/_lib/firestore.test.ts
a5ef38b91fd4f6a3dc007369c901b90d72855838845260289ed2f08504489834  functions/api/_lib/firestore.ts
83411487a6404284395ba8eadad2a55377b58605f7f06f96bdb61a109b2fa71b  functions/api/_lib/http.ts
7d5450f88090d36f126d02ff33cdc0b374eadd725a59f6886bf1e4ee5fa1c98e  functions/api/_lib/indstocks.test.ts
4d4228d619f32644cbd1ced475441c4793c98c5d2c9124a90da7d659c75febf4  functions/api/_lib/indstocks.ts
97c9ead2aab4f10a2a75b02b33f519a3586d9368161d9842130f04af5f0b9600  functions/api/_lib/kvPriceCache.test.ts
c67308ea4e0f587f66e3f0b5b98afa56fadca78b54076e27fcf7a4f10eaaac91  functions/api/_lib/kvPriceCache.ts
499b144f14c44c5454d69ea872762bf8048639000d33cfc7c2adeb211b3676d3  functions/api/_lib/lib.test.ts
90def4f8ff5afc10150c6cc38959e6fe2b605905ee29f69c4ee6b501f5fb0a6f  functions/api/_lib/log.ts
790d5f065356e913d7e9f9fb743ef466dd8c0422ace2f541bfcfecb8f4dd4fbb  functions/api/_lib/marketCache.test.ts
c835c730dc7db820fd829bbb52504ca364f5cbc0036ffd6ae05b98e9e91c2bf6  functions/api/_lib/marketCache.ts
0304fa3cbf2339c2fb75ed70e5012ac6d3e8d2069d2dd55fb003b561c884fc7d  functions/api/_lib/marketPhase.ts
c14885c15839610e98faeb044a17a03b3b792c1d71edbf51f93b26162366ceb0  functions/api/_lib/quotes.ts
03b16fa81bc8aa9604527a7c437c65eecc0c41e810a7b10e233bc864aa7d8635  functions/api/_lib/ratelimit.ts
08882f3456181e72b5fb2ea79d4117e1b45c33d12a2c01010973500e31a32a49  functions/api/_lib/testHelpers.ts
83e86b785990aee32e6d69c35d0dc14c28bb34d9cc6aa0fe70f35e3213bf34e3  functions/api/_lib/types.ts
8ac0304a87fe77cdc166c3286a5285446d91ff4043fa94814ba1233631607749  functions/api/_lib/upstream.ts
ca8a806b520d1ffa77c00d0392ff497efd54f03575f190124e901f196dda2b6b  functions/api/ai.test.ts
86b74bf639c4d76701b9935c12b78992272affc351659ff55981beaf817a8333  functions/api/ai.ts
876df38a4f3115b3e29f26496f0fa297d8e48c7fc8588758cc608d6e9415718e  functions/api/broker/indmoney/link.test.ts
2dd01238ba3f26440b50abc131883a9e68f17b1684f576f320d5fb9802045c08  functions/api/broker/indmoney/link.ts
7dd6299959be27553ef8f1abdcc584cbdc47920423a765f5daa38239bc0d2016  functions/api/broker/indmoney/sync.test.ts
b6a98c734701c38c5d76ad4b8b5b58ba1c57e7c6326c11e0e34430dc3abfdb1d  functions/api/broker/indmoney/sync.ts
8d3feabf3a107c831ad69241a0837fcda4917523cb8619daba6a4fc7f8c7e875  functions/api/candles.test.ts
78004aeb71aab939592d3704867d3bdb0eecf0eded1bc8e788482bedcdfc3644  functions/api/candles.ts
c658443c9273845584691d8ca190bbc218c33e6eb4251ec33ddafa3b628428d5  functions/api/client-error.ts
1825fa464c7b29ce7eae9ce954dcb80a84f808c1af3b56932f1b0a24c95bb535  functions/api/fno-prices.test.ts
4cce08439669a54d115456331c242bd6c87d94e09e42936a982266b030dcbf13  functions/api/fno-prices.ts
7af2bf299c3720e92766a496b04fabe2864a511aa19bdfcf81643a31e7011144  functions/api/fx.test.ts
95fdfaa2f7914cd9e9e97679f1b4e7375bc3efd532e8ff4b596cac639008212d  functions/api/fx.ts
01e35084bc579cf3933b81cc12506f8bd990d4462f268d61940504714fc998c8  functions/api/health.test.ts
cf7ef16ced61c16094dd7848126dd47488c87635bcb6ab3772a2b73ad4599530  functions/api/health.ts
8176b5eaf2a7a22ee1b03e659fd0ad7c0cac0dc784caf8dc2a934258376996af  functions/api/market.test.ts
a7074e988d0ae71cd3eddbc5a805dc96bfeac51cd88b04d979a1e430e8d8b280  functions/api/market.ts
553866b8de2ee8e0f657357fc857a44e8b631ce6d5bace8555967ae0223b7369  functions/api/news.test.ts
fda169873522d56b29ddab5fe99642c961569ec68a77c3f373f8e9c171e3cda9  functions/api/news.ts
c9c15c6e3b5781b502d7a319a1814cf5443894863bc94e68f103bba3a1f22026  functions/api/ops/upstox-callback.test.ts
171cfd71b53e1308bacd5f84d97d66ce69e2dc8e1b7c0fc3e94360e55da8c6b4  functions/api/ops/upstox-callback.ts
1c0e81a297e410a3d44db74acc1fdc78ed49f4cb1931410da87a726cf1183b13  functions/api/prices.test.ts
80a2ef028e416b049cbd642e84fcfd3b7b0da060eb2af7d9b5ac4f126eff9ef4  functions/api/prices.ts
de467f0ad83fef474a723c39e7626e263fad1b8f31962e1f5ac76217a9c7f711  functions/api/quotes.test.ts
30b6ab2eaf538383d809866be12ae83c21ef52f4263da83e281e136555051406  functions/api/quotes.ts
37206631b7fc858419036a2f45d218ad40a9bf93326f4dd1926e97d7e537bf33  functions/api/search.test.ts
83745af4efb37bb08e464767709080cb22010d145226a43483a7c11f689c5c00  functions/api/search.ts
7fc75bde7f98c7e629cd5e54f3bb53496b508912ec014cfdf16513614822509d  index.html
ec73a1cfbd947d66b24b160b06b0c7b7459fa991c83d5891fe7f904f14d2ade5  local/browser.mjs
b425d3c5e28ad16adbb6462cc0bed2e405094f565dd296b5f33865cfd0da7af0  local/check.mjs
7685d9dfc7ea345c99604cab4d7b53b3c5ee7b94ae6d8eb01630c0a01dc8a650  local/fixtures.mjs
3cfc09c03b84cb3fe71a0b14fdbe35d91b43e7a65a27172c25b0cefbfa159a68  local/seed.mjs
4203c5c1fc6254c38dec62786bcef9a8096259d8c0b225a1633d7937c884d897  local/services.mjs
1ab3669f9d9de738c8bf4661c2bc691c6da07f3afbe57b3b3f118c6680e2252c  local/worker.ts
363b032a56d33060f3cdd0c42f373e1a44cc20459e1507f27f029606f02c6b82  package-lock.json
e1354660866dda6ee6f2e472370c93cf45ca62dfddf8f9404174ba9bc4b48253  package.json
98e8d8a143f16216f4b50a2520024f6254987049b2e199026742a96e16ba411e  postcss.config.js
c09f410ad1fa336a286b0780809a398b7cd942326000a449a1d439118e7823c9  public/_headers
a67ec38c3e8e96dd7dca3e2e5a70441a9bdccd8f112fbdd419f3ae59837ca788  public/favicon.ico
6ed771de3269ad25b24a42f3df0d866c0333ac25d82bed0b5ab1d6479901eed7  public/favicon.svg
64badf7aabda0b9630b87020ffb6095cb858ccbcf66b355c2aa08b1063954d3b  public/placeholder.svg
52710c261d851bc1ad35604017862f2a8444e7a0f02cd7b8b49e3ba92e6d4cea  public/robots.txt
8edac06c4b16a0fb87b35d54de00238d899d1f2f1fc0cdf3da98f06608085923  scripts/migration/fixtures/synthetic-fixture.json
b653746485a6a93667cf2ac1e46189c517e03c237080d8202df00c3a4690c58a  scripts/migration/fixtures/synthetic-mapping.json
1b75716b5511ad178574cd3e3656e5e8dd94544456944b4ff1d253c9ecc614d4  src/App.css
9126a577b351bf1be0807eba34d5c3402755689bb7910149258ac4b6972e4c29  src/App.tsx
3eb7327f4fca2e908b88c38076ec937a49fbc9413d2eddd90f25d7f548ba9d7b  src/components/AIInsights.test.tsx
4bb61baabd995437fa660ea74eb164eaabb5538a9207e01f84eebeb5e94759de  src/components/AIInsights.tsx
0bdad7552bb09aa46930deda5012da2182c3bb8c5afdba88b6c7705f9c86c53f  src/components/AddTransactionDialog.test.ts
09418b5d31940db2ff1102dd2ec9ac70e0045f64fd47760f1b640be08b492e1f  src/components/AddTransactionDialog.tsx
e93543867aa3addf07546580732308209bbe4092c7388d546ef6ca5aa3d2a3a0  src/components/AuthModal.tsx
f61d27201b98d21c0575c5b7d41473732bb8f1edf65b8024e0e0d831f9df5607  src/components/BrokerSyncCard.test.tsx
781e6f3c23f1a70c36c81fc06593a37a38a0cfae094a29bcca6421d3a35d7149  src/components/BrokerSyncCard.tsx
848a4545f728a6d4fbbdd66b4d95b61e40007688d6075e592ddee3cbfe5af3b2  src/components/DashboardStats.tsx
842ad99c0477344bb5a038ff22814e31a09eeffdd3759ebfc043b50ccfdf7633  src/components/EditTransactionDialog.tsx
9bb912d66d3d2ccf669456e884bcef99e8d4a036b9e8c44b97c213e262ceb539  src/components/ErrorBoundary.tsx
33dc9fc466140a526fa439b1627314c19ee6e2c861af5a7040de1f0a3ae56bb4  src/components/ExportPortfolio.tsx
e2859da62d922dc6ec369a6f3315ac42bf765f995029451646eb3852c2acfe55  src/components/FnOTable.test.tsx
754f0c23422063dfb7bed33b6e856b6af5766713a2a0e39189f1cb0eff9e5328  src/components/FnOTable.tsx
b1f9ab062bb61d4f6c526e72fdee8ba77d5f2ecc179ba547ed9421b25f2af99c  src/components/HealthPanel.tsx
759ca38d95e75cff24eaae1f39a53155787bf50019e33cbe9f7f430f634c6063  src/components/ImportTradesDialog.tsx
625517315a156f2330656cfe46ffe3b2ae6e7fb8225c21ce3cf50e2bf6dfd039  src/components/LoginHeroVisuals.tsx
51bd94b3a2926441ec9ee2807f59e063d6b3b620adf1d302e7ad3e41a596fca6  src/components/LogoMark.tsx
0084a9bec2fb9614cd2691a7673cc42f91339a712e0eb8df861dfcc4357529e5  src/components/MarketCandlestick.test.tsx
a850870ddfcb14c2fe309842b35ee619b69c16a1608aeb27ec2f1c5cac575d73  src/components/MarketCandlestick.tsx
6cce7d6b80d17897613647aa270e4e68f39d0f21aad021b8577190b0406c8fba  src/components/MarketIndexStrip.tsx
ae74980e699af0c3cd0ad42663626cf49c543ced33c81423bd345ac307b3c13a  src/components/NavLink.tsx
9a85d54a53fb87490c2ad18bbcdd6174d43cf370b384561f987b8828c658d572  src/components/PortfolioCharts.test.tsx
d2ce544ef3c6db3d47b406eebcaba57db0a7ed4cd14cc5dcfe0db8ea3b93c2ff  src/components/PortfolioCharts.tsx
401728d20acdc5a019de9aded8401ce5add81dbb8bb9469666197e1a9455d00d  src/components/PortfolioHistoryPanel.test.tsx
9850c7f59e94f9a9b0f24c6109edb7a7a3d1b765b4741a15a89ccad633d4bfea  src/components/PortfolioHistoryPanel.tsx
6f9d8e5ac26f41092c8c6652fae41c7e2358ec31915d84eeb6ecd329c9a0ae04  src/components/PortfolioTable.test.tsx
733637f454fb35519bed695e137f1062ff7d9ad6e7b4a4342f392e976a2cea26  src/components/PortfolioTable.tsx
3120f8e14f87dc9d2a33b8d462d7de15841995b65526b3bc8bf913b00e36a19d  src/components/PriceAlerts.test.tsx
358786fde92d07b5809baf14cd8873f0cb8ef0e4052550f6d7e439a522cd6df6  src/components/PriceAlerts.tsx
80ea5dc8effa0c0e6bffc9b1b4cfc1dc7d7aa7a4acde2bcf361d4518611b9a7d  src/components/ProtectedRoute.tsx
e4c74718c62890c1823412d966058de8e1aedb739a4258eeecada53ef0bc13e5  src/components/RiskAnalysis.tsx
9b2b374fb7edb2cc2eed2b6611d9cc8a5991e33903bc9cc619a5fed3c1fcaca7  src/components/SectorDiversification.tsx
aabbac0707b368149b34c340e7b461c265a1678b1fd50bbd9304320be093c113  src/components/StockNewsFeed.test.tsx
9383eb22679ac23958b0d9efe949d2adfd12b51f3f383e4e5e03fcbf71d49036  src/components/StockNewsFeed.tsx
4d7b08ff773c2a5d51e5893de2edad826b32d2a6b395397fe41db15c42453c07  src/components/SymbolSearch.tsx
493e303f0590a0ff32000b1e3f559c309a6284d89bff325ce7ad90b7660d7fd7  src/components/ThemeToggle.tsx
7ab0378fb629dbbfc6273b27a020955989b3ec0f62c8c92ec04b0abf93163c1d  src/components/TradeAnalytics.tsx
dc4e7589299cec77a1bf0122303c104de6eebc2fd941053cc633d9ecb449cff4  src/components/TradeHistory.tsx
9ef22dba8ed695281609a456068fafa0350e49bd607ce6e875ba15a5d3c383e3  src/components/TradeJournal.test.tsx
ff2d61ea05e76ba55441b5871fe18eacf4b2fb4c2edfcb2bb598e0dc1f3f6074  src/components/TradeJournal.tsx
1bbe7efe9f0895f0bbd17cbf439ed745d6c946313aa3bf6eb4855b9af304b95a  src/components/TradeStrategyTable.test.tsx
79f53b5f423afe08a1e65f499822730b7e392097511bcdcd27a41966f968305b  src/components/TradeStrategyTable.tsx
55f56dc64fea12e68d878141a99e74e36e0527c55e7f00655769545d2e6757e6  src/components/WatchlistTable.test.tsx
58e4e4903a7cf2c91a790f172854c5534f66ebb300fa2f32654bc22102363e5a  src/components/WatchlistTable.tsx
5f6fbb45ea54ee1e7c75a5be54fdd9b1d0cf467169d13c3e006d7f88a825b450  src/components/integrationSurfaces.test.tsx
cf687d982587ba6574493381273b7e4f9ad453afd01bcf8a94ff2dd5716fd558  src/components/landing/DashboardPreview.tsx
a8ddbe7b272ac3e627b58876ce8cc2a8919f55182f616d144bbc97bd606ba19f  src/components/landing/LandingNav.tsx
c58808ea476b4fbf1b03e95c5126faac81cbf34e747ab29bf8ab1ea3b9c7d8d0  src/components/landing/useReveal.ts
dedb1e79e973f5be7bbe9149c56e6de293e3c831269192084a664cb40eb9ea49  src/components/ui/accordion.tsx
9397170b7fd313ae949e7d3ece7ce4b6395c65af99d61f7d40657a793830d1b5  src/components/ui/alert-dialog.tsx
f6e25204c7dbe2d52bca2d8fa6ba2b770cd92fc6b6182b24b8504cd2cfa14235  src/components/ui/alert.tsx
67c60b91df6dc9fc729390742b04c02d40c19f51f7a2d4f79110911a061266bb  src/components/ui/aspect-ratio.tsx
fb40d976244fd1053055b2c01bf8789aabca8299d2b6383c5d23c15ed06dd961  src/components/ui/avatar.tsx
e36d74fca3cedcd5942c9754e49c130c78a552d9799637baa15b2c9ebdebdb9a  src/components/ui/badge.tsx
cdb4909b5375a2b2e3b6613a217b1b357e6fe1bac86a98e0ba9a55ed8a96101d  src/components/ui/breadcrumb.tsx
1b8b8294c06b5d7ca7c3aa31bbd4867ef2554b59d52fb61749384022714c7566  src/components/ui/button.tsx
a52d8aeed9df4b5eefc45e489b488923f036ca7ea08bc73530256fe317a93b99  src/components/ui/calendar.tsx
daaaf70aa6204b5b52cb5f1139c12e054f5dee6d3100d7a01fc50e90af3b3724  src/components/ui/card.tsx
b6cc2145ceae0ad822d8c51f25e4df947338249112ea2552acb08c9af69aeff9  src/components/ui/carousel.tsx
01d05066c8c4e1cdcce6525407eb8344433009a6e65bdb350ecee27fed1be532  src/components/ui/chart.tsx
dbe4c3e16b760ccadcc654e7f69d5ed95621cb88909e83dc7d50015f694f8b8d  src/components/ui/checkbox.tsx
f375e9bb056882208fc140c8f65d8878398c891351d369950bf4cd431e4a98e6  src/components/ui/collapsible.tsx
b445c96c8d4315c793e40020cd9f4bf2c95b72579f5afc8eedc99dd39d411b73  src/components/ui/command.tsx
44641f2907e8b225c250bf2f5df28461400b3a1ce30bcdee113a8e3b662f2c92  src/components/ui/context-menu.tsx
ce0c7ddc05212551d62d3b2e4fff5057973d61b2714b687b67403b6e1e093a9d  src/components/ui/dialog.tsx
173e0d771230a244c5899ec6ac8e162e38ac551e00cd43ea50af2dfdf96538e9  src/components/ui/drawer.tsx
9097ef6b81e931b9efd579452ee4ae7ce62f89eaf90a8f1c47c138bd271a2c78  src/components/ui/dropdown-menu.tsx
109f343145aad66795974ecd8f53646c09d02760f66e8bab81e539d12bd41d57  src/components/ui/form.tsx
643dc4bb95e37a4c8244c9b00f6042ad52ad8deeb44eb212c7e6aadce0662350  src/components/ui/hover-card.tsx
832723e92321ae391222df9c83d60c405f15ec54ad61b8c954b14b4b74243d5a  src/components/ui/input-otp.tsx
f6c49701d5cd9c75d7ade15abb42cc79caea7bf977aa09db617d1d54b420bbf3  src/components/ui/input.tsx
9365711e408fc8add0e7a7fe4ddf513ee346b98a54aa1de131f34a9afedc753d  src/components/ui/label.tsx
1e9b2239e995d7a1fe6dfea7cf4ef571658eb99c8b744f540853350d1cbb1b7f  src/components/ui/menubar.tsx
4e3cb2bf59e67f930f395c94cabfc63c03c4d6b0d86dc5735fa666852f8022cd  src/components/ui/navigation-menu.tsx
8fa329509f89ebfce9cb4fdb5fd57e7bc595724831485d9c24dfa6a755e17a66  src/components/ui/pagination.tsx
733d575d058f89aabc1d8fc7b748c2240f36c9616831632feb75cc25a3d5e6f5  src/components/ui/popover.tsx
aa219168fea49b768544e7da6d6b6776d97df6f499fefd69e9cca69e80e38d61  src/components/ui/progress.tsx
e7bcb8238a536581930a50e37912b11003a4e5f9b2e0a5e17aeffc024edd1394  src/components/ui/radio-group.tsx
649c0537bd8f0784f11a5e7666284ad42a0665a0525b93e69f0287c7bf1f000d  src/components/ui/resizable.tsx
3d5021162483838dab258477d4752e6194428424fc74d75a30efa30d83200b59  src/components/ui/scroll-area.tsx
ff1d385331143484d6d96eb992ed6da2d03a2f817e6bd33df42260628c1f0db5  src/components/ui/select.tsx
8ec59e1c43ca286a97e5ced3a3473352dbdaf4f0b1cade910c95dfdf251ae209  src/components/ui/separator.tsx
94f72def8ba13d29a2d48b32aab2f9c87c85f8ea94355cb0633af87f62686d0e  src/components/ui/sheet.tsx
4d898b00c646352cf4ac4241a288d36d72833fdda1be588578c2109e140a4d43  src/components/ui/sidebar.tsx
230ba01b88e6d456cdba345dd301e39c98d4c69253df967364725190d6812d59  src/components/ui/skeleton.tsx
527bb9cfea006f3b70eecbdd40c1ac2ff1b7e687014b4112863bccabde3be735  src/components/ui/slider.tsx
d7aefce39b10bb41c0a69e5884d9d5c1c3bf5834a6f4859db38250f4cda8f9be  src/components/ui/sonner.tsx
82d20b0bbe0880e62ab6471e3ba5f1f5a5f8337e1a5420420380314a653cfea7  src/components/ui/switch.tsx
5cee937c372bce9af767f5d87e57c3220694d0c29b682bb6f1c834c4fff888ec  src/components/ui/table.tsx
caae84e76a8fe1ca8562b81bfdf68e3319fc24f38d1c7dc284226a4c7f01a2ee  src/components/ui/tabs.tsx
5bfb4b1e8d572a910d73eb980496c594ddbbdc9fe3964da02f896dafbfc6a018  src/components/ui/textarea.tsx
93575a7f1b57e6b8a4b70205555905fdc7504101bcf6f81bc00c4f28654f3524  src/components/ui/toast.tsx
6cce09ccc4cecbd88e2b249c7d60ff87d7d7ca6271906c80f281050668aa93c0  src/components/ui/toaster.tsx
80ca2245a6104b972681ff574543fbbd076142361db9370e8b70ab349aa1c537  src/components/ui/toggle-group.tsx
834fecdf28eccf12796fdb428c249947d21f4db4941fe8b7f07fbbcf379f17cf  src/components/ui/toggle.tsx
307d9645f4bc06cdc1a8c63f2634dcb1028769e39bccc7052e1d14dd78206a4c  src/components/ui/tooltip.tsx
3fbe3b856affdf39f3eb2a82c898b96d44560d93d05674ab2fd6105825ca78d1  src/components/ui/use-toast.ts
6285831b4b2c1410a49d90fd137096534c715cc96a3a7f1ab52f428d38c394bd  src/contexts/AuthContext.test.tsx
0f2f725af981c5048fea0f8daaa9b1779514c8e7ff0a46aed42084707478ba86  src/contexts/AuthContext.tsx
eda5ab60f9a8bfbcd53aad0ad7cee0c314c97040e05f577b2b86904391dda150  src/data/sampleData.test.ts
62a46619559e1522e02099ad14a1563484ce5b5cf590f3b462763a4cf44a10d2  src/data/sampleData.ts
f6f7a7643d4607721c57e2b8c4081a8f84aefbb0a240f4b9dd1fc20d8d7a61e6  src/hooks/use-mobile.tsx
6bf9e146f489a0c63de9c7e52c2c4d94d2c4618214b106cf3b871f02ca9b5925  src/hooks/use-toast.ts
8f04c463a492529d3296c326fa2a0935037bdaed4baefcc032a6afdad96539e6  src/hooks/useBrokerSync.test.ts
cfb155e457598508df1bc88ebb0a00d7a1f4acc11e663b565d8d5e66448127ae  src/hooks/useBrokerSync.ts
322b9ad35ed30e90d6cc4aab862fa7d038737a618f288d7a1279e6a1a1d933b7  src/hooks/useFxRate.test.ts
1003912a2562bb3d52228835c3fbf8f1299df54e80c54d408a1367496b1caad9  src/hooks/useFxRate.ts
91e87eca132ed51eb246425de73c7cafc3edeb9bb00235218f279cd0802e658d  src/hooks/useLivePrices.test.ts
1c750adf74cd0f402bece3eea0a6c9fc06bcee348e42689effb82d4249967d2c  src/hooks/useLivePrices.ts
12a9705e0b0069f27963e99d410e6f7e29207107abc2e2dba16b2fba288971f8  src/hooks/useMarketStatus.test.tsx
84d13c77f4979582e8624d73f0ea35481213505856bcfdab8e3e25e29733fdbe  src/hooks/useMarketStatus.ts
5e0848f76330e791ab80c29d04334727ec2c621cf01964e81f0594542486b6da  src/hooks/usePortfolioSync.test.ts
fe88827bd34098651156619bbe5bd1bd5cd5e94606ba0d92212ef4fabe1a3f80  src/hooks/usePortfolioSync.ts
ea83d88d90538cd82faa042dc08c22148e00cd6484f442ede736e79449a99948  src/index.css
d4d7e3c81a2d5897656c74c4f00b13b4f4f6ab586dc115b49e4e37b8059a9516  src/lib/alerts/effectConvergence.test.tsx
9cff37fef07208bc9aa25c1ffb4a88683a2e09b689a0185f686d150b51dc72ce  src/lib/alerts/evaluator.test.ts
3f8d660d290a52d411091af1cdca5cc7a992990332aa32211717cb2042adc3bb  src/lib/alerts/evaluator.ts
8f2f2cdec890ede3838968914bd9428d3753b5c75e9509fead1f694be1c6f500  src/lib/alerts/liveShape.test.ts
a1d860fea1abb7318279e8f437dfb3c505e0b9b4c2bca30651b7286e01a165c5  src/lib/api.test.ts
4875bc89c25e45da208e9df314959fed441849bfefa02afe21c5b3a18b19abbd  src/lib/api.ts
f39656b2480259ff3943d6c09a13c9d73d9079536b37fddebdab9db145b45196  src/lib/auth/firebaseAuthProvider.test.ts
376382618126c2c93aa135d8f637f62de5e59276ea984e53ee1c5d46f722142a  src/lib/auth/firebaseAuthProvider.ts
6f97c18b5a65887bffb9b0c66e44aa651839313eba353a1e44d1cbfa9b29714f  src/lib/auth/index.ts
4bfc9306784427a6d7328ae33470a48d2615af72bab3452253e5dd497c55e1bb  src/lib/auth/providerSelection.test.ts
53e01468f821c3643169a30be18f6bee2d8125b2b242685179d48374dce041ec  src/lib/auth/token.ts
84527e31002d8f417756c996a542673cd936d490c9bf8132fc8d11e9d5996c41  src/lib/auth/types.ts
0d535fec90e1252c0b6e1217fbfd0179543497d2db12c59b6db1e0183f934bb8  src/lib/broker/client.test.ts
f41a2bae0d94b5e899d8807b3f7c517abee3e136d5106f6a1298eb402f52e5ea  src/lib/broker/client.ts
f2305767e5265b4fe2bf8302db9b2b810a144e5718ff5047feab8e835609e778  src/lib/broker/connectionStore.test.ts
0419792bb46fc2db480ec96a2103cd361bc78ef93ccd28d33b4927d11a01da99  src/lib/broker/connectionStore.ts
1873b5975db489ef29425232cda4122ce594fc4db63ccf7e0812639e86a51927  src/lib/broker/types.ts
1f0489178cb040d075502353f3d776ecf37df9161e435de1a9318dbeb34df59d  src/lib/config/firebaseConfig.test.ts
80c6616536c7f85427e371ec0274361f667a360d78987acf192ed91f5de22999  src/lib/config/firebaseConfig.ts
8c5f4ab76443f4911e4587710edfee5fe9e89a85317e0c000f486448aa9931ba  src/lib/csv.test.ts
684e2fa7d523f1e5f7c8d93eb72001b4826d218ce1e40baf59b0dbb9d7c7aa25  src/lib/csv.ts
2a80943db2699bbab745b4cb591b45670a9450817deb8aea1fb8b6a371f59b28  src/lib/dashboard/presentation.test.ts
326e6a622b4b8bfa65ec301ac5684285aa63e979efdabdc88085f72d318ccefa  src/lib/dashboard/presentation.ts
e0cf5000710f172f975275414ce91861ed2675d9da4213c8c7641570c26ea444  src/lib/data/firestorePortfolioStore.test.ts
1bb762b6723c3e7be206b7c300c937bc0960f9ce7d5c21cd3b49e8a5c20e7b3b  src/lib/data/firestorePortfolioStore.ts
5843b39ddf41fae6a54f343d51ef0b908c53d490d298f212b7de1816511b7fbb  src/lib/data/index.ts
a9c93d26c8fa4d8de2109bed0ed2ae2028ab506ad926d6981edb6567d2b4baba  src/lib/data/parseSnapshot.test.ts
3b422f18544bff48dcc66a5a36110fe4f6de30f32bbea15759ae9cdf152f379e  src/lib/data/parseSnapshot.ts
f60d0a9e3daba70b97ee6bb8e1760508e3b3f3746a4cf43ad93dbad2ad0deb1e  src/lib/data/providerSelection.test.ts
a5419f4f343f856b3aed52bee73c0c85c12cc500df792e27da6bea96ef450533  src/lib/data/snapshotTypes.ts
a44ed917ec4ead84a66c7967c2b0f9ccc6b36afd7339860c572829d1f9a43255  src/lib/data/types.ts
2f6f29dd5b6add7cf4c7dabe365db2914cc02e3b958ea2a5b447fd562e6bebd9  src/lib/firebase/app.ts
125c53538440d1cab9bd087cf4ff2490101e75d476bec918cf39e54a6aca3813  src/lib/firebase/auth.ts
cb4f7490ac2ae15304c905913b1f387dbfc15904712affd3cf66a6b4c64e247f  src/lib/firebase/env.ts
001e787c41531c098e1a35e2a4cec9a934a616cd192bec19b88a16e2e6303204  src/lib/firebase/firestore.ts
51cabc8c1a82d2194a4c6be99b20a446dafd7d6c2bb9d62e62ead69b9b2c94c2  src/lib/firestore.rules.test.ts
bd91d39ae5be18c246f1285734e069d62bfba6fc4a89967f1bc43d85f225336e  src/lib/market-data/client.test.ts
d1d20bbbe66b46674e1af6f34dbb650eb921241dcb9058f71a897940a9790100  src/lib/market-data/client.ts
0ee4b8f2c2c0db9acc83b7d4ae5f5f4684ce3d8eec8a1c0fd5fe9852346e0335  src/lib/market-data/clientLive.test.ts
f28a6d17f8547498c22179669fb4874f78c8c17399a64b61adfef4afec6946c7  src/lib/market-data/freshness.test.ts
e04beb7f11fa6eb38750c6695fdae5d3b86d3cf51fb1232350ef9ee75cc01099  src/lib/market-data/freshness.ts
53905eb79b68b812c638fe3dffce5fcf9c85c1bc49b48b086ca2567e59385100  src/lib/market-data/fx.test.ts
32ef564e592852a798d449ac56e2b38151d3a866d7de0b59e67b334cd6dd30ad  src/lib/market-data/fx.ts
a69fe9e0b84cf6a9ebe758e5266df8c303afe468023dce5e58541c68b07fd274  src/lib/market-data/instruments.test.ts
046fa777c4caa34950b982ad8f7ab2904412b3a9b58ac9628f21cdb22f15de79  src/lib/market-data/instruments.ts
d3c48ba4056902d8cb8ac72e5732ebf23737b7895d691c9ddd2e13c5b5a06d34  src/lib/market-data/search.ts
dd82f8da3337c56e653c52dc3e1ad5e35c2669539526e15e4a1e418ca4e85cec  src/lib/market-data/symbols.test.ts
46d07917ba55f69ca37157e525fa45156bf00d82233e3e6299f8af1d3ac1d07a  src/lib/market-data/symbols.ts
eb49a70f4997128e827af7a2b53014e445a30c9f261a57dbfbbf8106c3fc539f  src/lib/market-data/twelvedata.test.ts
3c2b47d0f123542724a97c1580a9e5761a11d721afc6ac55a3507fcfb3cf55ee  src/lib/market-data/twelvedata.ts
ca8d3a5ffea453440ac2ab9d8b5d92cc8173126c4143793f3a83bffd2ad89c07  src/lib/market-data/types.ts
9ed0e9fd4c2c380b70d56d620784e82440a8739c7cdff35f5049d6c4d02e3753  src/lib/market-data/upstox.ts
fb442bec8fdfe1e825253c0757962c93ee75c884a15a1dca843c4487b224398e  src/lib/market-data/yahoo.test.ts
6823b9925371c5ac7245544cf157739e44af13424a8a11df66782b5bf54c4ab8  src/lib/market-data/yahoo.ts
496557e2943f9aa5f449aa23fd8b170218d1e641a5c9134c3676c966cfdb3288  src/lib/market/marketStatus.test.ts
b48b70d8e7e83fbd6b1c6504b5ca854d0cb1ae8a71ab314431d7fd4f976d2743  src/lib/market/marketStatus.ts
049fc3272595da17e4432edd4ac198a574b4dbcba4f5523bf30d33984f3d8aac  src/lib/market/nseHolidays.ts
b723a81b15315b2838d87c161c1d2223c1a48b0ac2fd461cbfbefa0df5316afe  src/lib/market/sessions.test.ts
e512dc23f86af384b75df2945f122857bd0c33b612c0015ee509d7d5753cb342  src/lib/market/sessions.ts
9b06cf34cbb734688642bdacb5b9c223975c58a60c7da511f269dfad1419d469  src/lib/migration/authImport.emulator.test.ts
5b02ec40458f3556d5b1114f20afbe9211b73551e1a8a0686a3fb6e1b082cc36  src/lib/migration/backupRows.test.ts
bead2338b71dd345bd9d2f5cd6fb80e1213240d99ab7e45622b6d4ee2c3d0539  src/lib/migration/backupRows.ts
39267cf44014a82bf2f75825ec4b164307f2473b8cab0f9f57b5a083ef4449e3  src/lib/migration/checkpoint.test.ts
dfa6903f913df67e72db83a781107027aba2c138ec42f8eb00e5d2f7c04ac133  src/lib/migration/checkpoint.ts
d1237f7f1410e204749e5e7e9cfc5fc2b5094c3bf6b3276833c828f26d89a344  src/lib/migration/firestoreImport.emulator.test.ts
ac2e36d8264b3aa73628f9ca2357a0a9a00b73f9c03437111c4d38240d241d32  src/lib/migration/firestoreImport.ts
2dcf3b4d6d609f573949322522f47bf77af45a8ae2a1a4fc2907705c0080597c  src/lib/migration/fixture.ts
de3c0105a6dce9ccf277f56147338d1dd367d597993c7f6c36256a717748f283  src/lib/migration/identityMapping.test.ts
aa11d769ced19b982b85d1c3b76b5503fd24d1fd24cc5548d22b844530fd3197  src/lib/migration/identityMapping.ts
3216a04a40654ec366a8f36563940b043b2a8d8c7a53d99466e23e4a4af52244  src/lib/migration/importPlan.test.ts
95b8410dfca9162f930b996213baafd6a93b3b25cd3aa5f12a787afeb5312ff3  src/lib/migration/importPlan.ts
325e6d03d0cf986692178236100573a46d8e9afaa36a91ed40fc187d8776b9ff  src/lib/migration/parseSupabaseDump.test.ts
6b0d5ed9c3e7c0cb0c5033ff0ae2f980c72c6ea5e67c7e8c8e12463225c7080d  src/lib/migration/parseSupabaseDump.ts
3deaf24ad0c1929b28733e9974ee1fc722235ac375d7f26b6d4063f18ab2cd37  src/lib/migration/reconcile.test.ts
7033060ef3bcffc84a82f03251066c857af31cf700e4c8dc3fae72569e35bc35  src/lib/migration/reconcile.ts
172b3c901ec8b7838efb2bd6ff911bb0cd7e3116fbb6c60dec566a3e03b428e7  src/lib/migration/report.test.ts
e535f9d56c54efd32d58b710edac62da2acd345d22553e0a225a8d503f1bdab0  src/lib/migration/report.ts
4183f8cba2ced65b99395924c091f3cf996d54015e170508c9336de9505f142c  src/lib/portfolio/calculations.test.ts
ccb591a024f970eb0933fa82e9b09881c64a3b3a307ff572d71b2811b919ab19  src/lib/portfolio/calculations.ts
e941de04ad17ef25f7e4dbbf2f3ec8844b67d7bf95cc887903cea8f3cb77ad73  src/lib/portfolio/csvImport.test.ts
3171c7e86e67a6907134a6f39d76d41c00b4e2534b83d3aace36c4af5d1dc988  src/lib/portfolio/csvImport.ts
2fbb178daeb564036b032d3a2bf202dfe0a15785890f7a177b6b3bb1067d2aa6  src/lib/portfolio/display.test.ts
50ae0f0a19b99b3162382992dc07e60aabd7fc2e0cb651d044b879b1943b766b  src/lib/portfolio/display.ts
fcad50070327b2dccb558a552856e4a5de502b504949c79bc6f2978695881e0a  src/lib/portfolio/fifo.test.ts
1be655a07f1966189b3b4544a84187151357f3c8796e617eaaa23cebe86f9531  src/lib/portfolio/fifo.ts
5201f70b5dc4f587aa3d2308c447fc5e8c43320d1a60ad413ef8738f791dadcc  src/lib/portfolio/manual.test.ts
214443052c8ef61c1b30066e7df9d19858abd7e557be12a13b0ccc244b6da0dc  src/lib/portfolio/manual.ts
243c79c8689eab03dcaca33c7bfd71b82e71d6b03b58dc4b17759b017e81391e  src/lib/portfolio/parity.test.ts
004ce846e5ce82596ad0bd186e1e403ad0a6569356ac076823866ddc9ae6cd95  src/lib/portfolio/priceAlerts.test.ts
f3a07a6209e59188f457d351d144104acc938b9eb92dc8b70ac1c6319184a06b  src/lib/portfolio/priceAlerts.ts
e102a75af6c3882c963302d5f8e911aded3d83c5522280f3397cc74492b1d2fd  src/lib/portfolio/snapshotUpdates.test.ts
69fe2784bc35dcc6c33067555733cedc1cecdefb87f0bac96f04b964047caabc  src/lib/portfolio/snapshotUpdates.ts
78b4ee3885d353bb3513d68bb08bfb8d54625ea5e10bb285def669602656ca3a  src/lib/portfolio/syncPlan.test.ts
c82a687927e5bc0fedce388517c439b277f6d062a09fc7bb6561e287ba1198e4  src/lib/portfolio/syncPlan.ts
920991f9a12a83a183d6d6af0020c1e20fb24f55d87236073b26b8e2d488a7a7  src/lib/portfolio/valuation.test.ts
546ae577388f129d4a8e47b4b3de997833348815f06b8972b23f388c33bc1702  src/lib/portfolio/valuation.ts
c4706b61173d224fee5c2fe41fd39c3b0f3bb2c3a5186773872472b242c4d288  src/lib/portfolio/watchlist.test.ts
d4fcc8fcad2839c46595569f7cc43ea5e6df7913cc92e38cdda47c72e4e1ec36  src/lib/portfolio/watchlist.ts
4391c12f389c23b8736fcbf349a7e4873bd6ff1b71ded568f211e772564dcb3e  src/lib/telemetry.ts
5bb9fd25d3f484ed606e2050d660d78c0e5fe4ced9e74970d51f6f26ceb30383  src/lib/trading.ts
c0adf27efbfa148d5abcf99e860f8e3e6c8fc77a1f99e023c08ef4f12e6ece29  src/lib/utils.ts
bb2bd1afa62aeefd7d75b0279ed6da31f63ea7a982a618f247534803bdaf603c  src/main.tsx
870d4ee12bdf076bf9d7053d707d57a474269b0238147d095d767e321d6524a1  src/pages/Index.test.tsx
99049ba5a4c6a444295df64cb2a09f84d049564974f3f6793a3d9f541bfdaee4  src/pages/Index.tsx
c1da8c1a18de60623005fa0623e5f19cc5376a17b44eb285ce50f6240847e70c  src/pages/Landing.test.tsx
c67b77117f4c59b54712ed161bb80de682dd2ac054441c981ee6b6e5bedb7c6b  src/pages/Landing.tsx
5893bf0b4fc00fb53ede6a24e3172b3bb406e5bec4230403daa589544ededd52  src/pages/Login.tsx
410dacc47bec2340f5a9977a153d07da40158320783446cc0a7f3b25960b7ea6  src/pages/NotFound.tsx
5d0fe25fa7294d142a2371cc1dd13426a658e29e816dd500ac21516351244ab6  src/styles/dashboard.css
cf21555b93178605d06d533408a8c92f6f050b45a2c5920ebf856f8c58c3674c  src/styles/landing.css
59e65dfa496976f02d41b5b54cd30cc8bb0a5edd46879a1a419a87051821d0a2  src/test/example.test.ts
6bd87bd9e11494a66f52ca3ceb59f150ee3811a08c11b4d5d8023509a0c3cc32  src/test/setup.ts
424faf9241dd699dda995b367ed36665732da1e6ec1f33b2fd40394488ecac92  src/vite-env.d.ts
ad0812d6254097d4c551fbeda21e6d35b4ef2c78abcd8f0a9ddcdbc74f951530  tailwind.config.ts
51df310233b0775f468284c4b0bcaf9fb48355ffc31fd261343bf7830066f773  tsconfig.app.json
e1206dbf9927505806bc412730c1627f0688a10cb39b0dd642a0be6213b193f6  tsconfig.json
3b0b246f8130c23f2e4f3f250ebdaa55b5245b9d2a0d0dadbc2ab839ff4198d8  tsconfig.node.json
d13841da371c49595adc7af7227096173ba6bdae2861401334ea76e0c60834ad  vite.config.ts
6745f372785f6e5385568eca0bf016c50d8a8734560acf62d8e273266d8dade1  vitest.config.ts
5797ec9f994c5e61fec83786cb4be2ecbb2a182fdcb56cce76810792ece27272  local/theme-check.mjs
```
