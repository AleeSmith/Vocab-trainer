"use client";

// Ətraflı şagird hesabatı: müəllim, admin və «Nəticələrim» səhifəsi işlədir
import React, { useEffect, useState } from "react";
import { Card, Totals, percent } from "@/app/Report";
import wordsData from "@/app/data/words.json";

type Kind = { kind: string; answers: number; correct: number; ms: number | null };
type Hard = { id: number; en: string; answers: number; wrong: number; ms: number | null; given: string[]; trend: number };
type Assigned = { deck: string; due: string; total: number; done: number };

type Data = {
  name: string;
  group: { id: string; name: string; branch: string } | null;
  lastActive: string | null;
  totals: { answers: number; correct: number; words: number; ms: number | null; activeDays: number };
  week: { answers: number; correct: number; prevAnswers: number; prevCorrect: number; ms: number | null; prevMs: number | null };
  streak: { current: number; best: number };
  sessions: { count: number; minutes: number };
  skips: number;
  weeks: { from: string; answers: number; correct: number; groupAnswers: number; groupCorrect: number }[];
  kinds: Kind[];
  unknownKind: number;
  heat: { day: number; slot: number; answers: number }[];
  states: { mastered: number; learning: number; hard: number };
  decks: { deck: string; practiced: number; known: number; mastered: number }[];
  stale: { id: number; en: string }[];
  hardest: Hard[];
  teacherWords: Record<string, string>;
  rank: { place: number; size: number } | null;
  assignments: Assigned[];
};

const KINDS: Record<string, string> = {
  en2az: "İngilis → Azərbaycan",
  az2en: "Azərbaycan → İngilis",
  cloze: "Cümlə tamamlama",
  write: "Yazı",
};
const PERIODS = [["7", "7 gün"], ["30", "30 gün"], ["all", "Hamısı"]] as const;
const DAYS = ["B.e", "Ç.a", "Ç", "C.a", "C", "Ş", "B"];
// Bir rəngin açıqdan tündə pillələri
const RAMP = ["#eadfc6", "#e0c58e", "#c79a4a", "#9a6b1f", "#5e3f0e"];

const AZ = new Map(wordsData.map((w) => [w.id, w.az]));
const DECK_SIZE = new Map<string, number>();
for (const w of wordsData) DECK_SIZE.set(w.deck, (DECK_SIZE.get(w.deck) ?? 0) + 1);

const seconds = (ms: number | null) => (ms == null ? "—" : `${(ms / 1000).toFixed(1)} san`);
const shortDate = (iso: string) => `${iso.slice(8, 10)}.${iso.slice(5, 7)}`;
const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Baku" });
const rate = (correct: number, answers: number) => Math.round((correct / answers) * 100);

type Note = { good: boolean; text: string };

// Müəllimin ilk baxdığı hissə: bir neçə cümlə ilə vəziyyət
function summary(d: Data): Note[] {
  if (!d.lastActive) return [{ good: false, text: "Hələ heç bir cavab verməyib." }];
  const w = d.week;
  const notes: Note[] = [];
  if (!w.answers) {
    notes.push({ good: false, text: "Son 7 gündə cavab verməyib." });
  } else if (w.answers >= 10 && w.prevAnswers >= 10) {
    const now = rate(w.correct, w.answers);
    const before = rate(w.prevCorrect, w.prevAnswers);
    notes.push({
      good: now - before > -5,
      text: `Dəqiqlik bir həftədə ${before}% → ${now}%: ${now - before >= 5 ? "yüksəlib" : now - before <= -5 ? "düşüb" : "sabitdir"}.`,
    });
  } else {
    notes.push({ good: true, text: `Son 7 gündə ${w.answers} cavab, ${rate(w.correct, w.answers)}% doğru.` });
  }
  const weak = d.kinds.filter((k) => k.answers >= 10 && k.correct / k.answers < 0.7)
    .sort((a, b) => a.correct / a.answers - b.correct / b.answers)[0];
  if (weak) notes.push({ good: false, text: `«${KINDS[weak.kind] ?? weak.kind}» sualları zəifdir (${rate(weak.correct, weak.answers)}%).` });
  if (d.stale.length >= 5) {
    notes.push({ good: false, text: `${d.stale.length >= 100 ? "100-dən çox" : d.stale.length} söz 7 gündən çoxdur təkrarlanmayıb.` });
  }
  const late = d.assignments.filter((a) => a.due < today() && a.done < a.total).length;
  if (late) notes.push({ good: false, text: `${late} tapşırığın vaxtı keçib, tamamlanmayıb.` });
  return notes;
}

function parentText(d: Data, period: string) {
  const t = d.totals;
  return [
    `${d.name} — ingilis sözləri üzrə hesabat (${period === "all" ? "bütün dövr" : `son ${period} gün`}, ${shortDate(today())})`,
    `Cavab: ${t.answers}, doğru: ${percent(t.correct, t.answers)}`,
    `Aktiv gün: ${t.activeDays}. Möhkəm öyrənilən söz: ${d.states.mastered}`,
    ...summary(d).map((n) => `• ${n.text}`),
    ...d.assignments.slice(0, 3).map((a) => `Tapşırıq «${a.deck}» (${shortDate(a.due)}-dək): ${a.done}/${a.total}`),
  ].join("\n");
}

// Excel üçün CSV; =, +, -, @ ilə başlayan mətn düstur kimi oxunmasın
function download(d: Data) {
  const cell = (v: string | number) => {
    const s = String(v);
    return `"${(typeof v === "string" && /^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
  };
  const rows: (string | number)[][] = [
    ["Şagird", d.name],
    ["Cavab", d.totals.answers],
    ["Doğru", d.totals.correct],
    ["Aktiv gün", d.totals.activeDays],
    ["Möhkəm söz", d.states.mastered],
    [],
    ["Dəstə", "İşlədiyi söz", "Doğru bildiyi", "Möhkəm"],
    ...d.decks.map((x) => [x.deck, x.practiced, x.known, x.mastered]),
    [],
    ["Çətin söz", "Tərcümə", "Səhv", "Cavab", "Səhv cavabları"],
    ...d.hardest.map((h) => [h.en, AZ.get(h.id) ?? d.teacherWords[h.id] ?? "", h.wrong, h.answers, h.given.join(", ")]),
  ];
  const csv = "\uFEFF" + rows.map((r) => r.map(cell).join(";")).join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `${d.name}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const button = "rounded-xl border border-neutral-800 px-3 py-2 text-sm cursor-pointer disabled:opacity-40";
const primary = "rounded-xl bg-neutral-100 px-3 py-2 text-sm font-medium text-neutral-950 cursor-pointer disabled:opacity-40";

function Weeks({ weeks, name }: { weeks: Data["weeks"]; name: string }) {
  const x = (i: number) => 36 + i * (470 / Math.max(weeks.length - 1, 1));
  const y = (v: number) => 10 + (100 - v) * 1.2;
  const points = (pick: (w: Data["weeks"][number]) => number | null) =>
    weeks.map((w, i) => ({ i, w, v: pick(w) })).filter((p): p is typeof p & { v: number } => p.v !== null);
  const mine = points((w) => (w.answers ? rate(w.correct, w.answers) : null));
  const group = points((w) => (w.groupAnswers ? rate(w.groupCorrect, w.groupAnswers) : null));
  const path = (list: { i: number; v: number }[]) => list.map((p) => `${x(p.i)},${y(p.v)}`).join(" ");
  return (
    <Card title="Dəqiqlik, son 7 həftə">
      {mine.length === 0 ? (
        <p className="text-sm text-neutral-500">Bu dövrdə cavab yoxdur.</p>
      ) : (
        <>
          <svg viewBox="0 0 520 160" className="w-full max-w-2xl" role="img" aria-label="Həftəlik dəqiqlik qrafiki">
            {[0, 50, 100].map((v) => (
              <g key={v}>
                <line x1="36" x2="506" y1={y(v)} y2={y(v)} stroke="#e2d5ba" />
                <text x="0" y={y(v) + 4} fontSize="11" fill="#776b54">{v}%</text>
              </g>
            ))}
            {weeks.map((w, i) => (
              <text key={w.from} x={x(i)} y="152" fontSize="11" fill="#776b54" textAnchor="middle">{shortDate(w.from)}</text>
            ))}
            {group.length > 0 && <polyline points={path(group)} fill="none" stroke="#776b54" strokeWidth="2" strokeDasharray="5 4" />}
            <polyline points={path(mine)} fill="none" stroke="#9a6b1f" strokeWidth="2" />
            {mine.map((p) => (
              <circle key={p.w.from} cx={x(p.i)} cy={y(p.v)} r="4.5" fill="#9a6b1f" stroke="#fffaf0" strokeWidth="2">
                <title>{`${shortDate(p.w.from)} həftəsi: ${p.v}% (${p.w.answers} cavab)`}</title>
              </circle>
            ))}
          </svg>
          {group.length > 0 && (
            <p className="flex gap-4 text-xs text-neutral-500">
              <span><i className="mr-1.5 inline-block w-4 border-t-2 border-[#9a6b1f] align-middle" />{name}</span>
              <span><i className="mr-1.5 inline-block w-4 border-t-2 border-dashed border-[#776b54] align-middle" />Qrup</span>
            </p>
          )}
        </>
      )}
    </Card>
  );
}

function Heat({ heat }: { heat: Data["heat"] }) {
  const peak = Math.max(1, ...heat.map((h) => h.answers));
  const at = new Map(heat.map((h) => [`${h.day}-${h.slot}`, h.answers]));
  return (
    <Card title="Nə vaxt işləyir">
      <div className="space-y-0.5">
        {DAYS.map((label, d) => (
          <div key={label} className="grid items-center gap-0.5" style={{ gridTemplateColumns: "2rem repeat(12, 1fr)" }}>
            <span className="text-xs text-neutral-500">{label}</span>
            {Array.from({ length: 12 }, (_, slot) => {
              const n = at.get(`${d + 1}-${slot}`) ?? 0;
              return (
                <i key={slot} title={`${label} ${slot * 2}:00–${slot * 2 + 2}:00: ${n} cavab`} className="block h-4 rounded-sm"
                  style={{ background: RAMP[n ? Math.ceil((n / peak) * 4) : 0] }} />
              );
            })}
          </div>
        ))}
        <div className="flex justify-between pl-8 text-xs text-neutral-500">
          <span>00:00</span><span>12:00</span><span>24:00</span>
        </div>
      </div>
      <p className="text-xs text-neutral-500">Tünd rəng = çox cavab (Bakı vaxtı).</p>
    </Card>
  );
}

type Props = {
  id?: string; // boşdursa öz hesabatı
  onClose?: () => void;
  teach?: boolean; // müəllim panelindən açılıbsa, tövsiyə düymələri görünür
};

export default function StudentInsights({ id, onClose, teach }: Props) {
  const [period, setPeriod] = useState<string>("30");
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");
  const [parent, setParent] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let current = true;
    fetch(`/api/insights?days=${period}${id ? `&student=${id}` : ""}`)
      .then(async (res) => {
        const body = await res.json();
        if (!current) return;
        if (res.ok) {
          setData(body);
          setError("");
        } else setError("Hesabatı oxumaq olmadı, bir az sonra yoxlayın.");
      })
      .catch(() => current && setError("Şəbəkə xətası"));
    return () => {
      current = false;
    };
  }, [id, period]);

  const header = (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h2 className="text-lg font-semibold">{data?.name ?? "Hesabat"}</h2>
        {data && (
          <p className="text-xs text-neutral-500">
            {data.group ? `${data.group.name} qrupu · ${data.group.branch} filialı · ` : ""}
            son aktivlik: {data.lastActive ? new Date(data.lastActive).toLocaleDateString("az-AZ") : "—"}
          </p>
        )}
      </div>
      <div className="no-print flex flex-wrap items-center gap-2">
        <div role="group" aria-label="Dövr" className="flex gap-1 rounded-xl bg-neutral-900 p-1 text-sm">
          {PERIODS.map(([value, label]) => (
            <button key={value} type="button" aria-pressed={period === value}
              onClick={() => { setPeriod(value); setParent(""); }}
              className={`rounded-lg px-3 py-1 cursor-pointer ${period === value ? "bg-neutral-100 text-neutral-950" : "text-neutral-400"}`}>
              {label}
            </button>
          ))}
        </div>
        {onClose && <button type="button" onClick={onClose} className={button}>Bağla ✕</button>}
      </div>
    </div>
  );

  if (!data) {
    return (
      <div className="space-y-4">
        {header}
        <p role="status" className="text-sm text-neutral-400">{error || "Yüklənir..."}</p>
      </div>
    );
  }

  const t = data.totals;
  const w = data.week;
  const change = (now: number, before: number, unit: string) =>
    now === before ? "" : ` ${now > before ? "▲" : "▼"} ${Math.abs(now - before)}${unit}`;
  const seen = data.states.mastered + data.states.learning + data.states.hard;
  const states = [
    ["Möhkəm öyrənilib", data.states.mastered, RAMP[4]],
    ["Öyrənilir", data.states.learning, RAMP[3]],
    ["Çətin", data.states.hard, RAMP[2]],
  ] as const;
  const meaning = (wordId: number) => AZ.get(wordId) ?? data.teacherWords[wordId];

  // Seçilmiş sözlərdən dəstə yaradıb bir həftəlik tapşırıq verir
  const assignWords = async (label: string, list: { id: number; en: string }[]) => {
    const words = list.flatMap((x) => (meaning(x.id) ? [{ en: x.en, az: meaning(x.id) }] : []));
    if (!data.group || !id || !words.length) return;
    if (!window.confirm(`${words.length} sözlük dəstə yaradılıb ${data.name} üçün 7 günlük tapşırıq verilsin? Dəstəni qrupdakı hamı görə biləcək.`)) return;
    setBusy(true);
    setMessage("");
    const send = async (body: object) => {
      const res = await fetch("/api/teacher", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error();
      return (await res.json()).id as string;
    };
    try {
      const stamp = new Date().toLocaleTimeString("az-AZ", { hour: "2-digit", minute: "2-digit" });
      const name = `${data.name.slice(0, 18)} ${label} ${shortDate(today())} ${stamp}`.slice(0, 40);
      const deckId = await send({ action: "createDeck", name });
      await send({ action: "addWords", deck: deckId, words });
      const due = new Date(Date.now() + 7 * 86_400_000).toLocaleDateString("en-CA", { timeZone: "Asia/Baku" });
      await send({ action: "assign", group: data.group.id, student: id, deckId, due });
      setMessage(`«${name}» dəstəsi yaradıldı və tapşırıq verildi.`);
    } catch {
      setMessage("Alınmadı, yenidən yoxlayın.");
    }
    setBusy(false);
  };

  return (
    <div className="space-y-4">
      {header}
      {error && <p role="status" className="text-sm text-amber-300">{error}</p>}

      <Card title="Qısa nəticə">
        <ul className="space-y-1 text-sm">
          {summary(data).map((n) => (
            <li key={n.text} className={n.good ? "" : "text-amber-300"}>{n.good ? "✓" : "⚠"} {n.text}</li>
          ))}
        </ul>
      </Card>

      <Totals
        items={[
          ["Cavab", t.answers],
          ["Doğru", percent(t.correct, t.answers)],
          [`Son 7 gündə doğru${w.answers && w.prevAnswers ? change(rate(w.correct, w.answers), rate(w.prevCorrect, w.prevAnswers), "%") : ""}`, percent(w.correct, w.answers)],
          ["Möhkəm öyrənilən", data.states.mastered],
          [`Tipik cavab vaxtı${w.ms != null && w.prevMs != null ? (w.ms < w.prevMs ? " · sürətlənib" : w.ms > w.prevMs ? " · yavaşlayıb" : "") : ""}`, seconds(t.ms)],
          [`Ardıcıl gün · rekord ${data.streak.best}`, data.streak.current],
          ["Qrupda yeri (ay xalı)", data.rank ? `${data.rank.place} / ${data.rank.size}` : "—"],
          [`Sessiya · cəmi ${data.sessions.minutes} dəq`, data.sessions.count],
          ["Keçdiyi sual", data.skips],
          ["Aktiv gün", t.activeDays],
        ]}
      />

      <Weeks weeks={data.weeks} name={data.name} />

      <div className="grid gap-4 md:grid-cols-2">
        <Card title="Sözlərin vəziyyəti">
          {seen > 0 && (
            <div className="flex h-4 gap-0.5">
              {states.map(([label, n, color]) => n > 0 && (
                <i key={label} title={`${label}: ${n}`} className="block rounded-sm" style={{ flex: n, background: color }} />
              ))}
            </div>
          )}
          <ul className="space-y-1 text-sm">
            {states.map(([label, n, color]) => (
              <li key={label} className="flex items-center gap-2">
                <i className="block h-3 w-3 rounded-sm" style={{ background: color }} />
                {label}
                <span className="ml-auto tabular-nums">{n}</span>
              </li>
            ))}
            <li className="flex justify-between text-neutral-500">
              <span>7 gündən çoxdur təkrarlanmayıb</span><span>{data.stale.length}{data.stale.length >= 100 ? "+" : ""}</span>
            </li>
            <li className="flex justify-between text-neutral-500">
              <span>Əsas bazada hələ baxılmayıb (təxminən)</span><span>{Math.max(0, wordsData.length - seen)}</span>
            </li>
          </ul>
          <p className="text-xs text-neutral-500">
            Möhkəm: ən azı 2 ayrı gündə doğru və sonuncu cavabı da doğru. Çətin: sonuncu cavabı səhv və ya səhvi yarıdan çox.
          </p>
        </Card>

        <Card title="Sual tipinə görə">
          {data.kinds.length === 0 && <p className="text-sm text-neutral-500">Bu dövrdə məlumat yoxdur.</p>}
          {data.kinds.map((k) => (
            <div key={k.kind} className="text-sm">
              <div className="mb-1 flex justify-between gap-2">
                <span>{KINDS[k.kind] ?? k.kind}</span>
                <span className="shrink-0 text-xs text-neutral-500">{percent(k.correct, k.answers)} · {k.answers} cavab · {seconds(k.ms)}</span>
              </div>
              <div className="h-2 rounded bg-neutral-900">
                <div className="h-full rounded" style={{ width: `${rate(k.correct, k.answers)}%`, background: RAMP[3] }} />
              </div>
            </div>
          ))}
          {data.unknownKind > 0 && (
            <p className="text-xs text-neutral-500">{data.unknownKind} köhnə cavabda sual tipi yazılmayıb.</p>
          )}
        </Card>
      </div>

      <Heat heat={data.heat} />

      <Card title="Ən çətin sözlər">
        {data.hardest.length === 0 ? (
          <p className="text-sm text-neutral-500">Bu dövrdə səhv yoxdur.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full whitespace-nowrap text-left text-sm">
              <thead className="text-xs text-neutral-500">
                <tr>{["Söz", "Səhv", "Səhv cavabları", "Orta vaxt", "Gedişat"].map((h) => <th key={h} className="py-1.5 pr-4 font-normal">{h}</th>)}</tr>
              </thead>
              <tbody>
                {data.hardest.map((h) => (
                  <tr key={h.id} className="border-t border-neutral-900">
                    <td className="py-2 pr-4">
                      <span lang="en" className="font-medium">{h.en}</span>
                      <span className="block text-xs text-neutral-500">{meaning(h.id)}</span>
                    </td>
                    <td className="pr-4 tabular-nums">{h.wrong} / {h.answers}</td>
                    <td className="pr-4">{h.given.join(", ") || "—"}</td>
                    <td className="pr-4">{seconds(h.ms)}</td>
                    <td className={h.trend > 0 ? "text-emerald-300" : h.trend < 0 ? "text-rose-300" : "text-neutral-500"}>
                      {h.trend > 0 ? "▲ yaxşılaşır" : h.trend < 0 ? "▼ pisləşir" : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {data.assignments.length > 0 && (
        <Card title="Tapşırıqlar">
          <ul className="space-y-1 text-sm">
            {data.assignments.map((a, i) => (
              <li key={i} className="flex justify-between gap-3">
                <span>{a.deck} <span className="text-xs text-neutral-500">{shortDate(a.due)}-dək</span></span>
                <span className={a.done >= a.total && a.total > 0 ? "text-emerald-300" : a.due < today() ? "text-rose-300" : "text-neutral-400"}>
                  {a.done}/{a.total}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card title="Dəstələr üzrə irəliləyiş">
        {data.decks.length === 0 && <p className="text-sm text-neutral-500">Hələ heç bir dəstəyə başlamayıb.</p>}
        {[...data.decks].sort((a, b) => a.deck.localeCompare(b.deck, "az", { numeric: true })).map((d) => {
          // Müəllim dəstəsinin ümumi ölçüsü burada məlum deyil: işlədiyi sözlərə görə göstərilir
          const size = DECK_SIZE.get(d.deck) ?? d.practiced;
          return (
            <div key={d.deck} className="text-sm">
              <div className="flex justify-between gap-3">
                <span>{d.deck}</span>
                <span className="shrink-0 text-neutral-400">doğru {d.known}/{size} · möhkəm {d.mastered}</span>
              </div>
              <div className="h-1.5 rounded bg-neutral-900">
                <div className="h-full rounded" style={{ width: `${Math.min(100, (d.known / size) * 100)}%`, background: RAMP[3] }} />
              </div>
            </div>
          );
        })}
      </Card>

      <div className="no-print">
        <Card title="Addımlar">
          <div className="flex flex-wrap gap-2">
            {teach && data.group && data.hardest.length > 0 && (
              <button type="button" disabled={busy} className={primary} onClick={() => assignWords("səhvlər", data.hardest)}>
                Çətin sözləri tapşır
              </button>
            )}
            {teach && data.group && data.stale.length > 0 && (
              <button type="button" disabled={busy} className={primary} onClick={() => assignWords("təkrar", data.stale)}>
                Köhnəlmiş sözləri təkrar tapşır
              </button>
            )}
            <button type="button" className={button} onClick={() => setParent(parentText(data, period))}>Valideyn üçün xülasə</button>
            <button type="button" className={button} onClick={() => download(data)}>Excel (CSV)</button>
            <button type="button" className={button} onClick={() => window.print()}>Çap / PDF</button>
          </div>
          {message && <p role="status" className="text-sm text-amber-300">{message}</p>}
          {parent && (
            <div className="space-y-2">
              <textarea readOnly value={parent} rows={8} aria-label="Valideyn üçün xülasə" onFocus={(e) => e.target.select()}
                className="w-full rounded-xl border border-neutral-800 bg-neutral-900 p-3 text-sm" />
              <button type="button" className={button}
                onClick={() => navigator.clipboard.writeText(parent).then(() => setMessage("Kopyalandı."), () => setMessage("Kopyalamaq olmadı, mətni seçib kopyalayın."))}>
                Kopyala
              </button>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
