import { Check, Palette } from "lucide-react";
import * as Popover from "@radix-ui/react-popover";
import { useAccent } from "@/hooks/useAccent";
import { ACCENT_PRESETS, accentHex } from "@/lib/theme/accent";

/**
 * Six accent presets on the C2 primary token. Gains and losses keep their own
 * colours whichever accent is chosen; the note in the panel says so.
 */
export default function AccentPicker({ className = "shell-icon" }: { className?: string }) {
  const { accent, setAccent } = useAccent();
  const active = ACCENT_PRESETS.find((p) => p.id === accent) ?? ACCENT_PRESETS[3];

  return (
    <Popover.Root>
      <Popover.Trigger className={className} aria-label={`Accent colour: ${active.label}`} title="Accent colour">
        <Palette size={18} aria-hidden />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content className="shell-popover c2-accent" side="bottom" align="end" sideOffset={10} collisionPadding={12} aria-label="Accent colour">
          <p className="c2-accent-title" id="c2-accent-title">Accent colour</p>
          <div className="c2-accent-grid" role="radiogroup" aria-labelledby="c2-accent-title">
            {ACCENT_PRESETS.map((preset) => {
              const checked = preset.id === accent;
              return (
                <button
                  key={preset.id}
                  type="button"
                  role="radio"
                  aria-checked={checked}
                  className="c2-accent-option"
                  onClick={() => setAccent(preset.id)}
                  onKeyDown={(event) => {
                    if (!["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp"].includes(event.key)) return;
                    event.preventDefault();
                    const index = ACCENT_PRESETS.findIndex((p) => p.id === preset.id);
                    const step = event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : -1;
                    const next = ACCENT_PRESETS[(index + step + ACCENT_PRESETS.length) % ACCENT_PRESETS.length];
                    setAccent(next.id);
                    (event.currentTarget.parentElement?.querySelector(`[data-id="${next.id}"]`) as HTMLElement | null)?.focus();
                  }}
                  tabIndex={checked ? 0 : -1}
                  data-id={preset.id}
                >
                  <span
                    className="c2-accent-swatch"
                    aria-hidden
                    style={{ "--swatch-light": accentHex(preset, "light"), "--swatch-dark": accentHex(preset, "dark") } as React.CSSProperties}
                  >
                    {checked && <Check size={14} />}
                  </span>
                  {preset.label}
                </button>
              );
            })}
          </div>
          <p className="c2-accent-note">Gains and losses keep their green and red in every accent.</p>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
