export type Listing = { market?: string; ticker: string; name?: string };
type Asset = { file: string; names?: readonly string[] };
// Only reviewed, redistributable local files belong here. List ticker aliases explicitly.
const approved: Readonly<Record<string,Asset>> = {
  "NSE:INFY":{file:"Infosys_logo.svg"},
  "BSE:500209":{file:"Infosys_logo.svg"},
  "NYSE:INFY":{file:"Infosys_logo.svg"},
  "US:INFY":{file:"Infosys_logo.svg"},
  "NYSE:IBM":{file:"IBM_logo.svg"},
  "US:IBM":{file:"IBM_logo.svg"},
  "NASDAQ:MSFT":{file:"Microsoft_logo.svg"},
  "US:MSFT":{file:"Microsoft_logo.svg"},
};
const normalize = (value:string) => value.normalize("NFKC").trim().replace(/\s+/g," ").toUpperCase();

function bundled(listing:Listing, catalog:typeof approved) {
  const market = normalize(listing.market ?? "");
  const symbol = normalize(listing.ticker);
  if (!market || !symbol) return;
  const asset = catalog[market + ":" + symbol];
  if (!asset || !/^[a-z0-9_-]+\.(svg|png|webp)$/i.test(asset.file)) return;
  if (asset.names && !asset.names.some(n => normalize(n) === normalize(listing.name ?? ""))) return;
  return "/artwork/" + asset.file;
}

declare const __ZEN_LOGO_PUBLIC__: string;
const publicKey = typeof __ZEN_LOGO_PUBLIC__ === "string" ? __ZEN_LOGO_PUBLIC__ : "";

// Logo.dev uses a shared US namespace. Never reinterpret an unknown foreign suffix as US.
export function providerSymbol({market,ticker}:Listing) {
  const exchange = normalize(market ?? "");
  const symbol = normalize(ticker);
  const suffix = exchange === "NSE" ? ".NS" : exchange === "BSE" ? ".BO" : "";
  if (suffix) {
    const base = symbol.endsWith(suffix) ? symbol.slice(0,-3) : symbol;
    return /^[A-Z0-9][A-Z0-9&-]{0,29}$/.test(base) ? base+suffix : undefined;
  }
  // Logo.dev documents bare US tickers and foreign exchange suffixes.
  // Preserve the class separator, never rewrite it to Yahoo's hyphen.
  if (["US","NASDAQ","NYSE"].includes(exchange) && /^[A-Z]{1,5}(?:\.[AB])?$/.test(symbol)) return symbol;
}

export function logoUrl(listing:Listing, key = publicKey) {
  if (!/^pk_[A-Za-z0-9_-]+$/.test(key)) return;
  const symbol = providerSymbol(listing);
  if (!symbol) return;
  const url = new URL("https://img.logo.dev/ticker/"+encodeURIComponent(symbol));
  url.search = new URLSearchParams({token:key,size:"80",format:"png",fallback:"404"}).toString();
  return url.href;
}

export function resolveArtwork(listing:Listing, catalog = approved) {
  const local = bundled(listing,catalog);
  if (local || catalog !== approved) return local;
  return logoUrl(listing);
}
