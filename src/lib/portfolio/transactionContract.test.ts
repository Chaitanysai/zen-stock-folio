import { describe, expect, it } from "vitest";
import {
  classifyTransactionStatus,
  compareTransactionDates,
  isChronologyValid,
  isClosedPosition,
  isOpenPosition,
  isValidPortfolioStatus,
  parseCanonicalDate,
  resolveClosedStatus,
  todayLocalIso,
  transactionStatusLabel,
} from "./transactionContract";

describe("classifyTransactionStatus", () => {
  it.each([
    ["Active", "Active", "BUY", "ACTIVE"],
    ["  active  ", "Active", "BUY", "ACTIVE"],
    ["Open", "Active", "BUY", "ACTIVE"],
    ["HOLDING", "Active", "BUY", "ACTIVE"],
    ["Sold Profit", "Sold Profit", "SELL", "CLOSED"],
    ["closed - profit", "Sold Profit", "SELL", "CLOSED"],
    ["exit\u00a0profit", "Sold Profit", "SELL", "CLOSED"],
    ["Sold Loss", "Sold Loss", "SELL", "CLOSED"],
    ["closed · loss", "Sold Loss", "SELL", "CLOSED"],
    ["Sold", "Sold", "SELL", "CLOSED"],
    ["Closed", "Sold", "SELL", "CLOSED"],
    ["Exited", "Sold", "SELL", "CLOSED"],
    ["Sold Flat", "Sold", "SELL", "CLOSED"],
    ["closed break-even", "Sold", "SELL", "CLOSED"],
  ])("classifies valid status %j as %s (%s/%s)", (input, status, direction, lifecycle) => {
    const result = classifyTransactionStatus(input);
    expect(result).toMatchObject({ ok: true, status, direction, lifecycle });
    expect(isValidPortfolioStatus(input)).toBe(true);
    expect(isOpenPosition({ status: input })).toBe(lifecycle === "ACTIVE");
    expect(isClosedPosition({ status: input })).toBe(lifecycle === "CLOSED");
  });

  it.each([
    ["VOID", "INVALID"],
    ["voided", "INVALID"],
    ["Failed", "INVALID"],
    ["ERROR", "INVALID"],
    ["Cancelled", "CANCELLED"],
    ["canceled", "CANCELLED"],
    ["Order Cancelled", "CANCELLED"],
    ["Rejected", "REJECTED"],
    ["Reversed", "REVERSED"],
    ["trade reversal", "REVERSED"],
    ["Pending", "PENDING"],
    ["Processing", "PENDING"],
    ["", "INVALID"],
    ["   ", "INVALID"],
    ["not sold", "INVALID"],
    ["profitless", "INVALID"],
    ["sold profitless", "INVALID"],
    ["active void", "INVALID"],
    ["never closed", "INVALID"],
    ["UNKNOWN_STATE", "INVALID"],
  ])("rejects unsupported status %j as %s (neither open nor closed)", (input, lifecycle) => {
    const result = classifyTransactionStatus(input);
    expect(result.ok).toBe(false);
    expect(result.status).toBeNull();
    expect(result.direction).toBe("UNKNOWN");
    expect(result.lifecycle).toBe(lifecycle);
    expect(result.reason).toBeTruthy();
    expect(isValidPortfolioStatus(input)).toBe(false);
    expect(isOpenPosition({ status: input })).toBe(false);
    expect(isClosedPosition({ status: input })).toBe(false);
  });

  it("handles non-string inputs safely", () => {
    for (const value of [null, undefined, 0, 123, {}]) {
      const result = classifyTransactionStatus(value);
      expect(result.ok).toBe(false);
      expect(result.direction).toBe("UNKNOWN");
      expect(result.lifecycle).toBe("INVALID");
    }
  });

  it("provides consistent human labels", () => {
    expect(transactionStatusLabel("Active")).toBe("Open");
    expect(transactionStatusLabel("Sold Profit")).toBe("Closed · profit");
    expect(transactionStatusLabel("Sold Loss")).toBe("Closed · loss");
    expect(transactionStatusLabel("Sold")).toBe("Closed");
    expect(transactionStatusLabel("VOID")).toBe("Invalid status");
    expect(transactionStatusLabel("Cancelled")).toBe("Cancelled");
    expect(transactionStatusLabel("Rejected")).toBe("Rejected");
    expect(transactionStatusLabel("Reversed")).toBe("Reversed");
    expect(transactionStatusLabel("Pending")).toBe("Pending");
  });
});

describe("resolveClosedStatus", () => {
  it("refines generic Sold from entry and exit prices while preserving break-even and unknown cost", () => {
    expect(resolveClosedStatus("Sold", 100, 120)).toBe("Sold Profit");
    expect(resolveClosedStatus("Sold", 100, 80)).toBe("Sold Loss");
    expect(resolveClosedStatus("Sold", 100, 100)).toBe("Sold");
    expect(resolveClosedStatus("Sold", 0, 120)).toBe("Sold");
    expect(resolveClosedStatus("Sold", 100, undefined)).toBe("Sold");
    expect(resolveClosedStatus("Sold Profit", 100, 80)).toBe("Sold Loss");
    expect(resolveClosedStatus("Active", 100, 120)).toBe("Active");
  });
});

describe("canonical dates and chronology", () => {
  it("parses supported date shapes into YYYY-MM-DD and rejects invalid dates", () => {
    expect(parseCanonicalDate("2026-01-04")).toBe("2026-01-04");
    expect(parseCanonicalDate("2026-01-04T09:15:00Z")).toBe("2026-01-04");
    expect(parseCanonicalDate("04/01/2026")).toBe("2026-01-04");
    expect(parseCanonicalDate("4-Jan-2026")).toBe("2026-01-04");
    expect(parseCanonicalDate("Jan 4, 2026")).toBe("2026-01-04");
    expect(parseCanonicalDate("46026")).toBe("2026-01-04");
    expect(parseCanonicalDate("")).toBeNull();
    expect(parseCanonicalDate("   ")).toBeNull();
    expect(parseCanonicalDate("2026-02-30")).toBeNull();
    expect(parseCanonicalDate("not-a-date")).toBeNull();
  });

  it("checks chronology without inventing missing dates", () => {
    expect(compareTransactionDates("2026-01-04", "2026-01-05")).toBe(-1);
    expect(compareTransactionDates("2026-01-04", "2026-01-04")).toBe(0);
    expect(compareTransactionDates("2026-01-05", "2026-01-04")).toBe(1);
    expect(compareTransactionDates("", "2026-01-04")).toBeNull();

    expect(isChronologyValid("2026-01-04", "2026-01-04")).toBe(true);
    expect(isChronologyValid("2026-01-04", "2026-01-05")).toBe(true);
    expect(isChronologyValid("2026-01-05", "2026-01-04")).toBe(false);
    expect(isChronologyValid("", "2026-01-04")).toBe(true);
    expect(isChronologyValid("2026-01-04", "")).toBe(true);
    expect(isChronologyValid("bad-date", "2026-01-04")).toBe(false);
    expect(isChronologyValid("2026-01-04", "bad-date")).toBe(false);
  });

  it("formats local calendar day for visible UI defaults", () => {
    expect(todayLocalIso(new Date(2026, 10, 5))).toBe("2026-11-05");
  });
});
