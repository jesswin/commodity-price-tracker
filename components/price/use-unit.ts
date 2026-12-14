"use client";

import { useSyncExternalStore } from "react";
import { UNITS, type Unit } from "@/lib/units";

const KEY = "mandi:unit";
const listeners = new Set<() => void>();

function read(): Unit {
  const v = typeof window !== "undefined" ? window.localStorage.getItem(KEY) : null;
  return v && v in UNITS ? (v as Unit) : "quintal";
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

export function setUnit(u: Unit) {
  window.localStorage.setItem(KEY, u);
  listeners.forEach((l) => l());
}

/** Global price unit, persisted in localStorage. Server render always uses quintal. */
export function useUnit(): Unit {
  return useSyncExternalStore(subscribe, read, () => "quintal");
}
