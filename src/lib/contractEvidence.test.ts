import { expect,it } from "vitest";
import { openGross } from "./contractEvidence";

it("never upgrades spot, cached, expired or misidentified marks from the response",()=>{
  const now=Date.parse("2026-12-22T06:00:00Z");
  const trade={id:"demo",symbol:"ABC",instrumentType:"PE",side:"short",entryPrice:100,lots:2,lotSize:25,
    status:"Open",strike:900,expiry:"31-Dec-2026",entryDate:"2026-12-21"} as const;
  const contract={...trade,segment:"NSE_FO",currency:"INR",key:"NSE_FO|123",expiryISO:"2026-12-31"};
  const q={contract,instrumentToken:contract.key,source:"upstox",exchangeMs:now,cached:false,ltp:120};
  expect(openGross(trade,{demo:q},now)).toBe(-1000);
  expect(openGross({...trade,side:"long"},{demo:q},now)).toBe(1000);
  for(const patch of [{instrumentToken:"NSE_FO|124"},{source:"yahoo"},{cached:true},{exchangeMs:undefined},{contract:undefined}]){
    expect(openGross(trade,{demo:{...q,...patch}},now)).toBeNaN();
  }
  expect(openGross(trade,{demo:q},now+31000)).toBeNaN();
  expect(openGross({...trade,strike:910},{demo:q},now)).toBeNaN();
});
