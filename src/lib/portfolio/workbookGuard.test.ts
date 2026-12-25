import { describe, expect, it } from "vitest";
import { validateWorkbookBuffer } from "./workbookGuard";

/** Build a minimal ZIP archive buffer with customizable Central Directory sizes. */
function makeSyntheticZip(opts: {
  entries?: number;
  firstMember?: "empty" | "invalid";
  uncompSize?: number;
  compSize?: number;
  corruptCd?: boolean;
}): ArrayBuffer {
  const entries = opts.entries ?? 1;
  const uncompSize = opts.uncompSize ?? 128;
  const compSize = opts.compSize ?? 64;

  const localHeader = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0, 0, 0, 0]);
  const cdEntryLen = 46;
  const cdSize = entries * cdEntryLen;
  const eocdLen = 22;
  const cdOffset = localHeader.length;
  const total = cdOffset + cdSize + eocdLen;

  const buf = new ArrayBuffer(total);
  const bytes = new Uint8Array(buf);
  const view = new DataView(buf);
  bytes.set(localHeader, 0);

  for (let i = 0; i < entries; i++) {
    const off = cdOffset + i * cdEntryLen;
    view.setUint32(off, opts.corruptCd ? 0xdeadbeef : 0x02014b50, true);
    view.setUint32(off + 20, i === 0 && opts.firstMember ? 0 : compSize, true);
    view.setUint32(off + 24, i === 0 && opts.firstMember === "empty" ? 0 : uncompSize, true);
  }

  const eocd = cdOffset + cdSize;
  view.setUint32(eocd, 0x06054b50, true);
  view.setUint16(eocd + 10, entries, true);
  view.setUint32(eocd + 12, cdSize, true);
  view.setUint32(eocd + 16, cdOffset, true);
  return buf;
}

describe("validateWorkbookBuffer", () => {
  it("accepts a bounded CSV buffer", () => {
    const buf = new TextEncoder().encode("Ticker,Qty\nRELIANCE,10\n").buffer;
    expect(validateWorkbookBuffer("trades.csv", buf)).toEqual({ ok: true, kind: "csv" });
  });

  it("rejects binary content disguised as CSV and unsupported extensions", () => {
    const nul = new Uint8Array([65, 0, 66]).buffer;
    expect(validateWorkbookBuffer("trades.csv", nul).ok).toBe(false);
    expect(validateWorkbookBuffer("trades.xlsm", makeSyntheticZip({})).ok).toBe(false);
    expect(validateWorkbookBuffer("empty.csv", new ArrayBuffer(0)).ok).toBe(false);
  });

  it("rejects spoofed .xlsx magic bytes, zip bombs, zip64, and excessive entries", () => {
    const text = new TextEncoder().encode("not a zip").buffer;
    expect(validateWorkbookBuffer("bad.xlsx", text).ok).toBe(false);
    expect(validateWorkbookBuffer("bomb.xlsx", makeSyntheticZip({ uncompSize: 30 * 1024 * 1024, compSize: 100 })).ok).toBe(false);
    expect(validateWorkbookBuffer("ratio.xlsx", makeSyntheticZip({ uncompSize: 100_000, compSize: 100 })).ok).toBe(false);
    expect(validateWorkbookBuffer("many.xlsx", makeSyntheticZip({ entries: 129 })).ok).toBe(false);
    expect(validateWorkbookBuffer("zip64.xlsx", makeSyntheticZip({ uncompSize: 0xffffffff })).ok).toBe(false);
    expect(validateWorkbookBuffer("corrupt.xlsx", makeSyntheticZip({ corruptCd: true })).ok).toBe(false);
  });

  it("accepts a valid bounded XLSX archive structure", () => {
    expect(validateWorkbookBuffer("ok.xlsx", makeSyntheticZip({ entries: 4, uncompSize: 1024, compSize: 256 }))).toEqual({
      ok: true,
      kind: "xlsx",
    });
  });

  it("accepts valid OLE2 .xls headers and rejects spoofed .xls", () => {
    const ole = new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1, 0, 0]).buffer;
    expect(validateWorkbookBuffer("legacy.xls", ole)).toEqual({ ok: true, kind: "xls" });
    expect(validateWorkbookBuffer("fake.xls", new TextEncoder().encode("nope").buffer).ok).toBe(false);
  });
});

it("P102 checks all CSV bytes with no 4096-byte cutoff", () => {
  const bytes = new TextEncoder().encode("symbol,qty\n" + "ABC,2\n".repeat(100000));
  expect(validateWorkbookBuffer("large.csv", bytes.buffer).ok).toBe(true);
  bytes[bytes.length - 1] = 0;
  expect(validateWorkbookBuffer("large.csv", bytes.buffer).ok).toBe(false);
});
it("P102 rejects impossible sizes but accepts an empty member alongside data", () => {
  expect(validateWorkbookBuffer("bad.xlsx", makeSyntheticZip({ compSize: 0, uncompSize: 20 })).ok).toBe(false);
  expect(validateWorkbookBuffer("mixed.xlsx", makeSyntheticZip({ entries: 2, firstMember: "invalid" })).ok).toBe(false);
  expect(validateWorkbookBuffer("ok.xlsx", makeSyntheticZip({ entries: 2, firstMember: "empty" })).ok).toBe(true);
});
