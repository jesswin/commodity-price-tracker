import { LayoutDashboard, Map, Wheat, Store, Star, type LucideIcon } from "lucide-react";

export type NavItem = { title: string; href: string; icon: LucideIcon };

export const NAV_ITEMS: NavItem[] = [
  { title: "Dashboard", href: "/", icon: LayoutDashboard },
  { title: "States", href: "/states", icon: Map },
  { title: "Commodities", href: "/commodities", icon: Wheat },
  { title: "Markets", href: "/markets", icon: Store },
  { title: "Watchlist", href: "/watchlist", icon: Star },
];

export const SITE_NAME = "Mandi Bhav";
