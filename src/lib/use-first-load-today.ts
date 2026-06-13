"use client";

import { useEffect, useRef, useState } from "react";

const KEY_PREFIX = "taskstack:firstLoad:";

/**
 * Returns `true` only the first time it runs on a given calendar day (per
 * browser, tracked in localStorage). Subsequent loads the same day return
 * `false`. Used to play a dramatic "first login of the day" reveal once.
 */
export function useFirstLoadToday(): boolean {
  const [first, setFirst] = useState(false);
  const checked = useRef(false);

  useEffect(() => {
    if (checked.current) return;
    checked.current = true;
    try {
      const today = new Date().toISOString().split("T")[0];
      const key = `${KEY_PREFIX}${today}`;
      if (!localStorage.getItem(key)) {
        localStorage.setItem(key, "1");
        setFirst(true);
      }
    } catch {
      // localStorage unavailable — skip the dramatic reveal silently.
    }
  }, []);

  return first;
}
