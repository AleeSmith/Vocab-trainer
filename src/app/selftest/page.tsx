"use client";

// Özünü yoxla: qarışıq suallar, cavablar yalnız sonda göstərilir. Reytinqə təsir etmir
import React, { useState } from "react";
import Button from "@/components/Button";
import { Page } from "@/app/Report";
import { DeckSelect, shuffled, useDecks } from "@/lib/decks";
import { buildOptions, isCorrect, type Kind, type Word } from "@/app/questions";

const KINDS: Kind[] = ["en2az", "az2en", "write"];
type Question = { word: Word; kind: Kind; options: string[] };

export default function SelfTestPage() {
  const { ready, all, names, deck, setDeck, words } = useDecks();
  const [count, setCount] = useState(10);
  const [questions, setQuestions] = useState<Question[] | null>(null);
  const start = () =>
    setQuestions(
      shuffled(words).slice(0, count).map((word, i) => {
        const kind = KINDS[i % KINDS.length];
        return { word, kind, options: buildOptions(word, all, kind) };
      })
    );
  return (
    <Page title="Özünü yoxla">
      {questions ? (
        <Run questions={questions} all={all} onDone={() => setQuestions(null)} />
      ) : (
        <div className="space-y-3">
          <DeckSelect names={names} deck={deck} onChange={setDeck} />
          <select className="input" value={count} onChange={(e) => setCount(Number(e.target.value))} aria-label="Sual sayı">
            {[10, 20, 30].map((n) => <option key={n} value={n}>{n} sual</option>)}
          </select>
          <p className="text-sm text-neutral-500">Variantlı və yazılı suallar qarışıqdır. Nəticə sonda göstərilir.</p>
          <Button onClick={start} disabled={!ready}>Testə başla</Button>
        </div>
      )}
    </Page>
  );
}

function Run({ questions, all, onDone }: { questions: Question[]; all: Word[]; onDone: () => void }) {
  const [answers, setAnswers] = useState<string[]>([]);
  const [typed, setTyped] = useState("");
  const q = questions[answers.length];
  const answer = (value: string) => {
    setAnswers((a) => [...a, value]);
    setTyped("");
  };

  if (!q) {
    const graded = questions.map((x, i) => ({ ...x, given: answers[i], ok: isCorrect(x.kind, x.word, answers[i], all) }));
    const score = graded.filter((g) => g.ok).length;
    return (
      <div className="space-y-3">
        <p role="status" className="text-3xl font-semibold tabular-nums">{score}/{questions.length}</p>
        <ul className="space-y-1 text-sm">
          {graded.map((g) => (
            <li key={g.word.id} className={g.ok ? "text-emerald-400" : "text-rose-400"}>
              {g.ok ? "✓" : "✗"} {g.word.en} — {g.word.az}
              {!g.ok && <span className="text-neutral-500"> (cavabınız: {g.given || "boş"})</span>}
            </li>
          ))}
        </ul>
        <Button onClick={onDone}>Yeni test</Button>
      </div>
    );
  }
  return (
    <section className="space-y-3 rounded-2xl border border-neutral-800 p-4">
      <p className="text-sm text-neutral-500">Sual {answers.length + 1} / {questions.length}</p>
      <p className="text-3xl font-semibold">{q.kind === "en2az" ? q.word.en : q.word.az}</p>
      {q.kind === "write" ? (
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); answer(typed); }}>
          <input key={answers.length} className="input" lang="en" autoFocus autoComplete="off" autoCapitalize="off" spellCheck={false}
            value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="İngiliscəsini yazın" aria-label="Cavab" />
          <Button type="submit">Növbəti</Button>
        </form>
      ) : (
        <div className="grid gap-2 sm:grid-cols-2">
          {q.options.map((o) => <Button key={o} variant="secondary" size="lg" onClick={() => answer(o)}>{o}</Button>)}
        </div>
      )}
    </section>
  );
}
