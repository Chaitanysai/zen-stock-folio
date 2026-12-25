// @vitest-environment node
import { describe, expect, it } from "vitest";
import { INDEX_IDS, INDEX_REGISTRY, resolveIndex } from "./indexRegistry";

describe("index registry", () => {
  it("contains exactly the four supported indices", () => {
    expect(INDEX_IDS).toEqual(["NIFTY50", "SENSEX", "SP500", "NASDAQ"]);
  });

  it.each([
    ["NIFTY50", "^NSEI", "INR", "NSE", "en-IN"],
    ["SENSEX", "^BSESN", "INR", "BSE", "en-IN"],
    ["SP500", "^GSPC", "USD", "NYSE", "en-US"],
    ["NASDAQ", "^IXIC", "USD", "NASDAQ", "en-US"],
  ])("resolves %s to its symbol, currency, calendar and locale", (id, symbol, currency, exchange, locale) => {
    const entry = resolveIndex(id);
    expect(entry).not.toBeNull();
    expect(entry?.symbol).toBe(symbol);
    expect(entry?.currency).toBe(currency);
    expect(entry?.exchange).toBe(exchange);
    expect(entry?.locale).toBe(locale);
    expect(entry?.name).toBeTruthy();
  });

  it("carries `^` symbol prefixes so Yahoo resolves the index, not a stock", () => {
    for (const entry of INDEX_REGISTRY) expect(entry.symbol.startsWith("^")).toBe(true);
  });

  it("resolves an unknown id to nothing", () => {
    expect(resolveIndex("RELIANCE")).toBeNull();
    expect(resolveIndex("")).toBeNull();
    expect(resolveIndex(null)).toBeNull();
    expect(resolveIndex(undefined)).toBeNull();
  });
});
