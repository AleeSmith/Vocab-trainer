"use client";

import React, { useEffect, useState } from "react";
import Button from "@/components/Button";
import { Card, Page } from "@/app/Report";
import { practicePool, useLearnedIds } from "@/lib/practice";
import { isMatch, makeRound, type Tile } from "@/lib/matching";

// Cüt tap: ingiliscə sözü Azərbaycan qarşılığı ilə əlaşdır
export default function MatchPage() {
  const learned = useLearnedIds();
  if (learned === null) return <Page title="Cüt tap"><p role="status" className="text-sm text-neutral-400">Yüklənir...</p></Page>;
  return <Game learned={learned} />;
}

function Game({ learned }: { learned: number[] }) {
  const [round, setRound] = useState(() => makeRound(practicePool(learned, 6).words, 6));
  const [left, setLeft] = useState<Tile | null>(null);
  const [matched, setMatched] = useState<number[]>([]);
  const [wrong, setWrong] = useState<{ l: Tile; r: Tile } | null>(null);
  const [mistakes, setMistakes] = useState(0);
  const padded = practicePool(learned, 6).padded;
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [best, setBest] = useState<number | null>(null);
  useEffect(() => {
    queueMicrotask(() => setBest(Number(localStorage.getItem("vocab_match_best")) || null));
  }, []);
  const done = matched.length === round.pairs.length && round.pairs.length > 0;
  useEffect(() => {
    if (startedAt === null || done) return;
    const timer = setInterval(() => setSeconds((performance.now() - startedAt) / 1000), 100);
    return () => clearInterval(timer);
  }, [startedAt, done]);

  const again = () => {
    setRound(makeRound(practicePool(learned, 6).words, 6));
    setLeft(null); setMatched([]); setWrong(null); setMistakes(0); setStartedAt(null); setSeconds(0);
  };
  // now: hadisənin vaxtı (performance.now() ilə eyni şkala)
  const pickRight = (r: Tile, now: number) => {
    if (!left) return;
    if (isMatch(left, r)) {
      setMatched((m) => [...m, r.id]);
      setWrong(null);
      if (startedAt !== null && matched.length + 1 === round.pairs.length) {
        // Hər səhv 2 saniyə cərimədir
        const time = Math.round(((now - startedAt) / 1000 + mistakes * 2) * 10) / 10;
        setSeconds(time);
        if (best === null || time < best) {
          setBest(time);
          localStorage.setItem("vocab_match_best", String(time));
        }
      }
    } else {
      setWrong({ l: left, r });
      setMistakes((n) => n + 1);
    }
    setLeft(null);
  };
  const finished = round.pairs.length > 0 && matched.length === round.pairs.length;
  const cls = (picked: boolean, bad: boolean) =>
    `${picked ? "!border-blue-600 !bg-blue-50" : ""} ${bad ? "!border-rose-500 !bg-rose-50 anim-bad" : ""}`;

  return (
    <Page title="Cüt tap">
      {padded && <p className="notice">Hələ az söz öyrənmisiniz, ona görə ümumi sözlərdən də əlavə edildi.</p>}
      <Card title={`Tapıldı: ${matched.length}/${round.pairs.length} · səhv: ${mistakes} · ⏱ ${seconds.toFixed(1)} san${best ? ` · rekord ${best} san` : ""}`}>
        <p className="text-sm text-neutral-500">Əvvəl solda ingiliscə sözü, sonra sağda onun Azərbaycan qarşılığını seçin.</p>
        <div className="grid grid-cols-2 gap-3">
          <ul className="space-y-2">{round.left.map((t) => (
            <li key={t.id}><Button variant="secondary" className={`w-full ${cls(left?.id === t.id, wrong?.l.id === t.id)}`}
              disabled={matched.includes(t.id)} aria-pressed={left?.id === t.id} onClick={(e) => { setWrong(null); setLeft(t); const now = e.timeStamp; setStartedAt((v) => v ?? now); }}>{t.text}</Button></li>
          ))}</ul>
          <ul className="space-y-2">{round.right.map((t) => (
            <li key={t.id}><Button variant="secondary" className={`w-full ${cls(false, wrong?.r.id === t.id)}`}
              disabled={matched.includes(t.id) || !left} onClick={(e) => pickRight(t, e.timeStamp)}>{t.text}</Button></li>
          ))}</ul>
        </div>
        <div role="status" aria-live="polite" className="min-h-6 text-sm">
          {wrong && "Uyğun gəlmir, yenidən cəhd edin."}
          {finished && `Əla! Vaxt: ${seconds.toFixed(1)} san (${mistakes} səhv, hər biri +2 san).${seconds === best ? " Yeni rekord! 🏆" : ""}`}
        </div>
        {finished && <Button onClick={again}>Yeni oyun</Button>}
      </Card>
    </Page>
  );
}
