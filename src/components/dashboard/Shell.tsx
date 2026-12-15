import { useEffect, useState, type MouseEvent, type ReactNode } from "react";
import {
  Bell, ChevronDown, ChevronLeft, ChevronRight, HelpCircle, Info, LogOut, Menu, Moon, Pencil, Search, Sparkles, Sun,
} from "lucide-react";
import LogoMark from "@/components/LogoMark";
import AccentPicker from "@/components/AccentPicker";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import type { PriceAlert } from "@/data/sampleData";
import type { ThemeName } from "@/hooks/useThemeReveal";
import { inr } from "@/lib/dashboard/format";
import { NAV_GROUPS, navItem, type ActiveTab } from "./nav";
import { RefreshControl, type RefreshOutcome } from "./RefreshControl";

export type { ThemeName };

function Tip({ label, side = "bottom", children }: { label: string; side?: "bottom" | "right"; children: ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side={side}>{label}</TooltipContent>
    </Tooltip>
  );
}

// ─── Labeled, collapsible workspace sidebar ───────────────────────────────────
interface RailProps {
  tab: ActiveTab;
  onSelect: (id: ActiveTab) => void;
  onHelp: () => void;
  onSignOut: () => void;
}

export function Rail({ tab, onSelect, onHelp, onSignOut }: RailProps) {
  const [collapsed, setCollapsed] = useState(() => {
    try { return localStorage.getItem("zf-sidebar-collapsed") === "1"; }
    catch { return false; }
  });
  useEffect(() => {
    try { localStorage.setItem("zf-sidebar-collapsed", collapsed ? "1" : "0"); }
    catch { /* storage unavailable: keep the current in-memory preference */ }
  }, [collapsed]);
  return (
    <aside className="zf-rail zf-glass" aria-label="Workspace navigation" data-collapsed={collapsed}>
      <div className="zf-sidebar-brand">
        <button type="button" className="zf-sidebar-home" onClick={() => onSelect("overview")} aria-label="ZenFolio, go to overview">
          <span className="zf-brand-mark"><LogoMark size={32} /></span>
          <span className="zf-sidebar-brand-name">ZenFolio</span>
        </button>
        <button type="button" className="zf-sidebar-collapse" aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} aria-expanded={!collapsed} aria-controls="zf-rail-nav" onClick={() => setCollapsed((value) => !value)}>
          {collapsed ? <ChevronRight aria-hidden="true" /> : <ChevronLeft aria-hidden="true" />}
        </button>
      </div>
      <nav className="zf-rail-mid" id="zf-rail-nav" aria-label="Sections">
        {NAV_GROUPS.map((group) => {
          const groupId = `zf-rail-grp-${group.label.toLowerCase()}`;
          return (
            <div key={group.label} className="zf-rail-group" role="group" aria-labelledby={groupId}>
              <span id={groupId} className="zf-rail-group-label">{group.label}</span>
              {group.items.map(({ id, label, icon: Icon }) => (
                <Tip key={id} label={label} side="right">
                  <button type="button" className="zf-rbtn" aria-label={label}
                    aria-current={tab === id ? "page" : undefined} onClick={() => onSelect(id)}>
                    <Icon aria-hidden="true" /><span className="zf-rail-label">{label}</span>
                  </button>
                </Tip>
              ))}
            </div>
          );
        })}
      </nav>
      <div className="zf-rail-footer">
        <AccentPicker />
        <Tip label="Help and guide" side="right">
          <button type="button" className="zf-rbtn" aria-label="Help and guide" onClick={onHelp}>
            <HelpCircle aria-hidden="true" /><span className="zf-rail-label">Help and guide</span>
          </button>
        </Tip>
        <Tip label="Sign out" side="right">
          <button type="button" className="zf-rbtn zf-danger" aria-label="Sign out" onClick={onSignOut}>
            <LogOut aria-hidden="true" /><span className="zf-rail-label">Sign out</span>
          </button>
        </Tip>
      </div>
    </aside>
  );
}
// ─── Top bar ──────────────────────────────────────────────────────────────────
interface TopBarProps {
  tab: ActiveTab;
  onSelect: (id: ActiveTab) => void;
  onMenu: () => void;
  theme: ThemeName;
  onTheme: (theme: ThemeName, event: MouseEvent<HTMLElement>) => void;
  onAssistant: () => void;
  /** Whether the AssistZF drawer is open, so the trigger can report its own state. */
  assistantOpen: boolean;
  market: { isOpen: boolean; label: string; description: string; istTime: string };
  onRefresh: () => Promise<RefreshOutcome>;
  refreshing: boolean;
  /** Spoken to assistive tech through a polite live region. */
  refreshStatus: string;
  onSearch: () => void;
  triggeredAlerts: PriceAlert[];
  onDismissAlert: (id: string) => void;
  onManageAlerts: () => void;
  onInfo: () => void;
  userName: string;
  userEmail: string;
  onDisplayName: () => void;
  onSignOut: () => void;
}

export function TopBar(props: TopBarProps) {
  const { tab, onSelect, market, triggeredAlerts, onSearch } = props;
  const [bellOpen, setBellOpen] = useState(false);
  const count = triggeredAlerts.length;

  // ⌘K / Ctrl+K opens the same symbol search dialog as the search control.
  // Ignored while typing in a field, so it never steals a keystroke there.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== "k" || !(event.metaKey || event.ctrlKey)) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable='true']")) return;
      event.preventDefault();
      onSearch();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onSearch]);
  const searchShortcut = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent) ? "⌘K" : "Ctrl K";

  return (
    <header className="zf-top">
      <div className="zf-top-left">
        <button type="button" className="zf-iconbtn zf-menu-btn" aria-label="Open menu" aria-haspopup="dialog" onClick={props.onMenu}>
          <Menu aria-hidden="true" />
        </button>
        <button type="button" className="zf-brand" aria-label="ZenFolio, go to overview" onClick={() => onSelect("overview")}>
          <span className="zf-brand-mark"><LogoMark size={30} /></span>
          <span className="zf-brand-name">ZenFolio</span>
        </button>
        <span className="zf-section-context">{navItem(tab).label}</span>
      </div>

      <div className="zf-top-right">
        <div
          className="zf-market"
          data-open={market.isOpen}
          title={market.description}
          aria-label={`NSE ${market.label}, ${market.istTime} IST. ${market.description}`}
        >
          <i aria-hidden="true" />
          <span className="zf-market-exch">NSE</span>
          <span className="zf-market-text">{market.label}</span>
          <span className="zf-mono zf-market-time">{market.istTime} IST</span>
        </div>

        <div className="zf-top-group zf-top-data" role="group" aria-label="Market data and search">
          <RefreshControl busy={props.refreshing} onRefresh={props.onRefresh} />
          <span className="zf-sr-only" role="status" aria-live="polite">{props.refreshStatus}</span>


          <Tip label="Search symbols">
            <button
              type="button"
              className="zf-iconbtn zf-search-trigger"
              aria-label="Search symbols"
              aria-haspopup="dialog"
              aria-keyshortcuts="Control+K Meta+K"
              onClick={onSearch}
            >
              <Search aria-hidden="true" />
              <span className="zf-search-label">Search</span>
              <kbd className="zf-search-kbd" aria-hidden="true">{searchShortcut}</kbd>
            </button>
          </Tip>

          <Popover open={bellOpen} onOpenChange={setBellOpen}>
            <Tip label="Notifications">
              <PopoverTrigger asChild>
                <button type="button" className="zf-iconbtn" aria-label={count > 0 ? `Notifications, ${count} triggered` : "Notifications"}>
                  <Bell aria-hidden="true" />
                  {count > 0 && <span className="zf-dot" aria-hidden="true" />}
                </button>
              </PopoverTrigger>
            </Tip>
            <PopoverContent align="end" className="ledger-bell zf-pop w-80 p-3">
              <p className="zf-card-title" style={{ padding: "4px 6px 8px" }}>Triggered alerts</p>
              {count === 0 ? (
                <p className="zf-empty" style={{ padding: "12px 8px" }}>
                  Nothing has triggered. Alerts are checked while this app is open.
                </p>
              ) : (
                <ul className="zf-status-list" style={{ listStyle: "none", padding: 0, margin: 0 }}>
                  {triggeredAlerts.map((a) => (
                    <li key={a.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, padding: "6px" }}>
                      <span className="zf-num" style={{ fontWeight: 600, fontSize: 13 }}>
                        {a.ticker} {a.direction === "above" ? "≥" : a.direction === "below" ? "≤" : "in range"} {inr(a.targetPrice)}
                      </span>
                      <button type="button" className="zf-link" onClick={() => props.onDismissAlert(a.id)} aria-label={`Dismiss alert for ${a.ticker}`}>
                        Dismiss
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <div style={{ padding: "8px 6px 2px" }}>
                <button type="button" className="zf-link" onClick={() => { setBellOpen(false); props.onManageAlerts(); }}>
                  Manage alerts
                </button>
              </div>
            </PopoverContent>
          </Popover>

          <Tip label="Data and integrations">
            <button type="button" className="zf-iconbtn zf-hide-mobile" aria-label="Data and integrations" aria-haspopup="dialog" onClick={props.onInfo}>
              <Info aria-hidden="true" />
            </button>
          </Tip>
        </div>

        <div className="zf-top-group zf-top-actions" role="group" aria-label="Display and assistant">
          <div className="zf-theme-switch" role="group" aria-label="Theme">
            <Tip label="Light theme"><button type="button" className="zf-iconbtn zf-theme-control" aria-label="Light theme" aria-pressed={props.theme === "light"} onClick={(event) => props.onTheme("light", event)}><Sun aria-hidden="true" /></button></Tip>
            <Tip label="Dark theme"><button type="button" className="zf-iconbtn zf-theme-control" aria-label="Dark theme" aria-pressed={props.theme === "dark"} onClick={(event) => props.onTheme("dark", event)}><Moon aria-hidden="true" /></button></Tip>
          </div>
          <Tip label={props.assistantOpen ? "Close AssistZF" : "Open AssistZF"}><button type="button" className="zf-iconbtn zf-assistant-trigger" aria-label={props.assistantOpen ? "Close AssistZF" : "Open AssistZF"} aria-haspopup="dialog" aria-expanded={props.assistantOpen} aria-controls="zf-assistant-panel" aria-keyshortcuts="Control+J Meta+J" onClick={props.onAssistant}><Sparkles aria-hidden="true" /><span>AssistZF</span></button></Tip>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" className="zf-user" aria-label={`Account menu for ${props.userName}`}>
              <span className="zf-avatar" aria-hidden="true">{props.userName.slice(0, 1).toUpperCase()}</span>
              <span className="zf-user-text">
                <span className="zf-user-name">{props.userName}</span>
                <span className="zf-user-mail">{props.userEmail}</span>
              </span>
              <ChevronDown aria-hidden="true" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="zf-pop ledger-account w-64">
            <DropdownMenuLabel>
              <span className="zf-menu-head" style={{ padding: 0 }}>
                <b>{props.userName}</b>
                <span>{props.userEmail}</span>
              </span>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={props.onDisplayName}><Pencil className="h-4 w-4" aria-hidden="true" /> Display name</DropdownMenuItem>
            <DropdownMenuItem onSelect={props.onSignOut}><LogOut className="h-4 w-4" aria-hidden="true" /> Sign out</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}

// ─── Mobile menu (sheet) ──────────────────────────────────────────────────────
interface MobileMenuProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tab: ActiveTab;
  onSelect: (id: ActiveTab) => void;
  theme: ThemeName;
  onTheme: (theme: ThemeName, event: MouseEvent<HTMLElement>) => void;
  userName: string;
  userEmail: string;
  onDisplayName: () => void;
  onHelp: () => void;
  onInfo: () => void;
  onSignOut: () => void;
}

export function MobileMenu(p: MobileMenuProps) {
  const act = (fn: () => void) => () => { p.onOpenChange(false); fn(); };
  return (
    <Sheet open={p.open} onOpenChange={p.onOpenChange}>
      <SheetContent side="left" className="zf-sheet" overlayClassName="zf-sheet-scrim">
        <div className="zf-sheet-head">
          <SheetTitle className="zf-sheet-title">
            <span className="zf-sheet-mark" aria-hidden="true"><LogoMark size={28} /></span>
            ZenFolio
          </SheetTitle>
          <SheetDescription className="zf-sr-only">Navigate between sections, change theme or manage your account.</SheetDescription>
        </div>

        <div className="zf-sheet-prefs">
          <div className="zf-seg zf-sheet-theme" role="group" aria-label="Theme">
            <button type="button" aria-pressed={p.theme === "light"} onClick={(e) => p.onTheme("light", e)}>Light</button>
            <button type="button" aria-pressed={p.theme === "dark"} onClick={(e) => p.onTheme("dark", e)}>Dark</button>
          </div>

          <div className="zf-accent-row">
            <span className="zf-accent-row-label">Accent colour</span>
            <AccentPicker />
          </div>
        </div>

        <div className="zf-sheet-body">
          <nav aria-label="All sections">
            {NAV_GROUPS.map((group) => {
              const groupId = `zf-sheet-grp-${group.label.toLowerCase()}`;
              return (
                <div key={group.label} role="group" aria-labelledby={groupId}>
                  <p id={groupId} className="zf-sheet-group">{group.label}</p>
                  <ul className="zf-sheet-list">
                    {group.items.map(({ id, label, icon: Icon }) => (
                      <li key={id}>
                        <button type="button" className="zf-sheet-item" aria-current={p.tab === id ? "page" : undefined} onClick={act(() => p.onSelect(id))}>
                          <Icon aria-hidden="true" /> <span className="zf-sheet-label">{label}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </nav>

          <p className="zf-sheet-group">Account</p>
          <div className="zf-sheet-account">
            <b className="zf-sheet-account-name">{p.userName}</b>
            <span className="zf-sheet-account-email">{p.userEmail}</span>
          </div>
          <ul className="zf-sheet-list">
            <li><button type="button" className="zf-sheet-item" onClick={act(p.onDisplayName)}><Pencil aria-hidden="true" /> <span className="zf-sheet-label">Display name</span></button></li>
            <li><button type="button" className="zf-sheet-item" onClick={act(p.onInfo)}><Info aria-hidden="true" /> <span className="zf-sheet-label">Data and integrations</span></button></li>
            <li><button type="button" className="zf-sheet-item" onClick={act(p.onHelp)}><HelpCircle aria-hidden="true" /> <span className="zf-sheet-label">Help and guide</span></button></li>
            <li><button type="button" className="zf-sheet-item" onClick={act(p.onSignOut)}><LogOut aria-hidden="true" /> <span className="zf-sheet-label">Sign out</span></button></li>
          </ul>
        </div>
      </SheetContent>
    </Sheet>
  );
}
