import { buildSyncPlan } from "./portfolio/syncPlan";
import { describe, it, expect } from "vitest";
import { calcFnOPnL, fnoResult, fnoSummary, serializeFnO, type FnOTrade } from "@/data/sampleData";
import { parseSnapshot } from "./data/parseSnapshot";

const old: FnOTrade = {id:"one",symbol:"TEST",instrumentType:"PE",strike:350,expiry:"2027-01-28",
  entryDate:"2026-12-01",exitDate:"2026-12-15",lots:2,lotSize:25,entryPrice:18,exitPrice:12,status:"Closed Loss"};
const row: FnOTrade = {...old,side:"long",settlementKind:"trade",chargesInr:28};
describe("derivative ledger",()=>{
  it("does not derive side from a recorded loss",()=>{
    expect(calcFnOPnL(old)).toBeNaN();
    expect(calcFnOPnL({...row,side:undefined})).toBeNaN();
  });
  it("uses confirmed direction even for a contradictory label",()=>{
    expect(fnoResult(row)).toMatchObject({gross:-300,net:-328,status:"Closed Loss",discrepancy:false});
    expect(fnoResult({...row,side:"short"})).toMatchObject({gross:300,net:272,status:"Closed Profit",discrepancy:true});
  });
  for(const instrumentType of ["PE","CE","FUT"] as const){
    for(const [exitPrice,up,down] of [[120,1000,-1000],[80,-1000,1000]]){
      it(instrumentType+" both sides at "+exitPrice,()=>{
        const contract={...row,instrumentType,entryPrice:100,exitPrice};
        expect(calcFnOPnL(contract)).toBe(up);
        expect(calcFnOPnL({...contract,side:"short"})).toBe(down);
      });
    }
  }
  it("separates zero, missing and invalid charges",()=>{
    expect(fnoResult({...row,chargesInr:0}).net).toBe(-300);
    expect(fnoResult({...row,chargesInr:undefined})).toMatchObject({gross:-300,net:NaN,status:"Closed"});
    for(const chargesInr of [-1,Infinity,NaN,0.001]){
      expect(fnoResult({...row,chargesInr}).net).toBeNaN();
      expect(()=>serializeFnO([{...row,chargesInr}])).toThrow();
    }
  });
  it("uses paise and derives outcome after fees",()=>{
    const small={...row,lots:3,lotSize:10,entryPrice:1.1,exitPrice:1.15,chargesInr:1.5};
    expect(fnoResult(small)).toMatchObject({gross:1.5,net:0,status:"Closed Flat"});
    expect(fnoResult({...small,chargesInr:1.51})).toMatchObject({net:-0.01,status:"Closed Loss"});
    expect(fnoResult({...small,exitPrice:1.1})).toMatchObject({gross:0,net:-1.5});
  });
  it("requires quantity, price and settlement and ignores reference quotes",()=>{
    for(const patch of [{lots:0},{lotSize:-1},{lots:1.1},{entryPrice:undefined},{exitPrice:undefined},
      {status:"Expired",settlementKind:undefined},{settlementKind:undefined},{status:"Open",ltp:25},{status:"Open"}]){
      expect(calcFnOPnL({...row,...patch} as FnOTrade)).toBeNaN();
    }
    expect(calcFnOPnL({...row,exitPrice:0,settlementKind:"expiry"})).toBe(-900);
  });
  it("counts flat in the known net denominator and separates coverage",()=>{
    expect(fnoSummary([row,{...row,side:"short"},{...row,side:"short",chargesInr:300},
      {...row,chargesInr:undefined},old])).toMatchObject({gross:0,net:-56,grossCount:4,netCount:3,wins:1,flat:1,closed:5});
  });
  it("round trips INR fields without rewriting legacy rows",()=>{
    const fnoTrades=serializeFnO([old,{...row,ltp:80}, {...row,chargesInr:0}]);
    expect(parseSnapshot({stocks:[],trades:[],watchlist:[],alerts:[],fnoTrades})?.fnoTrades).toEqual([old,row,{...row,chargesInr:0}]);
  });
});

it("preserves confirmed and legacy rows during broker sync",()=>{
  const snapshot={stocks:[],alerts:[],executions:[],trades:[],watchlist:[],fnoTrades:[old,row]};
  const plan=buildSyncPlan({snapshot,snapshotUpdateTime:"2026-12-01T10:00:00.000Z",holdings:[],unmatched:[],
    fills:[{id:"indmoney:X",market:"NSE",ticker:"TEST",side:"SELL",quantity:50,price:12,
      executedAt:"2026-12-15T04:30:00.000Z",currency:"INR"}],now:"2026-12-22T06:00:00.000Z"});
  expect(plan.nextSnapshot.fnoTrades).toEqual([old,row]);
});

it("rejects malformed direction and settlement at the write boundary",()=>{
  for(const bad of [{side:"BUY"},{settlementKind:"exercise"}]){
    const malformed={...row,...bad} as FnOTrade;
    expect(()=>serializeFnO([malformed])).toThrow();
    expect(calcFnOPnL(malformed)).toBeNaN();
  }
});
