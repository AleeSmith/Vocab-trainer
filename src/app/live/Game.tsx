"use client";

// Canlı oyunun ortaq ekranı: aparıcı mərhələləri keçirir, oyunçu cavablayır
import React, { useCallback, useEffect, useState } from "react";
import Button from "@/components/Button";

type State = {
  state: "lobby" | "question" | "reveal" | "ended";
  current: number;
  total: number;
  host: boolean;
  pin: string;
  left: number | null;
  question: { q: string; options: string[] } | null;
  answer: string | null;
  answered: boolean;
  gained: number | null;
  answeredCount: number;
  players: number;
  names: string[] | null;
  score: number | null;
  place: number | null;
  board: { name: string; score: number }[] | null;
};

export const post = (body: Record<string, unknown>) =>
  fetch("/api/game", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);

export default function Game({ id, onExit }: { id: string; onExit: () => void }) {
  const [s, setS] = useState<State | null>(null);
  const [gone, setGone] = useState(false);
  const [chosen, setChosen] = useState<{ q: number; answer: string } | null>(null);

  const load = useCallback(async () => {
    const res = await fetch(`/api/game?id=${id}`).catch(() => null);
    if (res?.ok) setS((await res.json()).result);
    else if (res && (res.status === 401 || res.status === 403)) setGone(true);
  }, [id]);

  useEffect(() => {
    queueMicrotask(load);
    const timer = setInterval(load, 1500);
    return () => clearInterval(timer);
  }, [load]);

  const advance = useCallback(async (from: State) => {
    await post({ action: "advance", id, state: from.state, current: from.current });
    load();
  }, [id, load]);

  // Vaxt bitəndə və ya hamı cavablayanda aparıcının ekranı cavabı açır
  const timeUp = s?.host && s.state === "question" && (s.left === 0 || (s.players > 0 && s.answeredCount >= s.players));
  useEffect(() => {
    if (timeUp && s) queueMicrotask(() => advance(s));
  }, [timeUp, s, advance]);

  if (gone) return <p role="status" className="notice">Oyun bağlanıb. <button type="button" className="btn btn-secondary btn-sm ml-2" onClick={onExit}>← Geri</button></p>;
  if (!s) return <p role="status" className="text-sm text-neutral-400">Qoşulur...</p>;

  const picked = chosen?.q === s.current ? chosen.answer : null;
  const answer = async (option: string) => {
    if (picked !== null || s.answered) return;
    setChosen({ q: s.current, answer: option });
    await post({ action: "answer", id, current: s.current, answer: option });
    load();
  };

  return (
    <section className="space-y-4 rounded-2xl border border-neutral-800 p-4 text-center">
      {s.state === "lobby" && (
        <>
          <p className="text-sm text-neutral-500">{s.host ? "Tələbələr «Canlı oyun» səhifəsində bu kodu yazsın" : "Qoşuldunuz. Müəllimin başlamasını gözləyin."}</p>
          {s.host && <p className="text-6xl font-bold tracking-widest tabular-nums">{s.pin}</p>}
          <p>{s.players} oyunçu</p>
          <ul className="flex flex-wrap justify-center gap-2 text-sm">{s.names?.map((n, i) => <li key={i} className="rounded-full border border-neutral-800 px-3 py-1">{n}</li>)}</ul>
          {s.host && <Button size="lg" disabled={s.players === 0} onClick={() => advance(s)}>Oyunu başlat</Button>}
        </>
      )}
      {s.question && (
        <>
          <p className="text-sm text-neutral-500">
            Sual {s.current + 1} / {s.total}
            {s.state === "question" && ` · ⏱ ${s.left} san · cavab: ${s.answeredCount}/${s.players}`}
          </p>
          <p className="text-4xl font-semibold">{s.question.q}</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {s.question.options.map((o) => (
              <Button key={o} variant="secondary" size="lg"
                disabled={s.host || s.state !== "question" || s.answered || picked !== null}
                className={s.answer === o ? "!border-emerald-500 !bg-emerald-50 !opacity-100" : picked === o ? "!border-blue-600 !bg-blue-50 !opacity-100" : ""}
                onClick={() => answer(o)}>{o}</Button>
            ))}
          </div>
          <p role="status" className="min-h-6">
            {!s.host && s.state === "question" && (s.answered || picked !== null) && "Cavab göndərildi, gözləyin."}
            {!s.host && s.state === "reveal" && (s.gained ? `Düzdür! +${s.gained} xal` : "Bu dəfə xal yoxdur.")}
          </p>
        </>
      )}
      {s.state === "ended" && <p className="text-2xl font-semibold">Oyun bitdi 🏁</p>}
      {s.board && (
        <ol className="mx-auto max-w-sm space-y-1 text-sm" aria-label="Reytinq">
          {s.board.map((p, i) => (
            <li key={i} className="flex justify-between rounded-xl border border-neutral-800 px-3 py-2">
              <span>{["🥇", "🥈", "🥉"][i] ?? `${i + 1}.`} {p.name}</span><span className="tabular-nums">{p.score}</span>
            </li>
          ))}
        </ol>
      )}
      {!s.host && s.state !== "lobby" && <p className="text-sm text-neutral-500 tabular-nums">Siz: {s.score} xal · {s.place}-ci yer</p>}
      {s.host && s.state === "reveal" && <Button size="lg" onClick={() => advance(s)}>{s.current + 1 < s.total ? "Növbəti sual" : "Yekun"}</Button>}
      {s.state === "ended" && <Button variant="secondary" onClick={onExit}>Bağla</Button>}
    </section>
  );
}
