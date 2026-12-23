"use client";

import { useEffect, useState } from "react";

let count = 0;
const subs = new Set<(value: number) => void>();

export function setUnreadCount(value: number) {
  count = Math.max(0, value);
  subs.forEach((fn) => fn(count));
}

export function useUnreadCount() {
  const [value, setValue] = useState(count);
  useEffect(() => {
    subs.add(setValue);
    setValue(count);
    return () => {
      subs.delete(setValue);
    };
  }, []);
  return value;
}
