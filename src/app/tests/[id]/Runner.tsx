"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import Button from "@/components/Button";
import { Card, Page } from "@/app/Report";
import { baseWords } from "@/lib/practice";
import { scoreTest, testOptions, type TestWord } from "@/lib/testlogic";

type Test = { id: string; title: string; deadline: string | null; words: TestWord[]; expired: boolean; done: boolean };

export default function Runner() {
  const { id } = useParams<{ id: string }>();
  const [test, setTest] = useState<Test | null>(null);
  const [error, setError] = useState("");
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [result, setResult] = useState<{ score: number; total: number } | null>(null);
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
  const options = useMemo(() => (test && word ? testOptions(test.words, word, Math.random, baseWords.map((w) => w.az)) : []), [test, word]);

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
    if (!word || busy) return;
    const next = { ...answers, [word.id]: option };
    setAnswers(next);
    if (step + 1 < (test?.words.length ?? 0)) setStep(step + 1);
    else submit(next);
  };

  return (
    <Page title={test?.title ?? "Test"}>
      {error ? (
        <p role="status" className="notice">{error}</p>
      ) : !test ? (
        <p role="status" className="text-sm text-neutral-400">Yüklənir...</p>
      ) : result ? (
        <Card title="Nəticə">
          <p role="status" className="text-3xl font-semibold tabular-nums">{result.score}/{result.total}</p>
          <p className="text-sm text-neutral-500">Nəticəniz müəllimə göndərildi.</p>
          <ul className="space-y-1 text-sm">
            {test.words.map((w) => (
              <li key={w.id} className={scoreTest([w], answers).score ? "text-emerald-400" : "text-rose-400"}>
                {scoreTest([w], answers).score ? "✓" : "✗"} {w.en} — {w.az}
              </li>
            ))}
          </ul>
        </Card>
      ) : test.done ? (
        <p role="status" className="notice">Bu testi artıq təhvil vermisiniz.</p>
      ) : test.expired ? (
        <p role="status" className="notice">Bu testin vaxtı bitib.</p>
      ) : word ? (
        <Card title={`Sual ${step + 1} / ${test.words.length}`}>
          <p lang="en" className="text-3xl font-semibold">{word.en}</p>
          <p className="text-sm text-neutral-500">Azərbaycanca qarşılığını seçin</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {options.map((o) => (
              <Button key={o} variant="secondary" size="lg" disabled={busy} onClick={() => choose(o)}>{o}</Button>
            ))}
          </div>
        </Card>
      ) : null}
    </Page>
  );
}
