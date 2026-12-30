"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Button from "@/components/Button";
import { Card, Page } from "@/app/Report";
import { buildOptions } from "@/app/questions";
import { baseWords, speak } from "@/lib/practice";
import { EMPTY_PROGRESS, readProgress, useProgressSync, writeProgress, type Progress } from "@/app/progress";
import { boxCounts, dayString, dueIds, review, seed, type Deck } from "@/lib/leitner";

// Təkrar: Leitner qutuları ilə vaxtı çatmış sözlər
export default function ReviewPage() {
  const [progress, setProgress] = useState<Progress | null>(null);
  useEffect(() => {
    queueMicrotask(() => setProgress(readProgress()));
  }, []);
  const apply = (next: Progress) => {
    writeProgress(next);
    setProgress(next);
  };
  // Qonaqda sorğu rədd olunur və yalnız brauzerdəki nüsxə işləyir
  const { ready } = useProgressSync({ signedIn: progress !== null, paused: false, progress: progress ?? EMPTY_PROGRESS, apply });

  if (!progress || !ready) return <Page title="Təkrar"><p role="status" className="text-sm text-neutral-400">Yüklənir...</p></Page>;
  return <Session progress={progress} onDeck={(deck) => apply({ ...progress, review: deck })} />;
}

function Session({ progress, onDeck }: { progress: Progress; onDeck: (deck: Deck) => void }) {
  const today = dayString();
  const deck = seed(progress.review, progress.learned, today);
  const [queue, setQueue] = useState<number[]>(() => dueIds(deck, today).slice(0, 20));
  const [picked, setPicked] = useState<string | null>(null);
  const [done, setDone] = useState(0);
  const [right, setRight] = useState(0);

  const word = queue.length ? baseWords.find((w) => w.id === queue[0]) : undefined;
  const options = useMemo(() => (word ? buildOptions(word, baseWords, "en2az") : []), [word]);

  const answer = (option: string) => {
    if (!word || picked !== null) return;
    const ok = option === word.az;
    setPicked(option);
    onDeck({ ...deck, [word.id]: review(deck[word.id], ok, today) });
    setDone((n) => n + 1);
    if (ok) setRight((n) => n + 1);
  };
  const next = () => {
    if (picked === null) return;
    // Səhv cavablanan söz bu sessiyanın sonunda bir daha gəlir
    setQueue((q) => (picked === word?.az ? q.slice(1) : [...q.slice(1), q[0]]));
    setPicked(null);
  };

  const counts = boxCounts(deck);
  return (
    <Page title="Təkrar">
      <Card title="Qutular">
        <p className="text-sm text-neutral-500">Düzgün cavab sözü növbəti qutuya keçirir və təkrar arası uzanır (1, 2, 4, 8, 16 gün). Səhv cavab sözü 1-ci qutuya qaytarır.</p>
        <ul className="grid grid-cols-5 gap-2 text-center text-sm">
          {counts.map((c, i) => <li key={i} className="rounded-xl border border-neutral-800 p-2"><div className="text-lg font-semibold tabular-nums">{c}</div><div className="text-xs text-neutral-500">{i + 1}-ci qutu</div></li>)}
        </ul>
      </Card>
      {Object.keys(deck).length === 0 ? (
        <p className="notice">Hələ öyrənilmiş söz yoxdur. <Link href="/" className="font-semibold underline">Ana səhifədə</Link> sözləri öyrənin, sonra burada təkrar edin.</p>
      ) : !word ? (
        <p role="status" className="notice">{done ? `Bitdi! ${right}/${done} doğru.` : "Bu gün təkrar ediləcək söz yoxdur. Sabah yenidən baxın."}</p>
      ) : (
        <Card title={`Qalıb: ${queue.length}`}>
          <div className="flex items-center gap-3">
            <p lang="en" className="text-3xl font-semibold">{word.en}</p>
            <Button variant="secondary" size="sm" onClick={() => speak(word.en)} aria-label="Dinlə">🔊</Button>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {options.map((o) => (
              <Button key={o} variant="secondary" size="lg" disabled={picked !== null}
                className={picked !== null && o === word.az ? "!border-emerald-500 !bg-emerald-50" : picked === o ? "!border-rose-500 !bg-rose-50" : ""}
                onClick={() => answer(o)}>{o}</Button>
            ))}
          </div>
          <div role="status" aria-live="polite" className="min-h-6 text-sm">
            {picked !== null && (picked === word.az ? "Düzdür ✓" : `Səhv. Doğru cavab: ${word.az}`)}
          </div>
          {picked !== null && <Button onClick={next}>Növbəti</Button>}
        </Card>
      )}
    </Page>
  );
}
