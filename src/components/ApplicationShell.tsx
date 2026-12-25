import IssuerIcon from "./IssuerIcon";
import { useThemeSwitch } from "@/hooks/useThemeSwitch";
import * as Popover from "@radix-ui/react-popover";
import { useLayoutEffect, useEffect, useRef, useState, type ComponentProps } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import * as Menu from "@radix-ui/react-dropdown-menu";
import { MessageCircle, Search, ChevronDown, Moon, Sun, LogOut, Menu as MenuIcon, PanelLeft, X } from "lucide-react";
import { destinations, groups, railLabels, type Section } from "@/lib/sections";
import { getAllExchangeStatuses } from "@/lib/market/exchangeStatus";
import type { MarketStatus } from "@/lib/market/marketStatus";
import { useIsMobile } from "@/hooks/use-mobile";
import LogoMark from "./LogoMark";
import ThemeToggle from "./ThemeToggle";
import AccentPicker from "./AccentPicker";
import RefreshControl from "./RefreshControl";
import AddTransactionDialog from "./AddTransactionDialog";
import "@/styles/shell.css";

type Navigation = { active: Section; navigate: (id: Section) => void };
type Props = Navigation & ComponentProps<typeof AddTransactionDialog> & {
  market: MarketStatus;
  assistantOpen?: boolean;
  openAssistant?: () => void;
  symbols: {label:string; section:Section; market?:string; symbol:string}[];
  find: (section:Section, symbol:string)=>void;
  profile:()=>void;
  refresh: () => void | Promise<unknown>;
  /** In-flight state and last error of the price request behind `refresh`. */
  refreshing?: boolean;
  refreshError?: string | null;
  email: string;
  signOut: () => void;
};

function Brand() {
  return <div className="shell-brand"><LogoMark size={32} />ZenFolio</div>;
}

// Position one capsule per navigation surface. CSS retargets an in-flight
// transition from its current position, even on rapid history navigation.
function useSelection(active: Section, visible = true) {
  const ref = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const nav = ref.current;
    if (!nav) return;
    const update = () => {
      const button = nav.querySelector<HTMLElement>('[aria-current="page"]')
        ?? nav.querySelector<HTMLElement>('.shell-shortcut[data-selected]');
      if (!button || !button.offsetWidth) return;
      nav.style.setProperty("--pill-x", button.offsetLeft + "px");
      nav.style.setProperty("--pill-y", button.offsetTop + "px");
      nav.style.setProperty("--pill-width", button.offsetWidth + "px");
      nav.style.setProperty("--pill-height", button.offsetHeight + "px");
      nav.dataset.indicator = "ready";
    };
    update();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(update);
    observer.observe(nav);
    return () => observer.disconnect();
  }, [active, visible]);
  return ref;
}

function ExchangeHours() {
  const [statuses, setStatuses] = useState(() => getAllExchangeStatuses());
  useEffect(() => {
    const interval = window.setInterval(() => setStatuses(getAllExchangeStatuses()), 15000);
    return () => window.clearInterval(interval);
  }, []);
  return <div className="grid gap-3 text-sm" aria-label="Exchange hours">
    {Object.values(statuses).map(status => <div key={status.exchange}>
      <strong>{status.exchange} · {status.label}</strong>
      <p>{status.localTime} {status.zoneLabel} · {status.localDate}</p>
      {status.calendarCoverage !== "verified" && <p>Calendar {status.calendarCoverage}</p>}
    </div>)}
  </div>;
}

function Sections({ active, navigate }: Navigation) {
  return <nav ref={useSelection(active)} aria-label="Sections" className="shell-groups">
    {groups.map(group => <section key={group.label}>
      <h2>{group.label}</h2>
      {group.items.map(({ id, label, icon: Icon }) =>
        <button key={id} type="button" className="zf-nav-item" data-destination={id} onClick={() => navigate(id)}
          aria-current={active === id ? "page" : undefined}>
          <Icon size={18} aria-hidden />{label}
        </button>)}
    </section>)}
  </nav>;
}

function Drawer({ active, navigate, rail = false, compact = false }: Navigation & { rail?: boolean; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => setOpen(false), [active]);
  useEffect(() => {
    const button = trigger.current;
    if (!open || !rail || !button || typeof ResizeObserver === "undefined") return;
    // The expanded desktop sidebar hides the rail, but its portal stays mounted.
    const observer = new ResizeObserver(() => {
      if (!button.getClientRects().length) setOpen(false);
    });
    observer.observe(button);
    return () => observer.disconnect();
  }, [open, rail]);
  return <Dialog.Root open={open} onOpenChange={setOpen}>
    <Dialog.Trigger ref={trigger} className={rail ? "shell-shortcut" : "shell-icon"} aria-label={rail ? "More sections" : "Open navigation"}
      data-selected={rail && (compact ? !["overview","holdings","watchlist"].includes(active) : !railLabels[active])}>
      <MenuIcon size={18} aria-hidden />{rail && "Menu"}
    </Dialog.Trigger>
    <Dialog.Portal>
      <Dialog.Overlay className="shell-overlay" />
      <Dialog.Content className="shell-drawer" aria-describedby={undefined}
        onCloseAutoFocus={event => {
          if (trigger.current?.getClientRects().length) return;
          const current = document.querySelector<HTMLButtonElement>(".shell-sidebar .zf-nav-item[aria-current]");
          if (current?.getClientRects().length) {
            event.preventDefault();
            current.focus();
          }
        }}>
        <Dialog.Title className="sr-only">Navigation</Dialog.Title>
        <div className="shell-brand-row">
          <Brand />
          <Dialog.Close aria-label="Close navigation" className="shell-icon"><X size={18} /></Dialog.Close>
        </div>
        <Sections active={active} navigate={id => { setOpen(false); navigate(id); }} />
        <div className="p-4"><ExchangeHours /></div>
        <div className="shell-drawer-accent"><AccentPicker className="shell-icon" /><span aria-hidden>Accent colour</span></div>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}

function Sidebar(props: Navigation) {
  const [collapsed, setCollapsed] = useState(false);
  return <aside className="shell-sidebar" data-collapsed={collapsed}>
    <div className="shell-brand-row">
      <Brand />
      <button type="button" className="shell-icon" aria-expanded={!collapsed}
        aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} onClick={() => setCollapsed(!collapsed)}>
        <PanelLeft size={18} aria-hidden />
      </button>
    </div>
    <Sections {...props} />
    <nav ref={useSelection(props.active)} className="shell-rail" aria-label="Quick navigation">
      <span className="shell-mark"><LogoMark /><span className="sr-only">ZenFolio</span></span>
      {destinations.map(({ id, icon: Icon }) => railLabels[id] &&
        <button key={id} type="button" className="shell-shortcut" onClick={() => props.navigate(id)}
          aria-current={id === props.active ? "page" : undefined}>
          <Icon size={18} aria-hidden />{railLabels[id]}
        </button>)}
      <Drawer {...props} rail />
    </nav>
  </aside>;
}

function Account({ email, signOut, profile }: Pick<Props, "email" | "signOut" | "profile">) {
  const { dark, toggle } = useThemeSwitch();
  const mobile = useIsMobile();
  return <Menu.Root>
    <Menu.Trigger className="shell-icon shell-account" aria-label="Account menu">
      <span>{email[0]?.toUpperCase()}</span><ChevronDown size={16} aria-hidden />
    </Menu.Trigger>
    <Menu.Portal>
      <Menu.Content className="shell-popover" align="end" sideOffset={8} collisionPadding={12} aria-label="Account">
        <Menu.Label>Signed in as<strong>{email}</strong></Menu.Label>
        <Menu.Item onSelect={profile}>Account settings</Menu.Item>
        {mobile && <Menu.Item onSelect={toggle}>
          {dark ? <Sun size={18} /> : <Moon size={18} />} Switch to {dark ? "light" : "dark"} theme
        </Menu.Item>}
        <Menu.Item onSelect={signOut}><LogOut size={18} aria-hidden />Sign out</Menu.Item>
      </Menu.Content>
    </Menu.Portal>
  </Menu.Root>;
}

export default function ApplicationShell({ assistantOpen, openAssistant, active, navigate, symbols, find, profile, market, refresh, refreshing, refreshError, email, signOut, onAdd, triggerTarget }: Props) {
  const mobile = useIsMobile();
  const assistant = <button type="button" className="zf-assistant-trigger shell-icon" aria-label="AssistZF"
    aria-haspopup="dialog" aria-expanded={assistantOpen} aria-controls="zf-assistant-panel"
    title="Open AssistZF (Ctrl or ⌘ + J)" onClick={openAssistant}><MessageCircle size={18} aria-hidden />{mobile && "Assist"}</button>;
  const mobileNav = useSelection(active, mobile);
  const [search,setSearch]=useState(false)
  const [query,setQuery]=useState("")
  const [cursor,setCursor]=useState(0)
  const selected=useRef(false)
  const input=useRef<HTMLInputElement>(null)
  const trigger=useRef<HTMLButtonElement>(null)
  function changeSearch(open:boolean){
    if(open){
      selected.current=false
      setCursor(0)
      setQuery("")
    }
    setSearch(open)
  }
  useEffect(()=>{
    function shortcut(e:KeyboardEvent){
      if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k"&&!document.querySelector('[role="dialog"],[role="alertdialog"]')){
        e.preventDefault()
        if(input.current) input.current.focus()
        else changeSearch(true)
      }
    }
    window.addEventListener("keydown",shortcut)
    return ()=>window.removeEventListener("keydown",shortcut)
  },[])
  const results=[...symbols,...destinations.map(({id,label})=>({label,section:id,symbol:"",market:undefined}))]
    .filter(item=>item.label.toLowerCase().includes(query.trim().toLowerCase()))
  const index=Math.min(cursor,results.length-1)
  function choose(item:typeof results[number]){
    selected.current=true
    setSearch(false)
    find(item.section,item.symbol)
    if(item.section===active)document.getElementById("section-title")?.focus({preventScroll:true})
  }
  const title = destinations.find(item => item.id === active)!.label;
  return <>
    <a className="c2-skip" href="#portfolio-content" onClick={e=>{e.preventDefault();document.getElementById("portfolio-content")?.focus()}}>Skip to content</a>
    {!mobile && <Sidebar active={active} navigate={navigate} />}
    <header className="shell-header">
      {mobile && <Drawer active={active} navigate={navigate} />}
      <h1 tabIndex={-1} id="section-title" aria-label={title}>{active === "overview" ?
        <><span className="shell-long">Dashboard</span><span className="shell-short">Home</span></> : title}</h1>
      <Popover.Root open={search} onOpenChange={changeSearch} modal={false}>
        <Popover.Trigger ref={trigger} className="c2-search" aria-label="Search portfolio">
          <Search size={16}/><span>Find symbol · Ctrl K</span>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content className="symbol-panel" side="bottom" align="end" sideOffset={14}
            collisionPadding={12} aria-label="Search portfolio"
            onOpenAutoFocus={e=>{e.preventDefault();input.current?.focus({preventScroll:true})}}
            onCloseAutoFocus={e=>{
              if(selected.current)e.preventDefault()
            }}
            onEscapeKeyDown={()=>trigger.current?.focus({preventScroll:true})}>
            <div className="symbol-field">
              <Search size={18} aria-hidden/>
              <input ref={input} role="combobox" aria-expanded={search} aria-controls="symbol-results"
                aria-autocomplete="list" aria-activedescendant={index>=0?"symbol-"+index:undefined}
                aria-label="Symbol or section" placeholder={mobile?"Find symbol or page":"Symbol, company or section"} value={query}
                onChange={e=>{setQuery(e.target.value);setCursor(0);document.getElementById("symbol-results")?.scrollTo(0,0)}}
                onKeyDown={e=>{
                  if(e.nativeEvent.isComposing)return
                  if(e.key==="Enter"&&index>=0){e.preventDefault();choose(results[index])}
                  if(results.length&&(e.key==="ArrowDown"||e.key==="ArrowUp")){
                    e.preventDefault()
                    const next=(index+(e.key==="ArrowDown"?1:-1)+results.length)%results.length
                    setCursor(next)
                    document.getElementById("symbol-"+next)?.scrollIntoView({block:"nearest"})
                  }
                }}/>
              <Popover.Close aria-label="Close search"><X size={17}/></Popover.Close>
            </div>
            {!results.length&&<p role="status">No matches</p>}
            <div role="listbox" id="symbol-results" aria-label="Portfolio results">
              {results.map((item,i)=>{
                const group=item.symbol?item.section==="holdings"?"Holdings":"Watchlist":"Destinations"
                const prev=results[i-1]
                return <div key={i} role="presentation">
                  {(!prev||!!prev.symbol!==!!item.symbol||(item.symbol&&prev.section!==item.section))&&
                    <div className="symbol-group" aria-hidden>{group}</div>}
                  <button type="button" id={"symbol-"+i} role="option" tabIndex={-1}
                    aria-selected={index===i} onClick={()=>choose(item)}>
                    {item.symbol && <IssuerIcon ticker={item.symbol} market={item.market} />}{item.symbol?item.label.replace(/ · (Holdings|Watchlist)$/,""):item.label}
                  </button>
                </div>
              })}
            </div>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
      <Popover.Root>
        <Popover.Trigger className="shell-market" title={market.description} data-open={market.isOpen}
          aria-label={"Exchange hours for NSE, NYSE and NASDAQ. " + market.description}>
        NSE {market.isOpen ? "open" : market.label.toLowerCase().replace("market ", "")}
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content className="shell-popover" sideOffset={8} collisionPadding={12} aria-label="Exchange hours">
            <ExchangeHours />
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
      <RefreshControl refresh={refresh} loading={refreshing ?? false} error={refreshError ?? null} />
      {!mobile && assistant}
      {!mobile && <AccentPicker />}
      <ThemeToggle />
      <Account email={email} signOut={signOut} profile={profile} />
      <AddTransactionDialog onAdd={onAdd} triggerTarget={mobile ? triggerTarget : null} />
    </header>
    {mobile&&<nav ref={mobileNav} className="c2-mobile" aria-label="Quick navigation">{destinations.filter(d=>["overview","holdings","watchlist"].includes(d.id)).map(({id,icon:Icon,label})=><button key={id} aria-current={active===id?"page":undefined} onClick={()=>navigate(id)}><Icon size={18}/>{id==="overview"?"Home":id==="watchlist"?"Watch":label}</button>)}{assistant}<Drawer active={active} navigate={navigate} rail compact/></nav>}
  </>;
}
