# Synthetic development fixtures

local/fixtures.mjs defines empty and sample snapshots using the existing stocks, trades, executions, fnoTrades, watchlist and alerts fields. local/seed.mjs creates two local email accounts in demo-zenfolio-v2, consumes verification codes from the Auth emulator, signs in and uses each owner's ID token to create its own document. A second-account cross-read must fail with 403. Seeding uses create-only writes.

| Record | Input | Expected outcome |
|---|---|---|
| ZFALPHA | 10 at 100, fixture mark 120 | +200 |
| ZFBETA | 5 at 200, fixture mark 180 | −100 |
| ZFGAMMA | 2 at 80, sold at 100 | +40 realized, matched synthetic execution pair |
| ZFDELTA | Watchlist, zero mark sentinel | No live quote |
| ZFALPHA alert | Above 150 | Pending |
| Empty account | No positions | Empty state and zero-cost calculation |
| ZFNEW | Manual entry 120 × 3, edit quantity to 4 | Saved only in the test account |

The sample marks are fictional. No prices were obtained from providers. The existing portfolioTotals and deriveClosedLots functions compute the test results. No dashboard values were injected. The fixture and launcher live outside the frontend import graph and Vite denies direct access to local/ and .zf/.
