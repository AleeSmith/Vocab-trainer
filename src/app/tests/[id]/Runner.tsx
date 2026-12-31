"use client";

import React, { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import Button from "@/components/Button";
import Confetti from "@/components/magicui/Confetti";
import ResultRing from "@/components/magicui/ResultRing";
import { Card, Page } from "@/app/Report";
import { speak } from "@/lib/practice";

type Test = { id: string; title: string; deadline: string | null; words: Question[]; expired: boolean; done: boolean; seconds?: number };
type Question = { id: number; kind?: "en2az" | "az2en" | "write" | "tf" | "listen"; en?: string; az?: string; options?: string[] };
const HINTS = {
  en2az: "Azərbaycanca qarşılığını seçin",
  az2en: "İngiliscə qarşılığını seçin",
  write: "İngiliscəsini yazın",
  tf: "Tərcümə düzdür?",
  listen: "Sözü dinləyib tərcüməsini seçin",
};
type Result = { score: number; total: number; points?: number; review?: { en: string; az: string; correct: boolean }[] };

export default function Runner() {
  const { id } = useParams<{ id: string }>();
  const [test, setTest] = useState<Test | null>(null);
  const [error, setError] = useState("");
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch(`/api/tests?id=${id}`)
      .then(async (res) => {
        const body = await res.json();
        if (res.ok) setTest(body);
        else setError(body.error === "login" ? "Əvvəlcə ana səhifədə hesabınıza daxil olun." : body.error === "forbidden" ? "Bu test sizə təyin edilməyib." : "Testlər hələ aktiv deyil.");
      })
      .catch(() => setError("Şəbəkə xətası"));
  }, [id]);

  const word = test?.words[step];
  const kind = word?.kind ?? "en2az";
  const [typed, setTyped] = useState("");
  const [left, setLeft] = useState(0);
  const limit = test && !test.done && !test.expired && !result ? test.seconds ?? 0 : 0;

  const submit = async (final: Record<number, string>) => {
    if (!test) return;
    setBusy(true);
    const res = await fetch("/api/tests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "submit", id, answers: test.words.map((w) => ({ id: w.id, answer: final[w.id] ?? "" })) }),
    }).catch(() => null);
    const body = await res?.json().catch(() => null);
    setBusy(false);
    if (res?.ok) setResult(body.result);
    else setError("Təhvil vermək olmadı: vaxt bitib və ya test artıq təhvil verilib.");
  };

  const choose = (option: string) => {
    if (!word || busy || answers[word.id] !== undefined) return;
    setTyped("");
    const next = { ...answers, [word.id]: option };
    setAnswers(next);
    if (step + 1 < (test?.words.length ?? 0)) setStep(step + 1);
    else submit(next);
  };

  const chooseRef = useRef(choose);
  useEffect(() => {
    chooseRef.current = choose;
  });
  // Vaxt bitəndə sual boş cavabla keçilir
  useEffect(() => {
    if (!limit || !word) return;
    const end = Date.now() + limit * 1000;
    queueMicrotask(() => setLeft(limit));
    const timer = setInterval(() => {
      const rest = Math.ceil((end - Date.now()) / 1000);
      setLeft(rest);
      if (rest <= 0) {
        clearInterval(timer);
        chooseRef.current("");
      }
    }, 250);
    return () => clearInterval(timer);
  }, [limit, word]);

  return (
    // Test gedərkən «Rəy bildir» görünmür
    <Page title={test?.title ?? "Test"} feedback={Boolean(error || result || test?.done || test?.expired)}>
      {error ? (
        <p role="status" className="notice">{error}</p>
      ) : !test ? (
        <p role="status" className="text-sm text-neutral-400">Yüklənir...</p>
      ) : result ? (
        <Card title="Nəticə">
          {result.total > 0 && <ResultRing percent={Math.round((result.score / result.total) * 100)} />}
          {result.total > 0 && result.score / result.total >= 0.8 && <Confetti />}
          <p role="status" className="text-3xl font-semibold tabular-nums">{result.score}/{result.total}</p>
          {result.points !== undefined && <p className="tabular-nums">{result.points} xal</p>}
          <p className="text-sm text-neutral-500">Nəticəniz müəllimə göndərildi.</p>
          <ul className="space-y-1 text-sm">
            {result.review?.map((w, i) => (
              <li key={i} className={w.correct ? "text-emerald-400" : "text-rose-400"}>
                {w.correct ? "✓" : "✗"} {w.en} — {w.az}
              </li>
            ))}
          </ul>
        </Card>
      ) : test.done ? (
        <p role="status" className="notice">Bu testi artıq təhvil vermisiniz.</p>
      ) : test.expired ? (
        <p role="status" className="notice">Bu testin vaxtı bitib.</p>
      ) : word ? (
        <Card title={`Sual ${step + 1} / ${test.words.length}${limit ? ` · ⏱ ${left} san` : ""}`}>
          {kind === "listen" ? (
            <Button size="lg" onClick={() => speak(word.en ?? "")}>🔊 Dinlə</Button>
          ) : (
            <p className="text-3xl font-semibold">{kind === "az2en" || kind === "write" ? word.az : word.en}</p>
          )}
          {kind === "tf" && <p className="text-2xl">= {word.az} ?</p>}
          <p className="text-sm text-neutral-500">{HINTS[kind]}</p>
          {kind === "write" ? (
            <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); choose(typed); }}>
              <input className="input" lang="en" autoFocus autoComplete="off" autoCapitalize="off" spellCheck={false}
                value={typed} onChange={(e) => setTyped(e.target.value)} aria-label="Cavab" />
              <Button type="submit" disabled={busy}>Növbəti</Button>
            </form>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              {kind === "tf" ? (
                <>
                  <Button variant="secondary" size="lg" disabled={busy} onClick={() => choose("true")}>Doğru</Button>
                  <Button variant="secondary" size="lg" disabled={busy} onClick={() => choose("false")}>Yanlış</Button>
                </>
              ) : (
                word.options?.map((o) => (
                  <Button key={o} variant="secondary" size="lg" disabled={busy} onClick={() => choose(o)}>{o}</Button>
                ))
              )}
            </div>
          )}
        </Card>
      ) : null}
    </Page>
  );
}
