// Müəllim testləri: yarat, təyin et, nəticələrə bax
"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useBankWords } from "@/lib/practice";
import { deckLabel } from "@/lib/levels";
import Button from "@/components/Button";
import { Card, dateTime } from "@/app/Report";
import type { Group } from "./Decks";

type Student = { id: string; name: string };
type Deck = { id: string; name: string; words: { en: string; az: string }[] };
type Row = { id: string; title: string; deadline: string | null; words: number; assigned: number; done: number; avg: number | null };
type Results = {
  title: string;
  students: { user_id: string; name: string; done: boolean; score: number | null; total: number | null; points?: number | null; took?: number | null; submitted_at?: string | null }[];
  missed: { en: string; az: string; wrong: number; answered: number }[];
};

const MAX_WORDS = 50;
const KINDS = [
  ["en2az", "EN → AZ"],
  ["az2en", "AZ → EN"],
  ["write", "Yazılı cavab"],
  ["tf", "Doğru / yanlış"],
  ["listen", "Dinləmə"],
];

function Podium({ students }: { students: Results["students"] }) {
  const top = students
    .filter((s) => s.done)
    .sort((a, b) => (b.points ?? 0) - (a.points ?? 0) || (a.submitted_at ?? "").localeCompare(b.submitted_at ?? ""))
    .slice(0, 3);
  if (top.length === 0) return null;
  return (
    <ol className="grid grid-cols-3 gap-2 text-center text-sm" aria-label="İlk üç yer">
      {top.map((s, i) => (
        <li key={s.user_id} className="rounded-xl border border-neutral-800 p-3">
          <div className="text-2xl">{["🥇", "🥈", "🥉"][i]}</div>
          <div className="font-semibold">{s.name}</div>
          <div className="text-xs text-neutral-500 tabular-nums">{s.points ? `${s.points} xal` : `${s.score}/${s.total}`}</div>
        </li>
      ))}
    </ol>
  );
}

export default function Tests({ groups, students }: { groups: Group[]; students: Student[] }) {
  const bank = useBankWords();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [teacherDecks, setTeacherDecks] = useState<Deck[]>([]);
  const [source, setSource] = useState("");
  const [picked, setPicked] = useState<Record<string, boolean>>({});
  const [title, setTitle] = useState("");
  const [deadline, setDeadline] = useState("");
  const [kinds, setKinds] = useState<string[]>(["en2az"]);
  const [seconds, setSeconds] = useState(0);
  const [gSel, setGSel] = useState<string[]>([]);
  const [sSel, setSSel] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<Results | null>(null);

  const load = async () => {
    const res = await fetch("/api/tests?teacher=1").catch(() => null);
    if (res?.ok) setRows(await res.json());
    else setUnavailable(true);
  };
  // Yuxarıda yeni dəstə yaradıla bilər, ona görə siyahı seçim açılanda yenilənir
  const loadDecks = () =>
    fetch("/api/teacher?decks=1").then((r) => (r.ok ? r.json() : null)).then((d) => d && setTeacherDecks(d)).catch(() => {});
  useEffect(() => {
    queueMicrotask(load);
    loadDecks();
  }, []);

  const sources = useMemo(() => {
    const map = new Map<string, { en: string; az: string }[]>();
    for (const d of teacherDecks) map.set(`★ ${d.name}`, d.words);
    for (const w of bank) map.set(w.deck, [...(map.get(w.deck) ?? []), w]);
    return map;
  }, [bank, teacherDecks]);
  const deckWords = (source ? sources.get(source) : null) ?? [];
  const chosen = deckWords.filter((w) => picked[w.en] !== false).slice(0, MAX_WORDS);
  const toggle = (list: string[], set: (v: string[]) => void, id: string) =>
    set(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage("");
    if (chosen.length === 0) return setMessage("Ən azı bir söz seçin.");
    if (gSel.length + sSel.length === 0) return setMessage("Qrup və ya tələbə seçin.");
    if (kinds.length === 0) return setMessage("Ən azı bir sual növü seçin.");
    setBusy(true);
    const res = await fetch("/api/tests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "create", title, words: chosen, kinds, seconds, groups: gSel, students: sSel, deadline: deadline ? new Date(deadline).toISOString() : null }),
    }).catch(() => null);
    setBusy(false);
    if (!res?.ok) return setMessage("Test yaradılmadı. Testlər hələ aktiv olmaya bilər (supabase/tests.sql).");
    setTitle(""); setDeadline(""); setGSel([]); setSSel([]); setSource(""); setPicked({});
    setMessage("Test yaradıldı.");
    load();
  };

  const open = async (id: string) => {
    const res = await fetch(`/api/tests?results=${id}`).catch(() => null);
    if (res?.ok) setResults(await res.json());
    else setMessage("Nəticələri açmaq olmadı.");
  };
  const remove = async (id: string) => {
    if (!confirm("Test və bütün nəticələri silinsin?")) return;
    await fetch("/api/tests", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "delete", id }) });
    load();
  };

  if (unavailable) {
    return <Card title="Testlər"><p role="status" className="notice">Testlər hələ aktiv deyil: bazada supabase/tests.sql işə salınmalıdır.</p></Card>;
  }

  return (
    <Card title="Testlər">
      {results ? (
        <div className="space-y-3">
          <Button variant="secondary" size="sm" onClick={() => setResults(null)}>← Testlərə qayıt</Button>
          <h3 className="font-semibold">{results.title}</h3>
          <Podium students={results.students} />
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs text-neutral-500"><tr><th className="py-1 font-normal">Tələbə</th><th className="font-normal">Vəziyyət</th><th className="font-normal">Bal</th></tr></thead>
              <tbody>
                {results.students.map((s) => (
                  <tr key={s.user_id} className="border-t border-neutral-900">
                    <td className="py-1.5">{s.name}</td>
                    <td>{s.done ? "Bitirib" : "Bitirməyib"}</td>
                    <td className="tabular-nums">{s.done ? `${s.score}/${s.total}` : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <h4 className="text-sm font-semibold">Ən çox səhv edilən sözlər</h4>
          {results.missed.length === 0 ? <p className="text-sm text-neutral-500">Hələ səhv yoxdur.</p> : (
            <ul className="text-sm">{results.missed.map((m) => (
              <li key={m.en} className="flex justify-between border-t border-neutral-900 py-1.5"><span>{m.en} — {m.az}</span><span className="tabular-nums text-neutral-500">{m.wrong}/{m.answered} səhv</span></li>
            ))}</ul>
          )}
        </div>
      ) : (
        <>
          {rows && rows.length > 0 && (
            <ul className="space-y-2">
              {rows.map((t) => (
                <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-neutral-800 p-3 text-sm">
                  <span><b>{t.title}</b> <span className="text-neutral-500">· {t.words} söz · {t.done}/{t.assigned} bitirib{t.avg !== null ? ` · orta ${t.avg}%` : ""}{t.deadline ? ` · son tarix ${dateTime(t.deadline)}` : ""}</span></span>
                  <span className="flex gap-2">
                    <Button size="sm" variant="secondary" onClick={() => open(t.id)}>Nəticələr</Button>
                    <Button size="sm" variant="danger" onClick={() => remove(t.id)}>Sil</Button>
                  </span>
                </li>
              ))}
            </ul>
          )}
          <form onSubmit={create} className="space-y-3">
            <h3 className="text-sm font-semibold">Yeni test</h3>
            <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Testin adı" aria-label="Testin adı" maxLength={80} required />
            <select className="input" value={source} onChange={(e) => { setSource(e.target.value); setPicked({}); }} aria-label="Söz dəstəsi" onFocus={loadDecks}>
              <option value="">Dəstə seçin…</option>
              {[...sources.keys()].map((k) => <option key={k} value={k}>{deckLabel(k)}</option>)}
            </select>
            {deckWords.length > 0 && (
              <div>
                <p className="mb-1 text-xs text-neutral-500">Seçilib: {chosen.length} (ən çox {MAX_WORDS}). Lazımsız sözlərin işarəsini götürün.</p>
                <ul className="max-h-48 overflow-y-auto rounded-xl border border-neutral-800 p-2 text-sm">
                  {deckWords.map((w) => (
                    <li key={w.en}><label className="flex items-center gap-2 py-1">
                      <input type="checkbox" checked={picked[w.en] !== false} onChange={(e) => setPicked({ ...picked, [w.en]: e.target.checked })} />
                      {w.en} — {w.az}
                    </label></li>
                  ))}
                </ul>
              </div>
            )}
            <fieldset className="space-y-1 text-sm">
              <legend className="mb-1 text-xs text-neutral-500">Qruplar</legend>
              {groups.map((g) => <label key={g.id} className="mr-4 inline-flex items-center gap-2"><input type="checkbox" checked={gSel.includes(g.id)} onChange={() => toggle(gSel, setGSel, g.id)} />{g.name}</label>)}
              {groups.length === 0 && <p className="text-neutral-500">Əvvəlcə qrup yaradın.</p>}
            </fieldset>
            {students.length > 0 && (
              <fieldset className="space-y-1 text-sm">
                <legend className="mb-1 text-xs text-neutral-500">Ayrıca tələbələr (açıq qrupdan)</legend>
                {students.map((s) => <label key={s.id} className="mr-4 inline-flex items-center gap-2"><input type="checkbox" checked={sSel.includes(s.id)} onChange={() => toggle(sSel, setSSel, s.id)} />{s.name}</label>)}
              </fieldset>
            )}
            <fieldset className="text-sm">
              <legend className="mb-1 text-xs text-neutral-500">Sual növləri (bir neçəsini seçsəniz, qarışıq gəlir)</legend>
              {KINDS.map(([k, label]) => <label key={k} className="mr-4 inline-flex items-center gap-2"><input type="checkbox" checked={kinds.includes(k)} onChange={() => toggle(kinds, setKinds, k)} />{label}</label>)}
            </fieldset>
            <label className="block text-sm">Sual başına vaxt
              <select className="input mt-1" value={seconds} onChange={(e) => setSeconds(Number(e.target.value))}>
                <option value={0}>Vaxtsız</option>
                {[10, 20, 30, 60].map((n) => <option key={n} value={n}>{n} saniyə (tez bitirənə əlavə xal)</option>)}
              </select>
            </label>
            <label className="block text-sm">Son tarix (könüllü)
              <input className="input mt-1" type="datetime-local" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
            </label>
            <Button type="submit" loading={busy}>Testi yarat və təyin et</Button>
            {message && <p role="status" className="text-sm text-amber-300">{message}</p>}
          </form>
        </>
      )}
    </Card>
  );
}
