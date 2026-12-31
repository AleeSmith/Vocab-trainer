"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Button from "@/components/Button";
import Confetti from "@/components/magicui/Confetti";
import ResultRing from "@/components/magicui/ResultRing";
import { Card, Page } from "@/app/Report";
import { buildOptions } from "@/app/questions";
import { baseWords, speak } from "@/lib/practice";
import { bumpDays } from "@/lib/days";
import { countDay } from "@/app/quiz/logic";
import { EMPTY_PROGRESS, readProgress, useProgressSync, writeProgress, type Progress } from "@/app/progress";
import { dayString, dueIds, memoryCounts, Rating, schedule, seed, type Card as ReviewCard, type Deck, type Grade } from "@/lib/spaced";

// Təkrar: FSRS ilə vaxtı çatmış sözlər
const GRADES: [Grade, string][] = [[Rating.Hard, "Çətin"], [Rating.Good, "Yaxşı"], [Rating.Easy, "Asan"]];
const GROUPS = ["Yeni", "1 həftəyədək", "1 ayadək", "1 aydan çox"];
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
  // answered: bu çağırış yeni cavabdır (gündəlik saya düşür)
  const save = (deck: Deck, answered = false) =>
    apply({
      ...progress,
      review: deck,
      ...(answered && { days: bumpDays(progress.days, dayString()), streak: countDay(progress.streak) }),
    });
  return <Session progress={progress} onDeck={save} />;
}

function Session({ progress, onDeck }: { progress: Progress; onDeck: (deck: Deck, answered?: boolean) => void }) {
  const today = dayString();
  const deck = seed(progress.review, progress.learned, today);
  const [queue, setQueue] = useState<number[]>(() => dueIds(deck, today).slice(0, 20));
  const [picked, setPicked] = useState<string | null>(null);
  const [done, setDone] = useState(0);
  const [right, setRight] = useState(0);
  const [before, setBefore] = useState<ReviewCard | null>(null); // cavabdan əvvəlki kart
  const [failed, setFailed] = useState<number[]>([]); // bu sessiyada səhv cavablananlar

  const word = queue.length ? baseWords.find((w) => w.id === queue[0]) : undefined;
  const options = useMemo(() => (word ? buildOptions(word, baseWords, "en2az") : []), [word]);

  const answer = (option: string) => {
    if (!word || picked !== null) return;
    const ok = option === word.az;
    setPicked(option);
    // Səhv sözün sessiya sonundakı təkrarı növbəti tarixi dəyişmir
    if (!failed.includes(word.id)) {
      // Cavab dərhal yazılır: düzgündürsə «Yaxşı» kimi
      setBefore(deck[word.id]);
      onDeck({ ...deck, [word.id]: schedule(deck[word.id], ok ? Rating.Good : Rating.Again, today).card }, true);
      if (!ok) setFailed((f) => [...f, word.id]);
    } else onDeck(deck, true);
    setDone((n) => n + 1);
    if (ok) setRight((n) => n + 1);
  };
  const next = () => {
    if (picked === null) return;
    // Səhv cavablanan söz bu sessiyanın sonunda bir daha gəlir
    setQueue((q) => (picked === word?.az ? q.slice(1) : [...q.slice(1), q[0]]));
    setPicked(null);
    setBefore(null);
  };
  // Başqa qiymət seçilsə, cavabdan əvvəlki kartdan yenidən hesablanır
  const rate = (grade: Grade) => {
    if (!word || !before) return;
    onDeck({ ...deck, [word.id]: schedule(before, grade, today).card });
    next();
  };

  const counts = memoryCounts(deck);
  const canRate = picked !== null && picked === word?.az && before !== null;
  return (
    <Page title="Təkrar">
      <Card title="Yadda qalma müddəti">
        <p className="text-sm text-neutral-500">Söz nə qədər yaxşı yadda qalırsa, bir o qədər gec soruşulur. Səhv cavablanan söz tezliklə qayıdır.</p>
        <ul className="grid grid-cols-2 gap-2 text-center text-sm sm:grid-cols-4">
          {counts.map((c, i) => <li key={GROUPS[i]} className="rounded-xl border border-neutral-800 p-2"><div className="text-lg font-semibold tabular-nums">{c}</div><div className="text-xs text-neutral-500">{GROUPS[i]}</div></li>)}
        </ul>
      </Card>
      {Object.keys(deck).length === 0 ? (
        <p className="notice">Hələ öyrənilmiş söz yoxdur. <Link href="/" className="font-semibold underline">Ana səhifədə</Link> sözləri öyrənin, sonra burada təkrar edin.</p>
      ) : !word ? (
        <>
          {done > 0 && <ResultRing percent={Math.round((right / done) * 100)} />}
          {done > 0 && right / done >= 0.8 && <Confetti />}
          <p role="status" className="notice">{done ? `Bitdi! ${right}/${done} doğru.` : "Bu gün təkrar ediləcək söz yoxdur. Sabah yenidən baxın."}</p>
        </>
      ) : (
        <Card title={`Qalıb: ${queue.length}`}>
          <div className="flex items-center gap-3">
            <p lang="en" className="text-3xl font-semibold">{word.en}</p>
            <Button variant="secondary" size="sm" onClick={() => speak(word.en)} aria-label="Dinlə">🔊</Button>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {options.map((o) => (
              <Button key={o} variant="secondary" size="lg" disabled={picked !== null}
                className={picked !== null && o === word.az ? "!border-2 !border-emerald-600 !bg-emerald-100 !opacity-100" : picked === o ? "!border-2 !border-rose-600 !bg-rose-100 !opacity-100" : ""}
                onClick={() => answer(o)}>{o}</Button>
            ))}
          </div>
          <div role="status" aria-live="polite" className="min-h-6 text-sm">
            {picked !== null && (picked === word.az ? "Düzdür ✓" : `Səhv. Doğru cavab: ${word.az}`)}
          </div>
          {canRate ? (
            <div className="grid grid-cols-3 gap-2" role="group" aria-label="Sözü nə qədər asan xatırladınız?">
              {GRADES.map(([grade, label]) => (
                <Button key={grade} variant={grade === Rating.Good ? "primary" : "secondary"} className="flex-col !gap-1.5 !px-1 !py-2.5" onClick={() => rate(grade)}>
                  <span>{label}</span>
                  <span className="text-xs font-normal">{schedule(before, grade, today).days} gün sonra</span>
                </Button>
              ))}
            </div>
          ) : (
            picked !== null && <Button onClick={next}>Növbəti</Button>
          )}
        </Card>
      )}
    </Page>
  );
}
