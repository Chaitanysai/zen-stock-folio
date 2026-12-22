import { contractMark } from "./contractMark";
import type { FnOTrade } from "@/data/sampleData";

export type ContractEvidence = Record<string,{
  contract?: Parameters<typeof contractMark>[1][number];
  exchangeMs?:number;
  source?:string;
  instrumentToken?:string;
  cached?:boolean;
  ltp:number;
}>;

export function openGross(t:FnOTrade, evidence:ContractEvidence, now=Date.now()) {
  const q=evidence[t.id];
  if (!q?.contract || q.cached!==false || q.source!=="upstox" || !q.instrumentToken || !/^NSE_FO\|\d+$/.test(q.instrumentToken) || t.status!=="Open") return NaN;
  const mark=contractMark(t,[q.contract],{
    key:q.instrumentToken,source:q.source,kind:"contract",price:q.ltp,currency:q.contract.currency,
    exchangeMs:q.exchangeMs,realtime:true,cached:q.cached
  },now);
  return mark.gross ?? NaN;
}
