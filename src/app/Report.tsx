// Panel səhifələrinin (admin, müəllim, tələbə) ortaq hissələri
import React, { useMemo } from "react";
import Link from "next/link";
import { categoryLabel } from "@/app/DeckPicker";
import { useBankWords } from "@/lib/practice";
import Timeline from "@/components/Charts";
import FeedbackButton from "@/components/feedback/FeedbackButton";
import BottomNav from "@/components/BottomNav";
import ThemeToggle from "@/components/ThemeToggle";
import DeckCompletion from "@/components/DeckCompletion";

export type Daily = { day: string; answers: number }[];
export type Hard = { word: string; answers: number; wrong: number; given?: string[] }[];

export type Report = {
  name: string;
  totals: { answers: number; correct: number; words: number; mastered: number; days7: number; points: number };
  kinds: { kind: string; answers: number; correct: number }[];
  decks: { deck: string; practiced: number; known: number; mastered: number }[];
  daily: Daily;
  hardest: Hard;
};

export const percent = (part: number, total: number) =>
  total ? `${Math.round((part / total) * 100)}%` : "—";
export const date = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("az-AZ") : "—");

export const dateTime = (iso: string) => new Date(iso).toLocaleString("az-AZ", { dateStyle: "short", timeStyle: "short" });

// feedback: test və ya canlı oyun gedərkən «Rəy bildir» gizlədilir
export function Page({ title, children, feedback = true, back = true }: { title: string; children: React.ReactNode; feedback?: boolean; back?: boolean }) {
  return (
    <main className="min-h-dvh bg-neutral-950 px-5 py-8 text-neutral-100">
      <div className="mx-auto w-full max-w-4xl space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-semibold">{title}</h1>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            {back && <Link href="/" className="btn btn-secondary btn-sm shrink-0">← Proqrama qayıt</Link>}
          </div>
        </div>
        {children}
        {feedback && <div className="flex justify-center pt-4"><FeedbackButton /></div>}
        {feedback && <BottomNav />}
      </div>
    </main>
  );
}

export function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3 rounded-2xl border border-neutral-800 p-4">
      <h2 className="text-sm font-semibold">{title}</h2>
      {children}
    </section>
  );
}

export function Totals({ items }: { items: [string, string | number][] }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {items.map(([label, value]) => (
        <div key={label} className="rounded-2xl border border-neutral-800 p-4">
          <div className="text-2xl font-semibold tabular-nums">{value}</div>
          <div className="text-xs text-neutral-500">{label}</div>
        </div>
      ))}
    </div>
  );
}

export function DailyChart({ daily }: { daily: Daily }) {
  const peak = Math.max(1, ...daily.map((d) => d.answers));
  return (
    <Card title="Son 14 gün (cavab sayı)">
      <div className="flex h-32 items-end gap-1">
        {daily.map((d) => (
          <div key={d.day} title={`${d.day}: ${d.answers}`} className="flex h-full flex-1 flex-col justify-end">
            <div className="rounded-t bg-emerald-500" style={{ height: `${(d.answers / peak) * 100}%` }} />
          </div>
        ))}
      </div>
      <div className="flex justify-between text-xs text-neutral-500">
        <span>{daily[0]?.day}</span>
        <span>ən çox: {peak}</span>
        <span>{daily.at(-1)?.day}</span>
      </div>
    </Card>
  );
}

export function HardWords({ words, title = "Ən çətin sözlər" }: { words: Hard; title?: string }) {
  return (
    <Card title={title}>
      {words.length === 0 && <p className="text-sm text-neutral-500">Hələ səhv yoxdur.</p>}
      <ul className="space-y-1 text-sm">
        {words.map((h) => (
          <li key={h.word} className="flex justify-between gap-3">
            <span>
              {h.word}
              {!!h.given?.length && <span className="block text-xs text-neutral-500">səhv cavab: {h.given.join("; ")}</span>}
            </span>
            <span className="shrink-0 text-neutral-400">{h.wrong} səhv / {h.answers}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

const KINDS: Record<string, string> = {
  en2az: "Tərcümə: ingilis → Azərbaycan",
  az2en: "Tərcümə: Azərbaycan → ingilis",
  write: "Yazı",
  cloze: "Cümlə",
};
// Dəstə -> söz sayı
function useDeckSizes() {
  const bank = useBankWords();
  return useMemo(() => {
    const sizes = new Map<string, number>();
    for (const w of bank) sizes.set(w.deck, (sizes.get(w.deck) ?? 0) + 1);
    return sizes;
  }, [bank]);
}
const deckLabel = (deck: string) => deck.replace(/^(.*) (\d+-\d+)$/, (_, c, r) => `${categoryLabel(c)} ${r}`);

function Kinds({ kinds }: { kinds: Report["kinds"] }) {
  return (
    <Card title="Sual tipinə görə">
      {kinds.length === 0 && <p className="text-sm text-neutral-500">Hələ məlumat yoxdur.</p>}
      <ul className="space-y-1 text-sm">
        {kinds.map((k) => (
          <li key={k.kind} className="flex justify-between gap-3">
            <span>{KINDS[k.kind] ?? k.kind}</span>
            <span className="shrink-0 text-neutral-400">{percent(k.correct, k.answers)} ({k.correct}/{k.answers})</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function Decks({ decks, title = "Dəstələr üzrə irəliləyiş" }: { decks: Report["decks"]; title?: string }) {
  const sizes = useDeckSizes();
  const sorted = [...decks].sort((a, b) => a.deck.localeCompare(b.deck, "az", { numeric: true }));
  return (
    <Card title={title}>
      {sorted.length === 0 && <p className="text-sm text-neutral-500">Hələ heç bir dəstəyə başlamayıb.</p>}
      <ul className="space-y-2 text-sm">
        {sorted.map((d) => {
          // Müəllim dəstəsinin ümumi ölçüsü burada məlum deyil: işlədiyi sözlərə görə göstərilir
          const size = sizes.get(d.deck) ?? d.practiced;
          return (
            <li key={d.deck}>
              <div className="flex justify-between gap-3">
                <span>{deckLabel(d.deck)}</span>
                <span className="shrink-0 text-neutral-400">doğru {d.known}/{size} · möhkəm {d.mastered}</span>
              </div>
              <div className="h-1.5 bg-neutral-800">
                <div className="h-full bg-emerald-500" style={{ width: `${Math.min(100, (d.known / size) * 100)}%` }} />
              </div>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

// studentId müəllim və admin panelində verilir: onda bütün dəstələrin tamamlanma faizi göstərilir
export function StudentReport({ report, onClose, statsUrl, studentId }: { report: Report; onClose?: () => void; statsUrl?: string; studentId?: string }) {
  const t = report.totals;
  const sizes = useDeckSizes();
  const teacherDecks = report.decks.filter((d) => !sizes.has(d.deck));
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">{report.name}</h2>
        {onClose && (
          <button type="button" onClick={onClose} className="text-sm text-neutral-400 hover:text-white cursor-pointer">
            Bağla ✕
          </button>
        )}
      </div>
      <Totals
        items={[
          ["Cavab", t.answers],
          ["Doğru", percent(t.correct, t.answers)],
          ["Doğru bildiyi söz", t.words],
          ["Möhkəm öyrənilən", t.mastered],
          ["Son 7 gündə aktiv gün", `${t.days7}/7`],
          ["Bu ayın xalı", t.points],
        ]}
      />
      <p className="text-xs text-neutral-500">Möhkəm: ən azı 2 ayrı gündə doğru və sonuncu cavabı da doğru.</p>
      <Kinds kinds={report.kinds} />
      {studentId ? (
        <>
          <DeckCompletion studentId={studentId} />
          {teacherDecks.length > 0 && <Decks decks={teacherDecks} title="Müəllim və köhnə dəstələr" />}
        </>
      ) : (
        <Decks decks={report.decks} />
      )}
      {/* 30 günlük qrafiklər varsa, «Son 14 gün» təkrar göstərilmir */}
      {statsUrl ? <Timeline url={statsUrl} /> : <DailyChart daily={report.daily} />}
      <HardWords words={report.hardest} title="Təkrarlanan səhvlər" />
    </div>
  );
}
