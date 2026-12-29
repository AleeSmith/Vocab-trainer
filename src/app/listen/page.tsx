"use client";

import React, { useMemo, useState } from "react";
import Button from "@/components/Button";
import { Card, Page } from "@/app/Report";
import { buildOptions } from "@/app/questions";
import { baseWords, practicePool, speak, useLearnedIds } from "@/lib/practice";

const ROUND = 10;

// Dinlə və seç: səsləndirilən ingiliscə sözün yazılışını tap
export default function ListenPage() {
  const learned = useLearnedIds();
  if (learned === null) return <Page title="Dinlə və seç"><p role="status" className="text-sm text-neutral-400">Yüklənir...</p></Page>;
  return <Quiz learned={learned} />;
}

function Quiz({ learned }: { learned: number[] }) {
  const [words, setWords] = useState(() => practicePool(learned, ROUND).words.sort(() => Math.random() - 0.5).slice(0, ROUND));
  const [step, setStep] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const supported = typeof window !== "undefined" && "speechSynthesis" in window;

  const word = words[step];
  const options = useMemo(() => (word ? buildOptions(word, baseWords, "az2en") : []), [word]);

  const choose = (o: string) => {
    if (picked !== null) return;
    setPicked(o);
    if (o === word.en) setScore((s) => s + 1);
  };
  const next = () => { setPicked(null); setStep((s) => s + 1); };
  const restart = () => { setWords(practicePool(learned, ROUND).words.sort(() => Math.random() - 0.5).slice(0, ROUND)); setStep(0); setScore(0); setPicked(null); };

  return (
    <Page title="Dinlə və seç">
      {!supported && <p className="notice">Brauzeriniz səsləndirməni dəstəkləmir. Başqa brauzer yoxlayın.</p>}
      {word ? (
        <Card title={`Sual ${step + 1} / ${words.length}`}>
          <Button size="lg" onClick={() => speak(word.en)} aria-label="Sözü dinlə">🔊 Dinlə</Button>
          <p className="text-sm text-neutral-500">Eşitdiyiniz sözü seçin.</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {options.map((o) => (
              <Button key={o} variant="secondary" size="lg" lang="en" disabled={picked !== null}
                className={picked !== null && o === word.en ? "!border-emerald-500 !bg-emerald-50" : picked === o ? "!border-rose-500 !bg-rose-50" : ""}
                onClick={() => choose(o)}>{o}</Button>
            ))}
          </div>
          <div role="status" aria-live="polite" className="min-h-6 text-sm">
            {picked !== null && (picked === word.en ? "Düzdür ✓" : `Səhv. Doğrusu: ${word.en} (${word.az})`)}
          </div>
          {picked !== null && <Button onClick={next}>Növbəti</Button>}
        </Card>
      ) : (
        <Card title="Bitdi">
          <p role="status" className="text-2xl font-semibold">{score}/{words.length}</p>
          <Button onClick={restart}>Yenidən</Button>
        </Card>
      )}
    </Page>
  );
}
