"use client";

// Öyrən: variantlı sualdan yazılıya keçən məşq. Reytinqə təsir etmir
import React, { useMemo, useState } from "react";
import Button from "@/components/Button";
import { Page } from "@/app/Report";
import { DeckSelect, shuffled, useDecks } from "@/lib/decks";
import { answerItem, type Item } from "@/lib/learn";
import { recordAnswer } from "@/lib/days";
import { buildOptions, isCorrect, type Word } from "@/app/questions";

export default function LearnPage() {
  const { ready, all, names, deck, setDeck, words } = useDecks();
  const [round, setRound] = useState(0);
  return (
    <Page title="Öyrən">
      <DeckSelect names={names} deck={deck} onChange={setDeck} />
      {ready ? (
        <Learn key={`${deck}|${round}`} words={words} all={all} onAgain={() => setRound((n) => n + 1)} />
      ) : (
        <p role="status" className="text-sm text-neutral-400">Yüklənir...</p>
      )}
    </Page>
  );
}

function Learn({ words, all, onAgain }: { words: Word[]; all: Word[]; onAgain: () => void }) {
  const [round] = useState(() => shuffled(words).slice(0, 7));
  const [queue, setQueue] = useState<Item[]>(() => round.map((w) => ({ id: w.id, stage: 1 })));
  const [given, setGiven] = useState<string | null>(null);
  const [typed, setTyped] = useState("");
  const [turn, setTurn] = useState(0);
  const item = queue[0];
  const word = round.find((w) => w.id === item?.id);
  // turn: eyni söz qayıdanda variantlar yenidən qarışdırılır
  const options = useMemo(() => (word && turn >= 0 && item?.stage === 1 ? buildOptions(word, all, "en2az") : []), [word, all, item?.stage, turn]);

  if (!item || !word) {
    return (
      <div className="space-y-3 text-center">
        <p role="status" className="text-2xl font-semibold">{round.length} söz öyrənildi 🎉</p>
        <Button onClick={onAgain}>Növbəti 7 söz</Button>
      </div>
    );
  }
  const written = item.stage === 2;
  const right = given !== null && isCorrect(written ? "write" : "en2az", word, given, all);
  const give = (value: string) => {
    setGiven(value);
    recordAnswer();
  };
  const next = () => {
    setQueue((q) => answerItem(q, right));
    setGiven(null);
    setTyped("");
    setTurn((n) => n + 1);
  };
  const left = queue.reduce((n, i) => n + (i.stage === 1 ? 2 : 1), 0);

  return (
    <section className="space-y-3 rounded-2xl border border-neutral-800 p-4">
      <progress className="w-full" max={round.length * 2} value={Math.max(0, round.length * 2 - left)} aria-label="İrəliləyiş" />
      <p className="text-sm text-neutral-500">{written ? "İngiliscəsini yazın" : "Azərbaycanca qarşılığını seçin"}</p>
      <p className="text-3xl font-semibold">{written ? word.az : word.en}</p>
      {written ? (
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (given === null && typed.trim()) give(typed);
          }}
        >
          <input className="input" lang="en" autoFocus autoComplete="off" autoCapitalize="off" spellCheck={false}
            value={typed} onChange={(e) => setTyped(e.target.value)} readOnly={given !== null} aria-label="Cavab" />
          <Button type="submit" disabled={given !== null}>Yoxla</Button>
        </form>
      ) : (
        <div className="grid gap-2 sm:grid-cols-2">
          {options.map((o) => (
            <Button key={o} variant="secondary" size="lg" disabled={given !== null}
              className={given !== null && o === word.az ? "!border-2 !border-emerald-600 !bg-emerald-100 !opacity-100" : given === o ? "!border-2 !border-rose-600 !bg-rose-100 !opacity-100" : ""}
              onClick={() => give(o)}>{o}</Button>
          ))}
        </div>
      )}
      <p role="status" className="min-h-6 text-sm">
        {given !== null && (right ? "Düzdür ✓" : `Səhv. Doğrusu: ${written ? word.en : word.az}`)}
      </p>
      {given !== null && <Button onClick={next}>Növbəti</Button>}
    </section>
  );
}
