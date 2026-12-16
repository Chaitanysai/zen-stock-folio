/**
 * Shared, auto-updating subscription to the single market-status service.
 *
 * One module-level timer serves every subscriber — the NSE-only
 * `useMarketStatus()` and the multi-exchange `useExchangeStatuses()` alike —
 * so mounting the hooks in N components does not create N timers. The timer is
 * cleared as soon as the last subscriber unmounts.
 *
 * Re-evaluation happens:
 *  - exactly at the earliest status boundary across all subscribed markets, and
 *  - every `RECHECK_INTERVAL_MS` as a safety net (clock drift, suspended tab,
 *    laptop wake-up), so the UI never needs a page refresh.
 *
 * Status is clock-and-calendar derived only: this module never issues a network
 * request.
 */

import { useEffect, useState } from "react";
import { getMarketStatus, MarketStatus } from "@/lib/market/marketStatus";
import {
  type ExchangeStatuses,
  getAllExchangeStatuses,
} from "@/lib/market/exchangeStatus";

const RECHECK_INTERVAL_MS = 15_000;
/** Land just after a boundary so the recomputed status is on the new side. */
const BOUNDARY_SKEW_MS = 250;
const MIN_DELAY_MS = 250;

type Listener = (status: MarketStatus) => void;
type AllListener = (statuses: ExchangeStatuses) => void;

const listeners = new Set<Listener>();
const allListeners = new Set<AllListener>();
let timer: ReturnType<typeof setTimeout> | null = null;
let current: MarketStatus | null = null;
let currentAll: ExchangeStatuses | null = null;
let currentAllSignature = "";

function isSameStatus(a: MarketStatus, b: MarketStatus): boolean {
  return (
    a.phase === b.phase &&
    a.isOpen === b.isOpen &&
    a.label === b.label &&
    a.istTime === b.istTime &&
    a.istDate === b.istDate &&
    a.holidayDataStale === b.holidayDataStale
  );
}

function clearTimer() {
  if (timer !== null) {
    clearTimeout(timer);
    timer = null;
  }
}

function earliestBoundary(): number | null {
  let earliest: number | null = null;
  const consider = (at: number | null | undefined) => {
    if (at == null) return;
    if (earliest === null || at < earliest) earliest = at;
  };
  consider(current?.nextChangeAt);
  if (currentAll) {
    consider(currentAll.NSE.nextChangeAt);
    consider(currentAll.NYSE.nextChangeAt);
    consider(currentAll.NASDAQ.nextChangeAt);
  }
  return earliest;
}

function scheduleNextTick() {
  clearTimer();
  if (listeners.size === 0 && allListeners.size === 0) return;

  let delay = RECHECK_INTERVAL_MS;
  const boundary = earliestBoundary();
  if (boundary != null) {
    const untilBoundary = boundary - Date.now() + BOUNDARY_SKEW_MS;
    if (untilBoundary > 0) delay = Math.min(delay, untilBoundary);
  }

  timer = setTimeout(tick, Math.max(MIN_DELAY_MS, delay));
}

function tick() {
  const next = getMarketStatus();
  if (listeners.size > 0 && (!current || !isSameStatus(current, next))) {
    listeners.forEach((listener) => listener(next));
  }
  current = next;

  const nextAll = getAllExchangeStatuses();
  const nextSignature = JSON.stringify(nextAll);
  if (allListeners.size > 0 && nextSignature !== currentAllSignature) {
    currentAll = nextAll;
    currentAllSignature = nextSignature;
    allListeners.forEach((listener) => listener(nextAll));
  } else {
    currentAll = nextAll;
    currentAllSignature = nextSignature;
  }
  scheduleNextTick();
}

/** Current NSE status, recomputed on demand. */
export function getMarketStatusSnapshot(): MarketStatus {
  current = getMarketStatus();
  return current;
}

/** Current multi-exchange statuses, recomputed on demand. */
export function getExchangeStatusesSnapshot(): ExchangeStatuses {
  currentAll = getAllExchangeStatuses();
  currentAllSignature = JSON.stringify(currentAll);
  return currentAll;
}

/** Subscribes to NSE status changes. Returns an unsubscribe function. */
export function subscribeMarketStatus(listener: Listener): () => void {
  listeners.add(listener);
  current = getMarketStatus();
  listener(current);
  scheduleNextTick();

  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && allListeners.size === 0) {
      clearTimer();
      current = null;
      currentAll = null;
      currentAllSignature = "";
    }
  };
}

/** Subscribes to NSE/NYSE/NASDAQ status changes on the same shared timer. */
export function subscribeExchangeStatuses(listener: AllListener): () => void {
  allListeners.add(listener);
  currentAll = getAllExchangeStatuses();
  currentAllSignature = JSON.stringify(currentAll);
  listener(currentAll);
  scheduleNextTick();

  return () => {
    allListeners.delete(listener);
    if (listeners.size === 0 && allListeners.size === 0) {
      clearTimer();
      current = null;
      currentAll = null;
      currentAllSignature = "";
    }
  };
}

/** React binding for the NSE status. Every market-status indicator in the app must use this. */
export function useMarketStatus(): MarketStatus {
  const [status, setStatus] = useState<MarketStatus>(getMarketStatusSnapshot);

  useEffect(() => subscribeMarketStatus(setStatus), []);

  return status;
}

/** React binding for NSE, NYSE and NASDAQ statuses, sharing the single timer. */
export function useExchangeStatuses(): ExchangeStatuses {
  const [statuses, setStatuses] = useState<ExchangeStatuses>(getExchangeStatusesSnapshot);

  useEffect(() => subscribeExchangeStatuses(setStatuses), []);

  return statuses;
}
