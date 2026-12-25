// Panel səhifələrinin (admin, müəllim, tələbə) ortaq hissələri
import React from "react";
import Link from "next/link";

export type Daily = { day: string; answers: number }[];
export type Hard = { word: string; answers: number; wrong: number }[];

export type Report = {
  name: string;
  totals: { answers: number; correct: number; words: number; points: number };
  daily: Daily;
  hardest: Hard;
};

export const percent = (part: number, total: number) =>
  total ? `${Math.round((part / total) * 100)}%` : "—";
export const date = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("az-AZ") : "—");

export function Page({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="min-h-dvh bg-neutral-950 px-5 py-8 text-neutral-100">
      <div className="mx-auto w-full max-w-4xl space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-semibold">{title}</h1>
          <Link href="/" className="text-sm text-neutral-400 hover:text-white">← Proqrama qayıt</Link>
        </div>
        {children}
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

export function HardWords({ words }: { words: Hard }) {
  return (
    <Card title="Ən çətin sözlər">
      {words.length === 0 && <p className="text-sm text-neutral-500">Hələ səhv yoxdur.</p>}
      <ul className="space-y-1 text-sm">
        {words.map((h) => (
          <li key={h.word} className="flex justify-between">
            <span>{h.word}</span>
            <span className="text-neutral-400">{h.wrong} səhv / {h.answers}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export function StudentReport({ report, onClose }: { report: Report; onClose?: () => void }) {
  const t = report.totals;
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
          ["Öyrənilən söz", t.words],
          ["Bu ayın xalı", t.points],
        ]}
      />
      <DailyChart daily={report.daily} />
      <HardWords words={report.hardest} />
    </div>
  );
}
