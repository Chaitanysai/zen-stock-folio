import { parseInstrumentMaster, type InstrumentRecord } from "../../../src/lib/market-data/instruments.ts";
// Reuse only a same-session master. Never infer exchange tokens from display symbols.
let cached: {day:string; rows:InstrumentRecord[]} | undefined;
export const istDay = (ms:number) => new Date(ms+19800000).toISOString().slice(0,10);
export async function master() {
  const day = istDay(Date.now());
  if (cached?.day===day) return cached.rows;
  const response = await fetch("https://assets.upstox.com/market-quote/instruments/exchange/NSE.json.gz", {
    signal:AbortSignal.timeout(9000)
  });
  if (!response.ok || !response.body) throw Error("Master unavailable");
  const stream = response.headers.get("content-encoding")==="gzip" ? response.body :
    response.body.pipeThrough(new DecompressionStream("gzip"));
  const rows = parseInstrumentMaster(await new Response(stream).json()).filter(r =>
    (r.segment==="NSE_EQ" && r.instrument_type==="EQ" && /^NSE_EQ\|IN[A-Z0-9]{10}$/.test(r.instrument_key)) || r.segment==="NSE_FO" && /^NSE_FO\|\d+$/.test(r.instrument_key) && Number.isFinite(r.expiry));
  if (!rows.length) throw Error("No contracts");
  cached={day,rows};
  return rows;
}


export async function equityKeys(symbols:string[]) {
  const wanted = new Set(symbols);
  const keys = new Map<string,string>();
  const duplicates = new Set<string>();
  for(const row of await master()){
    const ticker=row.trading_symbol;
    if(row.segment!=="NSE_EQ" || !ticker || !wanted.has(ticker)) continue;
    if(keys.has(ticker)) duplicates.add(ticker);
    keys.set(ticker,row.instrument_key);
  }
  for(const ticker of duplicates) keys.delete(ticker);
  return keys;
}
