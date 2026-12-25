import {
  Activity, BarChart3, Bell, BookOpen, Brain, CalendarRange, Download, Eye, History, Link2,
  LayoutDashboard, Newspaper, PieChart, ScrollText, Wallet,
} from "lucide-react";

export const groups = [
  { label: "Portfolio", items: [
    { id: "overview", label: "Dashboard", icon: LayoutDashboard },
    { id: "holdings", label: "Holdings", icon: Wallet },
    { id: "trades", label: "Trades", icon: ScrollText },
    { id: "history", label: "History", icon: History },
    { id: "journal", label: "Journal", icon: BookOpen },
  ] },
  { label: "Analysis", items: [
    { id: "charts", label: "Charts", icon: BarChart3 },
    { id: "sector", label: "Sectors", icon: PieChart },
    { id: "analytics", label: "Performance", icon: Activity },
    { id: "calendar", label: "Market Calendar", icon: CalendarRange },
  ] },
  { label: "Tools", items: [
    { id: "watchlist", label: "Watchlist", icon: Eye },
    { id: "alerts", label: "Alerts", icon: Bell },
    { id: "news", label: "News Feed", icon: Newspaper },
    { id: "ai", label: "AI Insights", icon: Brain },
    { id: "brokers", label: "Brokers", icon: Link2 },
    { id: "export", label: "Export", icon: Download },
  ] },
] as const;

type Destination = typeof groups[number]["items"][number];
export type Section = Destination["id"];
export type TradeTab = "equity" | "fno";
export const destinations = groups.flatMap<Destination>(group => group.items);
export const railLabels: Partial<Record<Section, string>> = {
  overview: "Home", holdings: "Holdings", trades: "Trades",
  charts: "Charts", watchlist: "Watch", alerts: "Alerts",
};

const oldSections = new Map<string, Section>([
  ["portfolio", "holdings"], ["sectors", "sector"], ["performance", "analytics"],
  ["market-calendar", "calendar"], ["insights", "ai"],
]);

export function legacySection(slug: string): Section | undefined {
  return oldSections.get(slug) ?? destinations.find(item => item.id === slug)?.id;
}

export function readSection(params: URLSearchParams) {
  const callback = ["connected", "error"].includes(params.get("broker") ?? "");
  const section = destinations.find(item => item.id === (callback ? "brokers" : params.get("section"))) ?? destinations[0];
  const subtab: TradeTab = section.id === "trades" && params.get("subtab") === "fno" ? "fno" : "equity";
  return { section, subtab };
}

export function sectionParams(current: URLSearchParams, id: Section, subtab?: TradeTab) {
  const params = new URLSearchParams(current);
  if (params.has("broker")) for (const key of ["broker", "provider", "code", "connection"]) params.delete(key);
  params.set("section", id);
  params.delete("subtab");
  if (id === "trades" && subtab) params.set("subtab", subtab);
  return params;
}
