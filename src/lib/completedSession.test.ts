import { expect, it } from "vitest";
import { completedSession, settledChange } from "./completedSession";
import type { CandlesEnvelope } from "./market-data/types";

it("uses exchange holidays, weekends, special sessions and early closes", () => {
  expect(completedSession("NSE", new Date("2026-12-25T12:00Z"))).toMatchObject({date:"2026-12-24", previous:"2026-12-23", open:false});
  expect(completedSession("NSE", new Date("2026-06-15T05:30Z"))).toMatchObject({date:"2026-06-12", open:true});
  expect(completedSession("NSE", new Date("2025-10-21T09:20Z"))?.date).toBe("2025-10-21");
  expect(completedSession("US", new Date("2026-11-27T18:15Z"))?.date).toBe("2026-11-27");
  expect(completedSession("NSE", new Date("2026-11-09T03:00Z"))).toBeNull();
  expect(completedSession("NSE", new Date("2040-01-01"))).toBeNull();
});

it("requires both exact dated closes and rejects pre-close cache, gaps, duplicates and stale data", () => {
  const session = completedSession("NSE", new Date("2026-06-15T05:30Z"))!;
  const candles = [11,12].map((day,i) => ({time: Date.UTC(2026,5,day,4)/1000, close:100+i}));
  const data = {symbol:"TEST",resolution:"1d",dataMode:"eod",stale:false,cacheAgeMs:0,
    fetchedAt:"2026-06-12T11:00Z",candles} as CandlesEnvelope;
  expect(settledChange(data,session,"TEST")).toBe(1);
  for (const patch of [{stale:true},{cacheAgeMs:7200000},{candles:candles.slice(1)},
    {candles:[...candles,...candles]}, {symbol:"OTHER"}])
    expect(settledChange({...data,...patch} as CandlesEnvelope,session,"TEST")).toBeNull();
});
