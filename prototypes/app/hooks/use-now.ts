"use client";

import { useSyncExternalStore } from "react";

// The current time, treated like any other outside data source: components subscribe to it
// instead of calling Date.now() while rendering, which would give a different answer on every render.
// Updates every 30 seconds, which is enough for a countdown measured in days and hours.
// Returns 0 on the server, meaning "time not known yet".

let now = 0;
let timer: ReturnType<typeof setInterval> | undefined;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!timer) {
    now = Date.now();
    timer = setInterval(() => {
      now = Date.now();
      listeners.forEach((notify) => notify());
    }, 30_000);
  }
  return () => {
    listeners.delete(listener);
    if (!listeners.size && timer) {
      clearInterval(timer);
      timer = undefined;
    }
  };
}

export function useNow(): number {
  return useSyncExternalStore(subscribe, () => now, () => 0);
}
