import { useRef } from "react";
import { Trash2 } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { AssistantComposer } from "./AssistantComposer";
import { AssistantThread } from "./AssistantThread";
import type { UseAssistantResult } from "./useAssistant";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  assistant: UseAssistantResult;
  suggestions?: readonly string[];
}

/**
 * The assistant panel.
 *
 * Built on the app's existing `Sheet` primitive so focus trapping, Escape,
 * scroll locking and the `aria-modal` semantics are the ones the rest of the
 * dashboard already uses — rather than a bespoke overlay that would need all of
 * that re-implemented (and would drift).
 */
export function AssistantPanel({ open, onOpenChange, assistant, suggestions }: Props) {
  const { messages, status, error, hydration, send, retry, clear, canSend } = assistant;
  const origin = useRef<HTMLElement | null>(null);
  const badge = hydration.degraded ? "Fallback" : "Read-only";

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        id="zf-assistant-panel"
        side="right"
        className="flex w-full flex-col gap-0 bg-background p-0 sm:w-[440px] sm:max-w-[440px]"
        style={{ height: "calc(100dvh - var(--local-warning, 0px))" }}
        aria-label="AssistZF"
        onOpenAutoFocus={() => {
          origin.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        }}
        onCloseAutoFocus={event => {
          const previous = origin.current;
          const target = previous?.isConnected && previous !== document.body
            ? previous : document.querySelector<HTMLElement>(".zf-assistant-trigger");
          if (target) {
            event.preventDefault();
            target.focus({ preventScroll: true });
          }
        }}
      >
        <header className="flex items-center gap-2.5 border-b border-border/70 px-4 py-3 pr-12">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path d="M2 13L5.5 4.5L10 9L12 6.5L14 13H2Z" fill="currentColor" />
            </svg>
          </div>
          <div className="min-w-0 flex-1">
            <SheetTitle className="text-base font-semibold leading-tight text-foreground">
              AssistZF
            </SheetTitle>
            <SheetDescription className="text-xs leading-snug text-muted-foreground">
              {hydration.degraded
                ? "AI unavailable · Read-only lookups"
                : "Read-only portfolio and market questions"}
            </SheetDescription>
          </div>
          <span className="shrink-0 rounded-full border border-border px-2 py-0.5 text-xs font-semibold  text-muted-foreground">
            {badge}
          </span>
          <button
            type="button"
            onClick={clear}
            disabled={messages.length === 0}
            aria-label="Clear conversation"
            title="Clear conversation"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40"
          >
            <Trash2 size={14} aria-hidden="true" />
          </button>
        </header>

        {error ? (
          <p
            role="alert"
            className="m-0 border-b border-destructive/25 bg-destructive/10 px-4 py-2 text-xs leading-relaxed text-destructive"
          >
            {error}
          </p>
        ) : null}

        <AssistantThread
          messages={messages}
          sending={status === "sending"}
          onSuggestion={send}
          onRetry={retry}
          suggestions={suggestions}
        />

        <AssistantComposer onSend={send} disabled={!canSend} sending={status === "sending"} />
      </SheetContent>
    </Sheet>
  );
}
