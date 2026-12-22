import { grossPnL, type FnOTrade } from "@/data/sampleData";
import { nseSessionState } from "./market/sessions";
import { STALE_AFTER_MS } from "./market-data/freshness";

// Only a provider instrument master may supply these records. Never derive keys from ticker text.
type Instrument = Pick<FnOTrade,"symbol"|"instrumentType"|"strike"|"lotSize"> & {
  key:string; segment:string; expiryISO:string; currency:string;
};
type Tick = {
  key:string; kind:"contract"|"spot"|"historical"; source:string; currency:string;
  price:number; exchangeMs?:number; realtime:boolean; cached:boolean;
};

function expiryDate(value:string) {
  const match = /^(\d{2})-(\d{2}|[A-Za-z]{3})-(\d{4})$/.exec(value);
  if (!match) return value;
  const month = Number(match[2]) || "jan feb mar apr may jun jul aug sep oct nov dec".split(" ").indexOf(match[2].toLowerCase())+1;
  return match[3]+"-"+String(month).padStart(2,"0")+"-"+match[1];
}

export function contractMark(t:FnOTrade, master:readonly Instrument[], tick:Tick|null|undefined, now:number) {
  if (t.status !== "Open" || !Number.isFinite(now)) return {state:"invalid"};
  const date = expiryDate(t.expiry);
  const end = Date.parse(date+"T15:30:00+05:30");
  if (!Number.isFinite(end) || new Date(end).toISOString().slice(0,10)!==date) return {state:"invalid"};
  if (now >= end) return {state:"expired"};
  const matches = master.filter(i => i.segment==="NSE_FO" && i.currency==="INR" && i.symbol===t.symbol &&
    i.expiryISO===date && i.lotSize===t.lotSize && i.instrumentType===t.instrumentType &&
    (t.instrumentType==="FUT" ? i.strike==null : i.strike===t.strike && Number(i.strike)>0));
  if (matches.length!==1 || !matches[0].key || master.filter(i=>i.key===matches[0].key).length!==1) return {state:"unsupported"};
  if (!tick) return {state:tick===null?"provider unavailable":"missing"};
  if (tick.kind!=="contract") return {state:tick.kind};
  if (tick.key!==matches[0].key || tick.source!=="upstox" || tick.currency!=="INR" ||
      !Number.isFinite(tick.price) || tick.price<=0 || tick.exchangeMs==null ||
      !Number.isSafeInteger(tick.exchangeMs) || tick.exchangeMs>now) return {state:"invalid"};
  if (tick.cached!==false || tick.realtime!==true || now-tick.exchangeMs>STALE_AFTER_MS.realtime ||
      nseSessionState(new Date(now))!=="open" || nseSessionState(new Date(tick.exchangeMs))!=="open") return {state:"stale"};
  const gross = t.side && grossPnL(t.entryPrice,tick.price,t.lots,t.lotSize,t.side);
  return {state:"current", currency:"INR", price:tick.price, gross:Number.isFinite(gross)?gross:undefined};
}
