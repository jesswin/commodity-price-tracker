"use client";

import { useSyncExternalStore } from "react";
import type { WatchKey } from "./queries-types";

export type WatchItem = WatchKey & { marketName: string; commodityName: string; place: string };

const KEY = "mandi:watchlist";
const listeners = new Set<() => void>();
const EMPTY: WatchItem[] = [];
let cache: { raw: string | null; items: WatchItem[] } = { raw: null, items: EMPTY };

function read(): WatchItem[] {
  const raw = localStorage.getItem(KEY);
  if (raw !== cache.raw) {
    try {
      const parsed = JSON.parse(raw ?? "[]");
      cache = { raw, items: Array.isArray(parsed) ? parsed : EMPTY };
    } catch {
      cache = { raw, items: EMPTY };
    }
  }
  return cache.items;
}

function write(items: WatchItem[]) {
  localStorage.setItem(KEY, JSON.stringify(items));
  listeners.forEach((l) => l());
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => e.key === KEY && cb();
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

export const watchId = (k: WatchKey) => `${k.state}/${k.district}/${k.market}/${k.commodity}`;

export function useWatchlist() {
  const items = useSyncExternalStore(subscribe, read, () => EMPTY);
  const has = (k: WatchKey) => items.some((i) => watchId(i) === watchId(k));
  const toggle = (item: WatchItem) => {
    const cur = read();
    write(has(item) ? cur.filter((i) => watchId(i) !== watchId(item)) : [...cur, item].slice(-100));
  };
  const remove = (k: WatchKey) => write(read().filter((i) => watchId(i) !== watchId(k)));
  return { items, has, toggle, remove };
}
