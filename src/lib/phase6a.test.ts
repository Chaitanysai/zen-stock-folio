import { expect, it } from "vitest";
import { calcFnOPnL, getWatchlistStatus, type FnOTrade, type WatchlistStock } from "@/data/sampleData";
import { portfolioTotals } from "./portfolio/valuation";

const trade: FnOTrade = { id:"x",side:"long",settlementKind:"trade", symbol:"ABC", entryDate:"2026-01-01", expiry:"2026-02-01", instrumentType:"PE", entryPrice:18, exitPrice:12, lots:2, lotSize:25, status:"Closed Loss" };
it("reconciles the recorded premium loss", () => expect(calcFnOPnL(trade)).toBe(-300));
it("does not substitute an LTP for an absent exit", () => expect(Number.isFinite(calcFnOPnL({...trade,exitPrice:undefined,ltp:10}))).toBe(false));
it("does not issue stops on stored zero", () => expect(getWatchlistStatus({cmp:0,stopLoss:80} as WatchlistStock).level).toBe("neutral"));
const rows = [ {stock:{currency:"INR",quantity:100,entryPrice:900},cmp:1000}, {stock:{currency:"USD",market:"US",quantity:10,entryPrice:110},cmp:100} ] as Parameters<typeof portfolioTotals>[0];
it("reports INR and converted USD separately when FX is unusable", () => {
  expect(portfolioTotals(rows,85)).toMatchObject({valueInr:185000,pricePnlInr:1500});
  for(const rate of [null,0,-1,Infinity,NaN]) expect(portfolioTotals(rows,rate)).toMatchObject({valueInr:100000,incomplete:true});
});

import { serializeFnO, grossPnL } from "@/data/sampleData";
it("omits undefined and transient marks without discarding explicit values", () => {
  const [row] = serializeFnO([{...trade,exitPrice:0,notes:"",strike:undefined,ltp:123,exitDate:null} as unknown as FnOTrade]);
  expect(row).toMatchObject({exitPrice:0,notes:"",exitDate:null});
  expect(row).not.toHaveProperty("strike");
  expect(row).not.toHaveProperty("ltp");
});
for(const kind of ["FUT","CE","PE"] as const) {
  for(const [mark,long,short] of [[120,1000,-1000],[80,-1000,1000],[100,0,0]]) {
    it(kind+" gross at "+mark, () => {
      expect(grossPnL(100,mark,2,25,"long")).toBe(long);
      expect(grossPnL(100,mark,2,25,"short")).toBe(short);
      expect(calcFnOPnL({...trade,instrumentType:kind,entryPrice:100,exitPrice:mark,status:long>0?"Closed Profit":"Closed Loss"})).toBe(long);
    });
  }
}
it("requires a confirmed outcome and positive quantities", () => {
  expect(calcFnOPnL({...trade,exitPrice:0})).toBe(-900);
  for(const patch of [{status:"Open",ltp:12},{status:"Expired"},{lots:0},{lotSize:-1},{settlementKind:undefined}])
    expect(calcFnOPnL({...trade,...patch} as FnOTrade)).toBeNaN();
});

import { currentQuote, eligibleFx, inPeriod } from "./financialIntegrity";
import type { QuoteEnvelope } from "./market-data/types";
const now = Date.parse("2026-06-15T05:30:00Z");
const quote = {quote:{price:85}, dataMode:"realtime", exchangeTimestamp:new Date(now).toISOString(), stale:false,cached:false} as QuoteEnvelope;
it("requires exchange time, valid price, market session and freshness",()=>{
  expect(currentQuote(quote,"NSE",now)).toBe(true);
  for(const price of [null,undefined,0,-1,Infinity,NaN]) expect(currentQuote({...quote,quote:{price}} as QuoteEnvelope,"NSE",now)).toBe(false);
  for(const exchangeTimestamp of [null,"invalid",new Date(now+1).toISOString(),new Date(now-31000).toISOString()])
    expect(currentQuote({...quote,exchangeTimestamp},"NSE",now)).toBe(false);
  for(const patch of [{cached:true},{stale:true},{dataMode:"eod"},{dataMode:"unknown"},{quote:null}])
    expect(currentQuote({...quote,...patch} as QuoteEnvelope,"NSE",now)).toBe(false);
  const night = "2026-06-15T19:00:00Z";
  expect(currentQuote({...quote,exchangeTimestamp:night},"NSE",Date.parse(night))).toBe(false);
});
it("rejects stale, untimed or invalid FX",()=>{
  expect(eligibleFx(85,false,quote.exchangeTimestamp,now)).toBe(85);
  expect(eligibleFx(85,true,quote.exchangeTimestamp,now)).toBeNull();
  expect(eligibleFx(85,false,null,now)).toBeNull();
});
it("only considers validated live watchlist prices",()=>{
  const row={entryZoneLow:90.25,entryZoneHigh:100.5,stopLoss:80,target1:120,cmp:60} as WatchlistStock;
  expect(getWatchlistStatus(row).level).toBe("neutral");
  for(const price of [90.25,100.5]) expect(getWatchlistStatus(row,price).level).toBe("entry");
  for(const price of [80,90.24,100.51,NaN,0]) expect(getWatchlistStatus(row,price).level).toBe("neutral");
  expect(getWatchlistStatus(row,79).level).toBe("sl");
  expect(getWatchlistStatus({...row,entryZoneLow:110},99).level).toBe("neutral");
});
it("counts today and the preceding N-1 calendar days",()=>{
  const today=new Date(2024,2,6,23,59);
  for(const date of ["2024-02-29","29-Feb-2024","29/02/2024","2024-03-06"]) expect(inPeriod(date,7,today)).toBe(true);
  for(const date of ["2024-02-28","2024-03-07","29-Feb-2023","31-Feb-2024",""]) expect(inPeriod(date,7,today)).toBe(false);
  expect(inPeriod("2023-12-03",30,new Date(2024,0,1))).toBe(true);
  expect(inPeriod("2023-12-02",30,new Date(2024,0,1))).toBe(false);
});

import { riskWeight } from "./financialIntegrity";
it("uses active reporting costs, no fabricated size for unmatched tickers",()=>{
  const book=[{ticker:"A",entryPrice:10,quantity:5,status:"Active"},{ticker:"A",market:"US",entryPrice:15,quantity:10,status:"Active"},{ticker:"C",entryPrice:30,quantity:1,status:"Closed Loss"}] as Parameters<typeof riskWeight>[0];
  expect(riskWeight(book,"A")).toBe(25);
  expect(riskWeight(book,"C")).toBeNull();
  expect(riskWeight(book,"B")).toBeNull();
});

import { getTradeAnalytics } from "@/data/sampleData";
import { realisedPnlInr, valueInr, pricePnlInr } from "./portfolio/valuation";
it("excludes missing exits and keeps flat trades out of average losses",()=>{
  const row={entryPrice:100,cmp:140,quantity:2,status:"Sold Loss",entryDate:"2026-01-01",exitDate:"2026-02-01"};
  const closed=[row,{...row,exitPrice:100},{...row,exitPrice:90}] as Parameters<typeof getTradeAnalytics>[0];
  expect(realisedPnlInr(closed[0],null)).toBeNull();
  expect(getTradeAnalytics(closed)).toMatchObject({closedTrades:2,avgLoss:20,winRate:0});
});
it("separates current FX from invalid, untimed and stale observations",()=>{
  for(const rate of [null,0,-85,Infinity,NaN]) expect(eligibleFx(rate,false,quote.exchangeTimestamp,now)).toBeNull();
  for(const date of ["invalid",new Date(now+1000).toISOString(),new Date(now-31*3600000).toISOString()])
    expect(eligibleFx(85,false,date,now)).toBeNull();
});
it("checks trigger eligibility and outcomes independently of option type",()=>{
  for(const instrumentType of ["CE","PE","FUT"] as const) {
    expect(calcFnOPnL({...trade,instrumentType})).toBe(-300);
    expect(calcFnOPnL({...trade,instrumentType,status:"Closed Profit",side:undefined})).toBeNaN();
    expect(calcFnOPnL({...trade,instrumentType,status:"Open",exitPrice:undefined,ltp:12})).toBeNaN();
  }
});

it("never turns a missing holdings mark into zero weight or a total loss",()=>{
  for(const price of [0,-1,NaN,Infinity]){
    expect(valueInr(rows[0].stock,price,null)).toBeNull();
    expect(pricePnlInr(rows[0].stock,price,null)).toBeNull();
  }
});
