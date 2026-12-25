// node scripts/market-data/build-isin-map.ts [directory containing NSE.json.gz and BSE.json.gz]
import { gunzipSync } from "node:zlib";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

function validIsin(value: string) {
  if (!/^IN[A-Z0-9]{9}\d$/.test(value)) return false;
  const digits = [...value].map(c => parseInt(c, 36)).join("");
  return [...digits].reverse().reduce((sum, c, i) => {
    const n = Number(c) * (i % 2 ? 2 : 1);
    return sum + n - (n > 9 ? 9 : 0);
  }, 0) % 10 === 0;
}

const groups = { NSE: ["EQ","BE","BZ","SM","ST"], BSE: ["A","B","X","XT","M","MT","T","Z","ZP","P","E","MS"] };
const listings: Record<string, string[][]> = {};
for (const venue of ["NSE", "BSE"] as const) {
  const url = "https://assets.upstox.com/market-quote/instruments/exchange/" + venue + ".json.gz";
  const buffer = process.argv[2] ? readFileSync(join(process.argv[2], venue+".json.gz")) : await fetch(url).then(async response => {
    if (!response.ok) throw Error(venue+" "+response.status);
    return Buffer.from(await response.arrayBuffer());
  });
  const rows = JSON.parse(gunzipSync(buffer).toString());
  const valid = new Set<string>();
  let eligible = 0;
  for (const row of rows) {
    if (row.segment !== venue+"_EQ" || !groups[venue].includes(row.instrument_type)) continue;
    eligible++;
    const symbol = row.trading_symbol?.trim().toUpperCase();
    if (!symbol || !validIsin(row.isin) || row.instrument_key !== row.segment+"|"+row.isin) continue;
    valid.add(JSON.stringify([row.isin,symbol,venue==="BSE" ? String(row.exchange_token) : ""]));
  }
  if (valid.size < 2000) throw Error("Incomplete master for "+venue);
  listings[venue] = [...valid].sort().map(s => JSON.parse(s));
  console.log(venue, {eligible, listings:valid.size, isins:new Set(listings[venue].map(row=>row[0])).size});
}
writeFileSync(new URL("../../src/lib/market-data/equityListings.json",import.meta.url), JSON.stringify(listings)+"\n");
