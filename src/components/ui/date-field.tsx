import * as React from "react";
import { Calendar as CalendarIcon, X } from "lucide-react";

import { cn } from "@/lib/utils";
import { parseIsoDate, toIsoDate } from "@/lib/isoDate";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

/**
 * Date field: a typed `YYYY-MM-DD` input with a calendar popover beside it.
 *
 * The value is always an ISO `YYYY-MM-DD` string, or `""` for unset. Typing is
 * the primary path so the field works by keyboard, at 200% zoom and with
 * assistive tech; the calendar is a shortcut. A partly typed or impossible date
 * is marked invalid and does not change the value.
 *
 * Restored from the historical `date-field.tsx`; the parsing helpers now live in
 * `@/lib/isoDate` so this module exports only components.
 */

const describe = (date: Date): string =>
  date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });

export interface DateFieldProps {
  /** ISO `YYYY-MM-DD`, or `""`. */
  value: string;
  /** Receives an ISO `YYYY-MM-DD` string, or `""` when cleared. */
  onChange: (value: string) => void;
  /** Visible label text; also names the calendar and clear buttons. */
  label: string;
  id?: string;
  disabled?: boolean;
  /** Inclusive bounds. Days outside them are not selectable. */
  fromDate?: Date;
  toDate?: Date;
  className?: string;
}

function DateField({ value, onChange, label, id, disabled, fromDate, toDate, className }: DateFieldProps) {
  const autoId = React.useId();
  const inputId = id ?? `${autoId}-date`;
  const hintId = `${inputId}-hint`;
  const [open, setOpen] = React.useState(false);
  const [draft, setDraft] = React.useState(value);
  const [synced, setSynced] = React.useState(value);
  const selected = parseIsoDate(value);

  // Follow external changes (calendar pick, "clear filters") without an effect.
  if (value !== synced) {
    setSynced(value);
    setDraft(value);
  }

  const invalid = draft.trim() !== "" && !parseIsoDate(draft);

  const disabledDays = React.useMemo(() => {
    const matchers: Array<{ before: Date } | { after: Date }> = [];
    if (fromDate) matchers.push({ before: fromDate });
    if (toDate) matchers.push({ after: toDate });
    return matchers.length ? matchers : undefined;
  }, [fromDate, toDate]);

  const commit = (text: string) => {
    setDraft(text);
    if (text.trim() === "") {
      if (value !== "") onChange("");
      return;
    }
    const parsed = parseIsoDate(text);
    if (parsed) {
      const iso = toIsoDate(parsed);
      if (iso !== value) onChange(iso);
    }
  };

  return (
    <div className={cn("zf-date-field", className)} data-invalid={invalid || undefined}>
      <label htmlFor={inputId} className="zf-history-label">{label}</label>
      <div className="zf-date-field-row">
        <input
          id={inputId}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          placeholder="YYYY-MM-DD"
          className="zf-history-input"
          value={draft}
          disabled={disabled}
          aria-invalid={invalid || undefined}
          aria-describedby={hintId}
          onChange={(event) => commit(event.target.value)}
        />
        {selected && !disabled && (
          <button type="button" className="zf-date-field-icon" aria-label={`Clear ${label}`} onClick={() => commit("")}>
            <X aria-hidden="true" />
          </button>
        )}
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <button type="button" className="zf-date-field-icon" aria-label={`Choose ${label} from calendar`} disabled={disabled}>
              <CalendarIcon aria-hidden="true" />
            </button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-auto p-0">
            <Calendar
              mode="single"
              selected={selected}
              defaultMonth={selected ?? toDate ?? new Date()}
              disabled={disabledDays}
              onSelect={(date) => {
                if (!date) return;
                onChange(toIsoDate(date));
                setOpen(false);
              }}
              initialFocus
            />
          </PopoverContent>
        </Popover>
      </div>
      <span id={hintId} className={invalid ? "zf-date-field-hint is-error" : "zf-sr-only"}>
        {invalid ? "Enter a real date as YYYY-MM-DD." : selected ? describe(selected) : "Format YYYY-MM-DD"}
      </span>
    </div>
  );
}

export { DateField };
