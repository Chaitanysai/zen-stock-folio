import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useExchangeStatuses } from "@/hooks/useMarketStatus";
import {
  type ExchangeStatus,
  EXCHANGE_IDS,
  describeExchangeStatuses,
  formatCountdown,
  shortExchangeLabel,
  summarizeExchangeStatuses,
  usToneFor,
} from "@/lib/market/exchangeStatus";
import {
  IST_TIME_ZONE,
  formatCalendarDate,
  formatHhMm,
  getZonedParts,
} from "@/lib/market/exchangeTime";

/**
 * Full-width trigger label. "STATUS UNAVAILABLE" twice would overflow the
 * desktop toolbar, so the trigger abbreviates it; the panel, aria-label and
 * tooltip keep the full wording.
 */
function fullTriggerLabel(label: string): string {
  return label === "STATUS UNAVAILABLE" ? "UNAVAILABLE" : label;
}

/** Formats an epoch in a zone as "HH:mm ZONE · Thu 10 Dec". */
function zonedStamp(epochMs: number, timeZone: string, zoneLabel: string): string {
  const parts = getZonedParts(new Date(epochMs), timeZone);
  return `${parts.time} ${zoneLabel} · ${formatCalendarDate(parts.date)}`;
}

function NextSessionLine({ status }: { status: ExchangeStatus }) {
  if (status.phase === "unknown") {
    return <p className="zf-mkt-next">Next session time unavailable — calendar coverage is missing.</p>;
  }
  const isIst = status.timeZone === IST_TIME_ZONE;

  if (status.isOpen && status.nextCloseAt != null) {
    const local = zonedStamp(status.nextCloseAt, status.timeZone, status.zoneLabel);
    const ist = isIst ? null : zonedStamp(status.nextCloseAt, IST_TIME_ZONE, "IST");
    return (
      <p className="zf-mkt-next" data-kind="close">
        <span>Closes {local}{ist ? ` · ${ist}` : ""}</span>
      </p>
    );
  }

  if (status.nextOpenAt != null) {
    const local = zonedStamp(status.nextOpenAt, status.timeZone, status.zoneLabel);
    const ist = isIst ? null : zonedStamp(status.nextOpenAt, IST_TIME_ZONE, "IST");
    return (
      <p className="zf-mkt-next" data-kind="open">
        <span>Next open {local}{ist ? ` · ${ist}` : ""}</span>
      </p>
    );
  }

  return <p className="zf-mkt-next">Next session not published in the configured calendar.</p>;
}

/** What the live countdown is counting toward, if anything. */
function countdownTarget(status: ExchangeStatus): { at: number; verb: string } | null {
  if (status.phase === "unknown") return null;
  if (status.isOpen && status.nextCloseAt != null) return { at: status.nextCloseAt, verb: "Closes in" };
  if (status.phase === "pre-market" && (status.nextOpenAt ?? status.nextChangeAt) != null) {
    return { at: (status.nextOpenAt ?? status.nextChangeAt) as number, verb: "Opens in" };
  }
  if (status.phase === "after-hours" && status.nextChangeAt != null) {
    return { at: status.nextChangeAt, verb: "After-hours end in" };
  }
  if (status.nextOpenAt != null) return { at: status.nextOpenAt, verb: "Opens in" };
  return null;
}

interface Note {
  text: string;
  tone: "info" | "warn";
}

/** Holiday, early-close, special-session and calendar-coverage notes for one row. */
function rowNotes(status: ExchangeStatus): Note[] {
  const notes: Note[] = [];
  if (status.phase === "weekend") {
    notes.push({
      text: `Weekend — ${status.exchange} regular trading is closed.`,
      tone: "info",
    });
  }
  if (status.holidayName) {
    notes.push({ text: `Holiday: ${status.holidayName}`, tone: "info" });
  }
  if (status.specialSessionName) {
    notes.push({ text: `Special session: ${status.specialSessionName}`, tone: "warn" });
  }
  if (status.specialSessionNote) {
    notes.push({ text: `Special session: ${status.specialSessionNote}`, tone: "warn" });
  }
  if (status.earlyClose && status.phase !== "holiday" && status.phase !== "unknown") {
    notes.push({
      text: `Early close (${status.earlyClose.name}) — regular session ends at ${formatHhMm(status.earlyClose.closeMinutes)} ET.`,
      tone: "warn",
    });
  }
  if (status.calendarCoverage === "provisional") {
    notes.push({ text: "Provisional calendar — announced holidays may still be added.", tone: "warn" });
  }
  if (status.calendarCoverage === "missing") {
    notes.push({ text: `No calendar configured for ${status.calendarYear}.`, tone: "warn" });
  }
  return notes;
}

function ExchangeRow({ status, now }: { status: ExchangeStatus; now: number }) {
  const isIst = status.timeZone === IST_TIME_ZONE;
  const target = countdownTarget(status);
  const remaining = target ? target.at - now : 0;
  const showCountdown = target != null && remaining > 0;
  const notes = rowNotes(status);

  return (
    <section
      className="zf-mkt-row"
      data-exchange={status.exchange}
      data-tone={status.tone}
      aria-label={`${status.exchange} ${status.label}`}
    >
      <div className="zf-mkt-row-head">
        <span className="zf-mkt-exch">{status.exchange}</span>
        <span className="zf-mkt-name">{status.name}</span>
        <span className="zf-mkt-status-pill" data-tone={status.tone}>{status.label}</span>
      </div>
      <p className="zf-mkt-hours">
        <span className="zf-mkt-hours-regular">Regular {status.regularHoursLabel}</span>
        {status.extendedHoursLabel ? <span className="zf-mkt-ext">{status.extendedHoursLabel}</span> : null}
      </p>
      <dl className="zf-mkt-meta">
        <div>
          <dt>{isIst ? "Exchange time" : "Exchange local"}</dt>
          <dd>
            {zonedStamp(now, status.timeZone, status.zoneLabel)}
            <span className="zf-mkt-tz"> ({status.timeZone})</span>
          </dd>
        </div>
        {isIst ? null : (
          <div>
            <dt>IST equivalent</dt>
            <dd>
              {zonedStamp(now, IST_TIME_ZONE, "IST")}
              <span className="zf-mkt-tz"> ({IST_TIME_ZONE})</span>
            </dd>
          </div>
        )}
      </dl>
      <NextSessionLine status={status} />
      {showCountdown && target ? (
        <p className="zf-mkt-count" data-kind="countdown">
          <span>{target.verb}</span>{" "}
          <span className="zf-mkt-count-value" data-countdown="remaining">{formatCountdown(remaining)}</span>
        </p>
      ) : null}
      {notes.length > 0 ? (
        <ul className="zf-mkt-notes">
          {notes.map((note) => (
            <li key={note.text} className="zf-mkt-note" data-note={note.tone}>{note.text}</li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

export function MarketStatusIndicator() {
  const statuses = useExchangeStatuses();
  const [open, setOpen] = useState(false);
  // Panel clock: ticks once a second only while the panel is open and resets
  // on every status change so wall clocks stay in step with the shared
  // scheduler's transitions. Presentation only — never fetches.
  const [now, setNow] = useState<number>(() => Date.now());

  useEffect(() => {
    if (!open) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [open, statuses]);

  const { NSE: nse, NYSE: nyse, NASDAQ: nasdaq } = statuses;
  const usLabel = nyse.label === nasdaq.label ? nyse.label : `${nyse.label}/${nasdaq.label}`;
  const usTone = usToneFor(statuses);
  const aria = `Market status: ${summarizeExchangeStatuses(statuses)}. Open details.`;
  const title = describeExchangeStatuses(statuses);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="zf-mkt-trigger"
          aria-label={aria}
          title={title}
          aria-haspopup="dialog"
        >
          <span className="zf-mkt-seg" data-exchange="NSE" data-tone={nse.tone}>
            <i className="zf-mkt-dot" aria-hidden="true" />
            <span className="zf-mkt-exch">NSE</span>
            <span className="zf-mkt-status zf-mkt-status-full">{fullTriggerLabel(nse.label)}</span>
            <span className="zf-mkt-status zf-mkt-status-short" aria-hidden="true">{shortExchangeLabel(nse.label)}</span>
            <span className="zf-mkt-time">{nse.istTime} IST</span>
          </span>
          <span className="zf-mkt-sep" aria-hidden="true" />
          <span className="zf-mkt-seg" data-exchange="US" data-tone={usTone}>
            <i className="zf-mkt-dot" aria-hidden="true" />
            <span className="zf-mkt-exch">
              <span className="zf-mkt-exch-full">NYSE · NASDAQ</span>
              <span className="zf-mkt-exch-compact" aria-hidden="true">US</span>
            </span>
            <span className="zf-mkt-status zf-mkt-status-full">{fullTriggerLabel(usLabel)}</span>
            <span className="zf-mkt-status zf-mkt-status-short" aria-hidden="true">{shortExchangeLabel(usLabel)}</span>
          </span>
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={8}
        aria-label="Market status details"
        className="zf-mkt-panel p-0 overflow-hidden w-[min(384px,calc(100vw-24px))] max-h-[min(680px,var(--radix-popover-content-available-height))]"
      >
        <div className="zf-mkt-panel-head">
          <div className="zf-mkt-panel-heading">
            <p className="zf-mkt-panel-title">Market status</p>
            <p className="zf-mkt-panel-sub">Clock and exchange calendars only, never price feeds.</p>
          </div>
          <button type="button" className="zf-mkt-close" aria-label="Close market status" onClick={() => setOpen(false)}>
            <X aria-hidden="true" />
          </button>
        </div>
        <div className="zf-mkt-panel-body">
          {EXCHANGE_IDS.map((id) => (
            <ExchangeRow key={id} status={statuses[id]} now={now} />
          ))}
        </div>
        <p className="zf-mkt-panel-foot">
          Derived from the clock and checked-in calendars only. Extended hours are indicative; times are exchange-local with IST equivalents.
        </p>
      </PopoverContent>
    </Popover>
  );
}
