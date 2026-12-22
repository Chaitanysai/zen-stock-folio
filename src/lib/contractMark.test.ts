import { it, expect } from "vitest";
import { contractMark } from "./contractMark";

const now = Date.parse("2026-12-22T06:00:00Z");
const tick = {key:"fixture",kind:"contract",source:"upstox",currency:"INR",price:120,exchangeMs:now,realtime:true,cached:false} as const;
for (const instrumentType of ["FUT","CE","PE"] as const) {
  const t = {id:"one",symbol:"ABC",instrumentType,strike:instrumentType==="FUT"?undefined:1000,expiry:"31-12-2026",entryDate:"2026-12-21",lotSize:25,lots:2,entryPrice:100,status:"Open",side:"long"} as const;
  const i = {...t,key:"fixture",segment:"NSE_FO",currency:"INR",expiryISO:"2026-12-31"};
  it(instrumentType+" uses only the matching contract",()=>{
    expect(contractMark(t,[i],tick,now)).toMatchObject({gross:1000,currency:"INR"});
    expect(contractMark({...t,side:"short"},[i],tick,now).gross).toBe(-1000);
    expect(contractMark({...t,side:undefined},[i],tick,now).gross).toBeUndefined();
    for (const other of [{expiryISO:"2027-01-01"},{strike:123},{segment:"NSE_EQ"}])
      expect(contractMark(t,[{...i,...other}],tick,now).state).toBe("unsupported");
    for (const change of [{kind:"spot"},{kind:"historical"},{key:"wrong"},{price:0},{price:Infinity},{exchangeMs:undefined},{exchangeMs:now-3600000},{currency:"USD"},{exchangeMs:now+1}] as const)
      expect(contractMark(t,[i],{...tick,...change},now).gross).toBeUndefined();
    expect(contractMark(t,[i],null,now).state).toBe("provider unavailable");
    expect(contractMark(t,[i],undefined,now).state).toBe("missing");
    expect(contractMark(t,[i],tick,now+40*86400000).state).toBe("expired");
  });
}
