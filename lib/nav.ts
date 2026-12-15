import { Carrot, Globe, House, Map, Star, Store, type LucideIcon } from "lucide-react";

export type NavKey = "dashboard" | "states" | "commodities" | "markets" | "export" | "watchlist";
/** `desktopOnly` items are left out of the 5-tab mobile bar. */
export type NavItem = { key: NavKey; href: string; icon: LucideIcon; desktopOnly?: boolean };

/** Titles come from messages.nav[key]. */
export const NAV_ITEMS: NavItem[] = [
  { key: "dashboard", href: "/", icon: House },
  { key: "states", href: "/states", icon: Map, desktopOnly: true },
  { key: "commodities", href: "/commodities", icon: Carrot },
  { key: "markets", href: "/markets", icon: Store },
  { key: "export", href: "/export", icon: Globe },
  { key: "watchlist", href: "/watchlist", icon: Star },
];
