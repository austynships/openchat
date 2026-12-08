"use client";
import { useEffect, useRef, useState } from "react";

/** useState that is loaded from and saved to localStorage (after hydration). */
export function usePersistentState<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(initial);
  const loaded = useRef(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(key);
      if (raw !== null) {
        const parsed = JSON.parse(raw);
        // Merge objects so new settings fields get their defaults.
        setValue(
          initial && typeof initial === "object" && !Array.isArray(initial) ? { ...initial, ...parsed } : parsed,
        );
      }
    } catch {}
    loaded.current = true;
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps -- load once per key

  useEffect(() => {
    if (loaded.current) localStorage.setItem(key, JSON.stringify(value));
  }, [key, value]);

  return [value, setValue, loaded] as const;
}
