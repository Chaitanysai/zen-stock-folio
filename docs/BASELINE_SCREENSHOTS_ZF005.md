# Supplemental Chromium evidence | 19 December 2026

All 22 files in baseline-screenshots-zf005. UTC capture times. Last width is measured document scrollWidth in CSS pixels. Internal scrollers can still clip content. Every image includes the emulator environment. No edits.

File | Viewport | Theme | Route | Fixture | State | UTC | Width | Observation
---|---|---|---|---|---|---|---|---
sample-dashboard-1440.png | 1440x960 | light | / | sample | dashboard | 2026-12-19T15:30:33.725Z | 1440 | 002 duplicate controls, 012 absent ring
sample-focus-1440.png | 1440x960 | light | / | sample | focus | 2026-12-19T15:30:34.723Z | 1440 | Keyboard focus on Portfolio
sample-account-1440.png | 1440x960 | light | / | sample | account | 2026-12-19T15:30:36.237Z | 1440 | 010 limited actions, 017 blur
sample-Charts-1440.png | 1440x960 | light | / | sample | Charts | 2026-12-19T15:30:38.011Z | 1440 | 018 tiny ticks, 019 sold weight, candles disabled
sample-Trades-1440.png | 1440x960 | light | / | sample | Trades | 2026-12-19T15:30:39.543Z | 1440 | 008 badge 3 with empty table
sample-Watchlist-1440.png | 1440x960 | light | / | sample | Watchlist | 2026-12-19T15:30:41.225Z | 1440 | 015 zero CMP and RSI, stop warning
sample-portfolio-1440.png | 1440x960 | light | / | sample | portfolio | 2026-12-19T15:30:43.023Z | 1440 | Wide table, later actions outside view
sample-dashboard-1024.png | 1024x900 | light | / | sample | dashboard | 2026-12-19T15:30:44.628Z | 1024 | 004 labels hidden
sample-dashboard-390.png | 390x844 | light | / | sample | dashboard | 2026-12-19T15:30:46.522Z | 390 | 006 chart below fold
sample-drawer-390.png | 390x844 | light | / | sample | drawer | 2026-12-19T15:30:47.369Z | 390 | Bottom edge under emulator strip
sample-ai-scroll-390.png | 390x844 | light | / | sample | ai-scroll | 2026-12-19T15:30:48.983Z | 390 | 016 SARDAEN example, analysis disabled
sample-portfolio-390.png | 390x844 | light | / | sample | portfolio | 2026-12-19T15:30:50.819Z | 390 | 005 offscreen values
sample-date-390.png | 390x844 | light | / | sample | date | 2026-12-19T15:30:51.951Z | 390 | 013 label wrap, date focus visible
sample-validation-390.png | 390x844 | light | / | sample | validation | 2026-12-19T15:30:52.835Z | 390 | Missing fields toast, form still visible
dense-dashboard-1440.png | 1440x960 | light | / | dense | dashboard | 2026-12-19T15:32:51.937Z | 1440 | Partial coverage text on blue hero
dense-allocation-1440.png | 1440x960 | light | / | dense | allocation | 2026-12-19T15:32:53.631Z | 1440 | Four sectors visible, USD excluded
dense-portfolio-1440.png | 1440x960 | light | / | dense | portfolio | 2026-12-19T15:32:55.837Z | 1440 | Long names truncated, unpriced row
dense-fno-1440.png | 1440x960 | light | / | dense | fno | 2026-12-19T15:32:58.514Z | 1440 | Missing LTP replaced with entry
dense-charts-1440.png | 1440x960 | light | / | dense | charts | 2026-12-19T15:33:00.868Z | 1440 | 022 raw mixed series, candle error
empty-dashboard-1440.png | 1440x960 | light | / | empty | dashboard | 2026-12-19T15:33:11.218Z | 1440 | No exposure message
empty-portfolio-1440.png | 1440x960 | light | / | empty | portfolio | 2026-12-19T15:33:13.217Z | 1440 | No positions yet
dense-holdings-1440.png | 1440x960 | light | / | dense | holdings | 2026-12-19T15:37:35.223Z | 1440 | 007 USD labelled INR, absent mark dashed

## Fixture and capture notes

Local-only scratch copies of local/services.mjs, seed.mjs and browser.mjs preserved loopback controls, owner checks, ephemeral password and disabled upstreams. Used a fresh Chromium context, theme=light before load, asserted html.light, waited for navigation and wrote viewport PNGs to the separate folder. Clock and generated account IDs vary. Sample and empty use local/fixtures.mjs. Sample includes two active INR positions without sector, one sold and ZFDELTA with zero fields. Tab after Dashboard focused Portfolio. Mobile AI used a 450px wheel gesture. Date field received focus before blank submit. No trade submitted successfully.

Dense uses sample with stocks replaced by 14 active copies of ZFALPHA indexed i=0..13. Symbols ZFSYNA through ZFSYNN. Names "Synthetic Long Company Name Industries International Limited " plus i. Cycle Banks, IT, Energy, Retail. Quantity 1000+i, entry 12345+i, CMP 12500-i except i=1 uses zero. US/USD at indices 0,5,10, otherwise NSE/INR. One open ZFSYN FUT entered 2026-12-01 at 100, expiry 28-Jan-2027, two lots of ten, no LTP. Sample watchlist, alerts and executions retained for visual stress only. Do not use this fixture to reconcile a ledger.

Sample browser timed out locating Account menu after mobile validation. Its 14 prior captures survived. Separate fresh launches for dense and empty succeeded. Additional dense holdings scroll confirmed USD speech mismatch. No timestamped stale replay available in the restricted bridge. Missing quotes and disabled requests do not prove stale handling. AI screenshot covers the disabled state only. Native OS date picker and live keyboards were not exercised.
