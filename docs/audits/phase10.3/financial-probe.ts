import { reconciliationFixture } from "@/test/reconciliationFixture";
import { reconcileLots, positionView, exclusionReasons, findDuplicateImports } from "@/lib/portfolio/positions";
import { portfolioTotals } from "@/lib/portfolio/valuation";
import { rowRef } from "@/lib/portfolio/rowRef";
import { buildHistory, buildHistoryCsv } from "@/components/history/positionHistory";
import { realisedByPeriod, unrealisedByHolding } from "@/lib/portfolio/pnlCharts";
import { strict as assert } from "node:assert";
import { writeFileSync } from "node:fs";
const dir = "docs/audits/phase10.3/";
function inspect(rows) {
  const before = JSON.stringify(rows);
  const r = reconcileLots(rows);
  const excluded = new Map(r.issues.map(i=>[rowRef(rows,i.index), exclusionReasons[i.kind]]));
  const active = r.activeIndexes.map(i=>positionView(rows[i],r.effectiveQuantities.get(i)));
  const closed = r.closedIndexes.map(i=>rows[i]);
  const totals = portfolioTotals(active.map(stock=>({stock,cmp:stock.cmp})), null);
  const history = buildHistory(rows,null,excluded,r.effectiveQuantities);
  const openPnl = unrealisedByHolding(active,null);
  const realised = realisedByPeriod(closed,null);
  assert.equal(JSON.stringify(rows),before);
  return {active:active.map(s=>[s.ticker,s.quantity]),closed:closed.map(s=>[s.ticker,s.quantity]),issues:r.issues,totals,openPnl,realised,history};
}
const rows = reconciliationFixture();
const mixed = inspect(rows);
assert.deepEqual(mixed.active,[["JPL",6],["STALE",10],["COST",10]]);
assert.equal(mixed.totals.investedInr,1600);
assert.equal(mixed.totals.valueInr,1920);
assert.equal(mixed.totals.pricePnlInr,320);
assert.equal(mixed.openPnl.total,320);
assert.equal(mixed.realised.total,900);
const byTicker=t=>mixed.history.find(h=>h.ticker===t);
for(const name of ["REVIEW","OVER"]) {
  assert.equal(byTicker(name).status,"review");
  assert.equal(byTicker(name).marketValueInr,null);
}
assert.equal(byTicker("JPL").marketValueInr,720);
assert.equal(byTicker("COST").unrealisedInr,200);
assert.equal(byTicker("STALE").unrealisedInr,null);
const hero={...rows[0],ticker:"HEROMOTORS",tradeId:undefined,lotId:undefined};
const original=[hero,{...hero,ticker:" heromotors.NS "},{...hero,ticker:"JPL"},{...hero,ticker:"JPL",status:"Sold Profit",exitPrice:130,exitDate:"2026-02-05"}];
const baseline=inspect(original);
assert.deepEqual(baseline.active,[["HEROMOTORS",10]]);
assert.equal(baseline.totals.valueInr,1200);
assert.deepEqual(baseline.closed,[["JPL",10]]);
assert.equal(findDuplicateImports(rows, rows).accepted.length,0);
writeFileSync(dir+"history-fixture.csv",buildHistoryCsv(mixed.history));
writeFileSync(dir+"financial-verification.json",JSON.stringify({synthetic:true,replayAccepted:0,baseline,mixed},null,2));
