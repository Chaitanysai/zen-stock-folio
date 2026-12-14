/**
 * Symbol search for the header field.
 *
 * Queries our own `GET /api/search` rather than a provider: the browser cannot
 * reach Yahoo (no CORS) and hitting a provider directly would expose whatever
 * key we hold. Debounced, and every keystroke cancels the previous request.
 */

import { useId, useEffect, useRef, useState } from "react";
import { Search as SearchIcon } from "lucide-react";
import type { Market, SearchHit, SearchResponse } from "@/lib/market-data/types.ts";
import { searchSymbols } from "@/lib/market-data/client.ts";

export interface SymbolSearchProps {
  /** Called with the chosen hit. The caller decides what to do with it. */
  onSelect: (hit: SearchHit) => void;
  /** Listing market to search. Sent as `market=`; the route defaults to NSE. */
  market?: Market;
  placeholder?: string;
  /** Characters required before a request is sent. */
  minChars?: number;
  debounceMs?: number;
}

type SearchState =
  | { kind: "idle" }
  | { kind: "searching" }
  | { kind: "done"; response: SearchResponse }
  | { kind: "error"; message: string };

export function SymbolSearch({
  onSelect,
  market = "NSE",
  placeholder = "Search stocks…",
  minChars = 2,
  debounceMs = 300,
}: SymbolSearchProps) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<SearchState>({ kind: "idle" });
  const listId = useId();
  const [active, setActive] = useState(-1);
  const rootRef = useRef<HTMLDivElement>(null);

  // Close when focus moves outside, so the popover never traps the cursor.
  useEffect(() => {
    if (!open) return;
    const handler = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  useEffect(() => {
    setActive(-1);
    const trimmed = query.trim();
    if (trimmed.length < minChars) {
      setState({ kind: "idle" });
      return;
    }

    const controller = new AbortController();
    setState({ kind: "searching" });

    const timer = setTimeout(() => {
      void (async () => {
        try {
          const response = await searchSymbols(trimmed, { signal: controller.signal, limit: 12, market });
          if (!controller.signal.aborted) setState({ kind: "done", response });
        } catch (error) {
          if (controller.signal.aborted) return;
          if (error instanceof DOMException && error.name === "AbortError") return;
          setState({ kind: "error", message: error instanceof Error ? error.message : "Search failed." });
        }
      })();
    }, debounceMs);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, minChars, debounceMs, market]);

  const pick = (hit: SearchHit) => {
    onSelect(hit);
    setOpen(false);
    setQuery("");
    setState({ kind: "idle" });
  };

  const hits = state.kind === "done" ? state.response.hits : [];

  const expanded = open && query.trim().length >= minChars;
  useEffect(() => {
    if (expanded && active >= 0) document.getElementById(listId + active)?.scrollIntoView?.({ block: "nearest" });
  }, [active, expanded, listId]);

  return (
    <div className="ledger-symbols" ref={rootRef}>
      <div className="ledger-symbol-field">
        <SearchIcon size={17} aria-hidden="true" />
        <input
          aria-label={placeholder}
          placeholder={placeholder}
          value={query}
          onChange={(event) => { setQuery(event.target.value); setActive(-1); setOpen(true); }}
          onFocus={() => setOpen(true)}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing) return;
            if (event.key === "Escape") setOpen(false);
            if (!hits.length) return;
            if (event.key === "ArrowDown" || event.key === "ArrowUp") {
              event.preventDefault();
              setOpen(true);
              const down = event.key === "ArrowDown";
              setActive(i => i < 0 ? (down ? 0 : hits.length - 1) : (i + (down ? 1 : -1) + hits.length) % hits.length);
            }
            if (event.key === "Enter" && expanded) {
              event.preventDefault();
              pick(hits[active] ?? hits[0]);
            }
          }}
          role="combobox"
          aria-expanded={expanded}
          aria-controls={expanded ? listId : undefined}
          aria-activedescendant={expanded && hits[active] ? listId + active : undefined}
          aria-autocomplete="list"
        />
      </div>
      {!expanded && <p className="ledger-search-hint">Enter at least {minChars} characters to search {market}.</p>}
      <span className="sr-only" role="status" aria-live="polite">
        {expanded && state.kind === "done" && hits.length > 0
          ? `${hits.length} matching symbol${hits.length === 1 ? "" : "s"} available. Use arrow keys to choose.`
          : ""}
      </span>
      {expanded && (
        <div id={listId} role="listbox" aria-label="Matching symbols" className="ledger-results">
          {state.kind === "searching" && (
            <div role="status" className="ledger-feedback">
              Searching…
            </div>
          )}

          {state.kind === "error" && (
            <div role="alert" className="ledger-feedback">
              {state.message}
            </div>
          )}

          {state.kind === "done" && hits.length === 0 && (
            <div role="status" className="ledger-feedback">
              No match for “{state.response.query}”.
              {state.response.notes.length > 0 && (
                <div className="mt-1">{state.response.notes.join(" · ")}</div>
              )}
            </div>
          )}

          {hits.map((hit, index) => (
            <button
              key={`${hit.provider}:${hit.symbol}`}
              role="option"
              type="button" tabIndex={-1} id={listId + index}
              aria-selected={active === index}
              onClick={() => pick(hit)}
            >
              <div className="ledger-hit">
                <span className="font-mono font-semibold">
                  {hit.symbol}
                </span>
                <span className="text-xs text-muted-foreground">
                  {hit.exchange}{hit.instrumentType ? ` · ${hit.instrumentType}` : ""}
                </span>
              </div>
              <div className="mt-1 text-sm text-muted-foreground">
                {hit.name}
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default SymbolSearch;
