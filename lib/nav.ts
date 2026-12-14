import { Carrot, House, Map, Star, Store, type LucideIcon } from "lucide-react";

export type NavKey = "dashboard" | "states" | "commodities" | "markets" | "watchlist";
export type NavItem = { key: NavKey; href: string; icon: LucideIcon };

/** Titles come from messages.nav[key]. */
export const NAV_ITEMS: NavItem[] = [
  { key: "dashboard", href: "/", icon: House },
  { key: "states", href: "/states", icon: Map },
  { key: "commodities", href: "/commodities", icon: Carrot },
  { key: "markets", href: "/markets", icon: Store },
  { key: "watchlist", href: "/watchlist", icon: Star },
];
