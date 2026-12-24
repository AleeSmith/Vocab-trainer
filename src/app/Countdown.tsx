"use client";

import { useEffect, useRef, useState } from "react";

const TICK_MS = 100;

type Props = {
  ms: number;
  onDone: () => void;
  showBar?: boolean;
};

// Vaxt bitəndə onDone çağırılır. Tab gizli olanda saymır.
// Yenidən başlatmaq üçün komponentə yeni `key` verilir.
export default function Countdown({ ms, onDone, showBar = false }: Props) {
  const [left, setLeft] = useState(ms);
  const onDoneRef = useRef(onDone);

  useEffect(() => {
    onDoneRef.current = onDone;
  });

  useEffect(() => {
    let remaining = ms;
    let last = Date.now();
    const timer = setInterval(() => {
      const now = Date.now();
      if (document.visibilityState === "visible") remaining -= now - last;
      last = now;
      setLeft(Math.max(remaining, 0));
      if (remaining <= 0) {
        clearInterval(timer);
        onDoneRef.current();
      }
    }, TICK_MS);
    return () => clearInterval(timer);
  }, [ms]);

  if (!showBar) return null;

  const urgent = left <= 3000;
  return (
    <div role="timer" className="flex items-center gap-3">
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-neutral-900">
        <div
          className={`h-full rounded-full ${urgent ? "bg-rose-500" : "bg-amber-400"}`}
          style={{ width: `${(left / ms) * 100}%` }}
        />
      </div>
      <span className={`w-5 text-right text-sm tabular-nums ${urgent ? "text-rose-400" : "text-neutral-400"}`}>
        {Math.ceil(left / 1000)}
      </span>
    </div>
  );
}
