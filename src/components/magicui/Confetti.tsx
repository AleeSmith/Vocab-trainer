"use client";

// Magic UI «Confetti»: yaxşı nəticədə bir dəfəlik konfetti. Kitabxana yalnız lazım olanda yüklənir
import { useEffect } from "react";

export default function Confetti() {
  useEffect(() => {
    let alive = true;
    import("canvas-confetti")
      .then(({ default: confetti }) => {
        if (alive) confetti({ particleCount: 120, spread: 80, origin: { y: 0.7 }, disableForReducedMotion: true });
      })
      .catch(() => {});
    return () => { alive = false; };
  }, []);
  return null;
}
