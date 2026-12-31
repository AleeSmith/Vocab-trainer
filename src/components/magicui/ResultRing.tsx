"use client";

// Magic UI «Animated Circular Progress Bar»: nəticə faizi dolan dairə ilə (yalnız SVG və CSS)
import React, { useEffect, useState } from "react";

const LENGTH = 2 * Math.PI * 45;

export default function ResultRing({ percent }: { percent: number }) {
  const [shown, setShown] = useState(0);
  // Əvvəl 0 çəkilir ki, dolma görünsün
  useEffect(() => {
    const frame = requestAnimationFrame(() => setShown(percent));
    return () => cancelAnimationFrame(frame);
  }, [percent]);

  return (
    <div role="img" aria-label={`${percent}% doğru`} className="relative mx-auto size-32">
      <svg viewBox="0 0 100 100" fill="none" strokeWidth="10" className="size-full -rotate-90">
        <circle cx="50" cy="50" r="45" stroke="var(--line, #e2e8f0)" />
        <circle cx="50" cy="50" r="45" stroke="var(--accent)" strokeLinecap="round"
          strokeDasharray={`${(LENGTH * shown) / 100} ${LENGTH}`} opacity={shown ? 1 : 0}
          style={{ transition: "stroke-dasharray 1s ease" }} />
      </svg>
      <span className="absolute inset-0 grid place-items-center text-2xl font-semibold tabular-nums">{percent}%</span>
    </div>
  );
}
