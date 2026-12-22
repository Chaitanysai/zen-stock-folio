import { expect, it } from "vitest";
import { resolveArtwork, providerSymbol, logoUrl } from "./artwork";

it("requires an exact listing and respects issuer restrictions", () => {
  const catalog = {"NSE:ABC":{file:"one.svg"}, "NASDAQ:ABC":{file:"two.png",names:["Test Inc"]}};
  expect(resolveArtwork({market:"nse",ticker:" abc "},catalog)).toBe("/artwork/one.svg");
  expect(resolveArtwork({market:"NASDAQ",ticker:"ABC",name:"test  inc"},catalog)).toBe("/artwork/two.png");
  for (const market of [undefined,"BSE","US","NASDAQ"]) {
    expect(resolveArtwork({market,ticker:"ABC"},catalog)).toBeUndefined();
  }
  expect(resolveArtwork({market:"NSE",ticker:"UNKNOWN"})).toBeUndefined();
});

it("isolates Indian and US listings",()=>{
  expect(resolveArtwork({market:"NSE",ticker:"INFY"})).toContain("Infosys");
  expect(resolveArtwork({market:"US",ticker:"IBM"})).toContain("IBM");
  expect(resolveArtwork({market:"NASDAQ",ticker:"MSFT"})).toContain("Microsoft");
  expect(resolveArtwork({market:"NSE",ticker:"MSFT"})).toBeUndefined();
});

it("keeps the exchange namespace and rejects conflicting or ambiguous identifiers",()=>{
  for(const ticker of ["RELIANCE","TCS","INFY","HDFCBANK","ICICIBANK","SBIN","LT","BHARTIARTL","ITC","TATASTEEL"]){
    expect(providerSymbol({market:"NSE",ticker})).toBe(ticker+".NS");
  }
  for(const ticker of ["AAPL","MSFT","NVDA","GOOGL","GOOG","AMZN","META","IBM","TSLA"]){
    expect(providerSymbol({market:"US",ticker})).toBe(ticker);
  }
  expect(providerSymbol({market:"BSE",ticker:"500325"})).toBe("500325.BO");
  expect(providerSymbol({market:"NSE",ticker:" tcs.ns "})).toBe("TCS.NS");
  expect(providerSymbol({market:"NASDAQ",ticker:"AAPL.NS"})).toBeUndefined();
  expect(providerSymbol({market:"NYSE",ticker:"IBM"})).toBe("IBM");
  for(const ticker of ["","TCS.BO","A/B","ABC?token=foo","<invalid>","AAPL.L"]){
    expect(providerSymbol({market:"NSE",ticker})).toBeUndefined();
  }
  expect(providerSymbol({ticker:"ABC"})).toBeUndefined();
  expect(providerSymbol({ticker:"ABC",market:"OTHER"})).toBeUndefined();
});

it("uses CDN-only publishable configuration and requests errors instead of generated logos",()=>{
  const t={market:"NSE",ticker:"M&M"};
  for(const key of ["","sk_"+"test","invalid"]) expect(logoUrl(t,key)).toBeUndefined();
  const url=new URL(logoUrl(t,"pk_"+"fixture")!);
  expect(url.origin).toBe("https://img.logo.dev");
  expect(url.pathname).toBe("/ticker/M%26M.NS");
  expect(url.searchParams.get("fallback")).toBe("404");
});

it("preserves dotted US classes without treating foreign suffixes as classes",()=>{
  for (const market of ["NYSE","US","NASDAQ"]) {
    expect(providerSymbol({market,ticker:"brk.b"})).toBe("BRK.B");
    expect(providerSymbol({market,ticker:"BRK.A"})).toBe("BRK.A");
    for (const ticker of ["BRK..B","BRK.","AAPL.L",".B","A.NS","BRK-B","BRK.B.B"]) {
      expect(providerSymbol({market,ticker})).toBeUndefined();
    }
  }
  for(const market of ["BSE","NSE","OTHER",undefined]) {
    expect(providerSymbol({market,ticker:"BRK.B"})).toBeUndefined();
  }
});
