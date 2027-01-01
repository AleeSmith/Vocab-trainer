"use client";

import React, { useEffect, useMemo, useState } from "react";
import Button from "@/components/Button";
import Confetti from "@/components/magicui/Confetti";
import ResultRing from "@/components/magicui/ResultRing";
import { Card, Page } from "@/app/Report";
import { buildOptions, type Word } from "@/app/questions";
import { speak } from "@/lib/practice";
import { useDecks } from "@/lib/decks";
import { categoryLabel } from "@/app/DeckPicker";
import { COLUMNS, deckTable, NEW_PER_DAY, queueFromQuery, rowQueue, type Group, type Row, SYSTEM_TITLE, TEACHER_GROUP, TEACHER_TITLE } from "@/lib/decktable";
import { bumpDays } from "@/lib/days";
import { countDay } from "@/app/quiz/logic";
import { EMPTY_PROGRESS, readProgress, useProgressSync, writeProgress, type Progress } from "@/app/progress";
import { dayString, memoryCounts, Rating, schedule, seed, type Card as ReviewCard, type Deck, type Grade } from "@/lib/spaced";

// Təkrar: dəstə cədvəli (Anki kimi) və FSRS ilə sessiya
const GRADES: [Grade, string][] = [[Rating.Hard, "Çətin"], [Rating.Good, "Yaxşı"], [Rating.Easy, "Asan"]];
const PART = 20; // bir sessiyada ən çox bu qədər söz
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
  const { ready: wordsReady, all } = useDecks();
  const { ready } = useProgressSync({ signedIn: progress !== null, paused: false, progress: progress ?? EMPTY_PROGRESS, apply });

  if (!progress || !ready || !wordsReady) return <Page title="Təkrar"><p role="status" className="text-sm text-neutral-400">Yüklənir...</p></Page>;
  // answered: bu çağırış yeni cavabdır (gündəlik saya düşür)
  const save = (deck: Deck, answered = false) =>
    apply({
      ...progress,
      review: deck,
      ...(answered && { days: bumpDays(progress.days, dayString()), streak: countDay(progress.streak) }),
    });
  return <Review progress={progress} words={all} onDeck={save} />;
}

type Props = { progress: Progress; words: Word[]; onDeck: (deck: Deck, answered?: boolean) => void };

function Review({ progress, words, onDeck }: Props) {
  const today = dayString();
  const deck = seed(progress.review, progress.learned, today);
  // null: cədvəl görünür. Ana səhifədən gəlirsə, dəstənin sessiyası dərhal açılır
  const [queue, setQueue] = useState<number[] | null>(() => queueFromQuery(deckTable(words, deck, today), window.location.search));
  // Saytdan çıxarılmış təkrar nömrələrin kartları sayılmır
  const known = new Set(words.map((w) => w.id));
  const counts = memoryCounts(Object.fromEntries(Object.entries(deck).filter(([id]) => known.has(Number(id)))));
  return (
    <Page title="Təkrar" back={!queue}>
      {queue ? (
        <Session key={queue.length} start={queue.slice(0, PART)} rest={queue.length - PART} deck={deck} words={words}
          onDeck={onDeck} onMore={() => setQueue(queue.slice(PART))} onExit={() => setQueue(null)} />
      ) : (
        <>
          <DeckTable groups={deckTable(words, deck, today)} onStart={setQueue} />
          <Card title="Yadda qalma müddəti">
            <p className="text-sm text-neutral-500">Söz nə qədər yaxşı yadda qalırsa, bir o qədər gec soruşulur. Səhv cavablanan söz tezliklə qayıdır.</p>
            <ul className="grid grid-cols-2 gap-2 text-center text-sm sm:grid-cols-4">
              {counts.map((c, i) => <li key={GROUPS[i]} className="rounded-xl border border-neutral-800 p-2"><div className="text-lg font-semibold tabular-nums">{c}</div><div className="text-xs text-neutral-500">{GROUPS[i]}</div></li>)}
            </ul>
          </Card>
        </>
      )}
    </Page>
  );
}

function Numbers({ values }: { values: number[] }) {
  return values.map((v, i) => (
    <td key={COLUMNS[i][0]} className={`px-1 py-3 text-right font-bold tabular-nums ${v ? COLUMNS[i][2] : "text-neutral-500"}`}>{v}</td>
  ));
}

function DeckTable({ groups, onStart }: { groups: Group[]; onStart: (queue: number[]) => void }) {
  const [open, setOpen] = useState<string[]>([]);
  const values = (row: Row) => COLUMNS.map(([key]) => row[key].length);
  const totals = COLUMNS.map(([key]) => groups.reduce((n, g) => n + g[key].length, 0));
  const all = rowQueue(...groups);
  const name = (row: Row, label: string, bold: boolean) => (
    <button type="button" className={`cursor-pointer text-left underline underline-offset-4 disabled:cursor-default disabled:no-underline ${bold ? "font-semibold" : ""}`}
      disabled={!rowQueue(row).length} onClick={() => onStart(rowQueue(row))}>{label}</button>
  );
  const own = groups.find((g) => g.name === TEACHER_GROUP);
  const category = (title: string) => (
    <tr className="border-b border-neutral-800">
      <th scope="colgroup" colSpan={4} className="pb-1 pt-4 text-left text-xs font-bold uppercase tracking-wide text-neutral-400">{title}</th>
    </tr>
  );
  const child = (c: Row) => (
    <tr key={c.name} className="anim-open border-b border-neutral-800">
      <th scope="row" className="py-3 pl-9 text-left font-normal">{name(c, c.name.replace(/^★ /, ""), false)}</th>
      <Numbers values={values(c)} />
    </tr>
  );
  return (
    <>
      <div className="card">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-neutral-800 text-xs text-neutral-500">
              <th scope="col" className="py-2 text-left">Dəstə</th>
              {COLUMNS.map(([key, title]) => <th scope="col" key={key} className="px-1 py-2 text-right">{title}</th>)}
            </tr>
          </thead>
          <tbody>
            {category(SYSTEM_TITLE)}
            {groups.filter((g) => g.name !== TEACHER_GROUP).map((g) => {
              const shown = open.includes(g.name);
              const label = categoryLabel(g.name);
              return (
                <React.Fragment key={g.name}>
                  <tr className="border-b border-neutral-800">
                    <th scope="row" className="py-3 text-left font-normal">
                      <div className="flex items-start gap-1">
                        <button type="button" className="-my-1 w-8 shrink-0 cursor-pointer py-1 text-neutral-500" aria-expanded={shown}
                          aria-label={`${label}: dəstələri ${shown ? "gizlət" : "göstər"}`}
                          onClick={() => setOpen((o) => (shown ? o.filter((x) => x !== g.name) : [...o, g.name]))}>{shown ? "▾" : "▸"}</button>
                        <div>
                          {name(g, label, true)}
                          <div className="text-xs text-neutral-500">{g.words} söz · {g.children.length} dəstə</div>
                        </div>
                      </div>
                    </th>
                    <Numbers values={values(g)} />
                  </tr>
                  {shown && g.children.map(child)}
                </React.Fragment>
              );
            })}
            {own && (
              <>
                {category(TEACHER_TITLE)}
                {own.children.map(child)}
              </>
            )}
            <tr>
              <th scope="row" className="py-3 text-left">Cəmi</th>
              <Numbers values={totals} />
            </tr>
          </tbody>
        </table>
      </div>
      {all.length ? (
        <Button size="lg" onClick={() => onStart(all)}>Hamısını təkrar et ({all.length})</Button>
      ) : (
        <p role="status" className="notice">Bu gün təkrar ediləcək söz yoxdur. Sabah yenidən baxın.</p>
      )}
      <p className="text-xs text-neutral-500">Yeni: hər qrupda gündə ən çox {NEW_PER_DAY} söz. Təkrar: səhv etdiyiniz və vaxtı çatmış sözlər.</p>
    </>
  );
}

type SessionProps = {
  start: number[];
  rest: number; // bu hissədən sonra qalan söz
  onMore: () => void;
  deck: Deck;
  words: Word[];
  onDeck: (deck: Deck, answered?: boolean) => void;
  onExit: () => void;
};

function Session({ start, rest, onMore, deck, words, onDeck, onExit }: SessionProps) {
  const today = dayString();
  const [queue, setQueue] = useState(start);
  const [picked, setPicked] = useState<string | null>(null);
  const [done, setDone] = useState(0);
  const [right, setRight] = useState(0);
  const [before, setBefore] = useState<ReviewCard | null>(null); // cavabdan əvvəlki kart
  const [failed, setFailed] = useState<number[]>([]); // bu sessiyada səhv cavablananlar

  const word = queue.length ? words.find((w) => w.id === queue[0]) : undefined;
  const options = useMemo(() => (word ? buildOptions(word, words, "en2az") : []), [word, words]);

  const answer = (option: string) => {
    if (!word || picked !== null) return;
    const ok = option === word.az;
    setPicked(option);
    // Səhv sözün sessiya sonundakı təkrarı növbəti tarixi dəyişmir
    if (!failed.includes(word.id)) {
      // Cavab dərhal yazılır: düzgündürsə «Yaxşı» kimi
      const card = deck[word.id] ?? { box: 1, due: today }; // yeni söz
      setBefore(card);
      onDeck({ ...deck, [word.id]: schedule(card, ok ? Rating.Good : Rating.Again, today).card }, true);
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

  const canRate = picked !== null && picked === word?.az && before !== null;
  return (
    <>
      <Button variant="secondary" size="sm" className="justify-self-start self-start" onClick={onExit}>← Cədvəl</Button>
      {!word ? (
        <>
          {done > 0 && <ResultRing percent={Math.round((right / done) * 100)} />}
          {done > 0 && right / done >= 0.8 && <Confetti />}
          <p role="status" className="notice">Bitdi! {right}/{done} doğru.{rest > 0 && ` Daha ${rest} söz qalıb.`}</p>
          {rest > 0 && <Button onClick={onMore}>Növbəti {Math.min(PART, rest)} söz</Button>}
          <Button variant={rest > 0 ? "secondary" : "primary"} onClick={onExit}>Cədvələ qayıt</Button>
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
                className={picked !== null && o === word.az ? "!border-2 !border-emerald-600 !bg-emerald-100 !opacity-100 anim-good" : picked === o ? "!border-2 !border-rose-600 !bg-rose-100 !opacity-100 anim-bad" : ""}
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
    </>
  );
}
