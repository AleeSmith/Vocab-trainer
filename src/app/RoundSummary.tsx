"use client";

// Dövrənin nəticəsi: 50 söz və ya müəllim dəstəsinin bütün sözləri (deckSize)
import React from "react";
import Button from "@/components/Button";
import Confetti from "@/components/magicui/Confetti";
import ResultRing from "@/components/magicui/ResultRing";
import { speak } from "@/lib/practice";
import { DAILY_GOAL, type Daily } from "@/lib/daily";

type Word = { id: number; en: string; az: string };

export default function RoundSummary({ daily, deckSize, words, onMore, onHome }: { daily: Daily; deckSize?: number; words: Word[]; onMore: () => void; onHome: () => void }) {
  // Hədəfin bir hissəsi başqa məşqdə tamamlana bilər, ona görə faiz testdəki cavablardan hesablanır
  const seen = daily.seen ?? DAILY_GOAL;
  const percent = Math.round((daily.right / seen) * 100);
  const wrong = words.filter((w) => daily.wrong.includes(w.id));
  return (
    <section aria-label="Dövrənin nəticəsi" className="card space-y-3 text-center">
      <h2 className="text-lg font-semibold">{deckSize ?? DAILY_GOAL} söz tamamlandı 🎉</h2>
      <ResultRing percent={percent} />
      {percent >= 80 && <Confetti />}
      <p className="tabular-nums">{daily.right} doğru · {seen - daily.right} səhv</p>
      <p className="text-sm text-neutral-500">Bu gün cəmi {daily.total} söz.</p>
      {wrong.length > 0 && (
        <ul className="space-y-1 text-left text-sm">
          {wrong.map((w) => (
            <li key={w.id} className="flex items-center justify-between gap-2">
              <span><span lang="en" className="font-semibold">{w.en}</span> — {w.az}</span>
              <Button variant="secondary" size="sm" aria-label={`${w.en} sözünü dinlə`} onClick={() => speak(w.en)}>🔊</Button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex justify-center gap-2">
        <Button onClick={onMore}>{deckSize ? "Yenidən" : `Daha ${DAILY_GOAL} söz`}</Button>
        <Button variant="secondary" onClick={onHome}>Ana səhifə</Button>
      </div>
    </section>
  );
}
