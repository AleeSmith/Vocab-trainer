"use client";

// Əsas səhifə: davam et, dəstələr, test ayarları, statistika və reytinq
import React, { useEffect, useState } from "react";
import Link from "next/link";
import { type DeckInfo } from "@/app/DeckPicker";
import { COLUMNS, deckTable, rowQueue, SYSTEM_TITLE, TEACHER_GROUP, TEACHER_TITLE, type Child, type Group, type Row as TableRow } from "@/lib/decktable";
import { categoryLabel, deckLabel, themeOf } from "@/lib/levels";
import { dayString, seed, type Deck } from "@/lib/spaced";
import ShineBorder from "@/components/magicui/ShineBorder";
import { DAILY_GOAL } from "@/lib/daily";

type Row = { place: number; nickname: string; points: number; is_me: boolean };

// enaz / azen: hər istiqamətdə doğru cavablanan sözlərin sayı
export type DeckCard = DeckInfo & { enaz: number; azen: number };

type Props = {
  decks: DeckCard[];
  words: { id: number; deck: string }[];
  review: Deck;
  learnedIds: number[];
  selected: string;
  allValue: string;
  mistakesValue: string;
  mistakeCount: number;
  teacher: boolean; // müəllim və ya admin hesabı
  admin: boolean;
  title: string;
  position: number;
  total: number;
  learned: number;
  streak: number;
  onSelect: (deck: string) => void;
  today: number; // bu gün cavablanan söz
  ownDeck: boolean; // müəllim dəstəsi seçilib
  onStart: () => void;
  onRestart: () => void;
  settings: React.ReactNode;
};

export default function Home(props: Props) {
  const { title, position, total } = props;
  const [rows, setRows] = useState<Row[]>([]);

  useEffect(() => {
    fetch("/api/leaderboard")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => data && setRows(data.rows))
      .catch(() => {});
  }, []);

  const mine = rows.find((r) => r.is_me);
  const top = rows.slice(0, 3);
  if (mine && !top.includes(mine)) top.push(mine);
  const empty = total === 0;

  return (
    <div className="home">
      <section className="hero">
        <ShineBorder colors={["#93c5fd", "#ffffff", "#c4b5fd"]} />
        <div className="min-w-0">
          <p>{position > 0 ? "Qaldığın yerdən davam et" : "Seçilmiş dəstə"}</p>
          <h1>{title}</h1>
          <p>
            {empty ? "Bu dəstədə söz yoxdur" : props.ownDeck ? `Dəstədə ${total} söz` : props.today >= DAILY_GOAL ? `Bugünkü hədəf tamamlandı ✓ (${props.today} söz)` : `Bu gün: ${props.today} / ${DAILY_GOAL} söz`}
            {position > 0 && (
              <button type="button" onClick={props.onRestart} className="hero-reset">↺ Əvvəldən başla</button>
            )}
          </p>
        </div>
        <button type="button" onClick={props.onStart} disabled={empty}>
          {position > 0 ? "Davam et →" : "Başla →"}
        </button>
      </section>

      <section className="decks space-y-3">
        <h2>Söz dəstələri</h2>
        <HomeDecks {...props} />
      </section>

      <aside className="side space-y-4">
        <div className="panel space-y-3">
          <h2>Test ayarları</h2>
          {props.settings}
          <button type="button" onClick={props.onStart} disabled={empty} className="start">Başla</button>
        </div>
        <div className="grid grid-cols-3 gap-3 text-center">
          {[
            [props.learned, "öyrənilən söz"],
            [`${props.streak} gün`, "ardıcıl"],
            [mine ? `${mine.place}-ci` : "—", "reytinqdə"],
          ].map(([value, label]) => (
            <div key={label} className="panel stat">
              <b>{value}</b>
              <span>{label}</span>
            </div>
          ))}
        </div>
        <div className="panel space-y-2">
          <h2>Əlavə məşqlər</h2>
          <nav aria-label="Əlavə məşqlər" className="grid gap-2 text-sm">
            <Link href="/search" className="btn btn-secondary justify-start">🔎 Söz axtarışı</Link>
            <Link href="/learn" className="btn btn-secondary justify-start">🎓 Öyrən</Link>
            <Link href="/cards" className="btn btn-secondary justify-start">🃏 Flaş kartlar</Link>
            <Link href="/live" className="btn btn-secondary justify-start">🎮 Canlı sinif oyunu</Link>
            <Link href="/review" className="btn btn-secondary justify-start">🔁 Təkrar (aralıqlı təkrar)</Link>
            <Link href="/match" className="btn btn-secondary justify-start">🧩 Cüt tap</Link>
            <Link href="/listen" className="btn btn-secondary justify-start">🔊 Dinlə və seç</Link>
          </nav>
        </div>
        <div className="panel space-y-2">
          <h2>Bu ayın reytinqi</h2>
          {top.length === 0 && <p className="text-sm text-neutral-400">Bu ay hələ xal yoxdur.</p>}
          {top.map((r, i) => (
            <p key={i} className="flex justify-between gap-3 text-sm">
              <span className="truncate">{r.place}. {r.is_me ? "Siz" : r.nickname}</span>
              <span className="text-neutral-500">{r.points} xal</span>
            </p>
          ))}
        </div>
      </aside>
    </div>
  );
}

// Faiz aşağı yuvarlaqlaşdırılır ki, 100% yalnız bütün sözlər öyrənildikdə görünsün
const percent = (decks: DeckCard[], key: "enaz" | "azen") =>
  Math.floor((decks.reduce((n, d) => n + d[key], 0) / Math.max(1, decks.reduce((n, d) => n + d.total, 0))) * 100);

// Rəqəmə basanda həmin dəstənin yalnız o sütundakı sözləri «Təkrar»da açılır
function Numbers({ rows, query, label }: { rows: TableRow[]; query: Record<string, string>; label: string }) {
  return COLUMNS.map(([key, title, color]) => {
    const value = rows.reduce((n, r) => n + r[key].length, 0);
    return (
      <td key={key} className={`px-1 text-right font-bold tabular-nums ${value ? color : "text-neutral-500"}`}>
        {value && rowQueue(...rows).length ? (
          <Link href={`/review?${new URLSearchParams({ ...query, column: key })}`} className="inline-block min-w-8 py-3" aria-label={`${label}: ${title} ${value}, təkrar et`}>{value}</Link>
        ) : value}
      </td>
    );
  });
}

// Söz dəstələri cədvəli (Anki kimi): ada basanda test üçün seçilir
function HomeDecks({ decks, words, review, learnedIds, selected, allValue, mistakesValue, mistakeCount, teacher, admin, onSelect }: Props) {
  const today = dayString();
  const groups = deckTable(words, seed(review, learnedIds, today), today);
  const current = decks.find((d) => d.name === selected)?.category ?? groups[0]?.name;
  const [toggled, setToggled] = useState<Record<string, boolean>>({});
  // Admində hazır dəstələr hələlik bağlı açılır
  const [ready, setReady] = useState<boolean | null>(null);
  const showReady = ready ?? !admin;
  // Öz boş dəstələri də görünsün: sözü olmayan dəstə söz siyahısından tapılmır
  const [mine, setMine] = useState<{ id: string; name: string; words: unknown[] }[]>([]);
  useEffect(() => {
    if (!teacher) return;
    fetch("/api/teacher?decks=1")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => Array.isArray(data) && setMine(data))
      .catch(() => {});
  }, [teacher]);
  const emptyDecks = mine.filter((d) => d.words?.length === 0);

  const directions = (list: DeckCard[]) => (
    <td className="hidden whitespace-nowrap pr-3 text-right text-xs tabular-nums text-neutral-500 sm:table-cell">
      {percent(list, "enaz")}% · {percent(list, "azen")}%
    </td>
  );
  const pick = (value: string, label: string, bold = false) => (
    <button type="button" aria-pressed={selected === value} onClick={() => onSelect(value)}
      className={`cursor-pointer py-3 text-left underline-offset-4 hover:underline ${bold ? "font-semibold" : ""} ${selected === value ? "underline" : ""}`}>
      {label}
    </button>
  );
  const tone = (value: string) => `border-b border-neutral-800 ${selected === value ? "bg-neutral-800" : ""}`;

  const own = groups.find((g) => g.name === TEACHER_GROUP);
  const category = (title: string) => (
    <tr className="border-b border-neutral-800">
      <th scope="colgroup" colSpan={5} className="pb-1 pt-4 text-left text-xs font-bold uppercase tracking-wide text-neutral-400">{title}</th>
    </tr>
  );
  // Böyük mövzu açılır, test üçün onun hissəsi seçilir
  const theme = (g: Group, c: Child) => {
    if (!c.parts) return child(g, c);
    const inTheme = decks.filter((d) => d.category === g.name && c.parts!.some((p) => p.name === d.range));
    const key = `${g.name} ${c.name}`;
    const shown = toggled[key] ?? inTheme.some((d) => d.name === selected);
    return (
      <React.Fragment key={c.name}>
        <tr className="anim-open border-b border-neutral-800">
          <th scope="row" className="pl-5 text-left font-normal">
            <button type="button" aria-expanded={shown} className="cursor-pointer py-3 text-left"
              onClick={() => setToggled((t) => ({ ...t, [key]: !shown }))}>
              {c.name} <span className="ml-1 whitespace-nowrap text-xs text-neutral-500">{c.words} söz · {c.parts.length} hissə {shown ? "▾" : "▸"}</span>
            </button>
          </th>
          {directions(inTheme)}
          <Numbers rows={[c]} query={{ group: g.name, deck: c.name }} label={`${g.name} · ${c.name}`} />
        </tr>
        {shown && c.parts.map((p) => child(g, p, true))}
      </React.Fragment>
    );
  };
  const child = (g: Group, c: TableRow, part = false) => {
    const info = decks.find((d) => d.category === g.name && (d.range === c.name || d.name === c.name));
    if (!info) return null;
    const childName = c.name.replace(/^★ /, "");
    return (
      <tr key={c.name} className={`anim-open ${tone(info.name)}`}>
        <th scope="row" className={`text-left font-normal ${part ? "pl-9" : "pl-5"}`}>
          {pick(info.name, childName)}
          {themeOf(info.name) && <span className="ml-2 whitespace-nowrap text-xs text-neutral-500">{c.words} söz</span>}
        </th>
        {directions([info])}
        <Numbers rows={[c]} query={{ group: g.name, deck: c.name }} label={g.name === TEACHER_GROUP ? `${categoryLabel(g.name)} ${childName}` : deckLabel(info.name)} />
      </tr>
    );
  };

  return (
    <div className="card !p-3">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-neutral-800 text-xs text-neutral-500">
            <th scope="col" className="py-2 text-left">Dəstə</th>
            <th scope="col" className="hidden pr-3 text-right sm:table-cell">EN→AZ · AZ→EN</th>
            {COLUMNS.map(([key, title]) => <th scope="col" key={key} className="px-1 py-2 text-right">{title}</th>)}
          </tr>
        </thead>
        <tbody>
          <tr className="border-b border-neutral-800">
            <th scope="colgroup" colSpan={5} className="text-left">
              <button type="button" aria-expanded={showReady} onClick={() => setReady(!showReady)}
                className="cursor-pointer pb-1 pt-4 text-left text-xs font-bold uppercase tracking-wide text-neutral-400">
                <span aria-hidden className="inline-block w-5">{showReady ? "▾" : "▸"}</span>{SYSTEM_TITLE}
              </button>
            </th>
          </tr>
          {showReady && groups.filter((g) => g.name !== TEACHER_GROUP).map((g) => {
            const shown = toggled[g.name] ?? g.name === current;
            const label = categoryLabel(g.name);
            const inGroup = decks.filter((d) => d.category === g.name);
            return (
              <React.Fragment key={g.name}>
                <tr className="border-b border-neutral-800">
                  <th scope="row" className="text-left font-normal">
                    <button type="button" aria-expanded={shown} className="cursor-pointer py-3 text-left"
                      onClick={() => setToggled((t) => ({ ...t, [g.name]: !shown }))}>
                      <span aria-hidden className="inline-block w-5 text-neutral-500">{shown ? "▾" : "▸"}</span>
                      <span className="font-semibold">{label}</span>
                      <span className="ml-2 whitespace-nowrap text-xs text-neutral-500">{g.words} söz</span>
                    </button>
                  </th>
                  {directions(inGroup)}
                  <Numbers rows={[g]} query={{ group: g.name }} label={label} />
                </tr>
                {shown && g.children.map((c) => theme(g, c))}
              </React.Fragment>
            );
          })}
          {category(TEACHER_TITLE)}
          {own?.children.map((c) => child(own, c))}
          {emptyDecks.map((d) => (
            <tr key={d.id} className="border-b border-neutral-800">
              <td colSpan={5} className="py-3 pl-5">
                {d.name} <span className="ml-2 text-xs text-neutral-500">0 söz</span>{" "}
                <Link href="/teacher" className="ml-2 underline underline-offset-4">Söz əlavə edin</Link>
              </td>
            </tr>
          ))}
          {!own && emptyDecks.length === 0 && (
            <tr className="border-b border-neutral-800">
              <td colSpan={5} className="py-3 pl-5 text-neutral-500">
                Hələ müəllim dəstəsi yoxdur.{" "}
                <Link href={teacher ? "/teacher" : "/me"} className="underline underline-offset-4">
                  {teacher ? "Müəllim panelində yaradın" : "Qrup kodu ilə qoşulun"}
                </Link>
              </td>
            </tr>
          )}
          <tr className={tone(mistakesValue)}>
            <th scope="row" className="text-left font-normal">
              {pick(mistakesValue, "Səhv etdiklərim", true)}
              <span className="ml-2 whitespace-nowrap text-xs text-neutral-500">{mistakeCount} söz</span>
            </th>
            <td className="hidden sm:table-cell" />
            <td colSpan={3} />
          </tr>
          <tr className={selected === allValue ? "bg-neutral-800" : ""}>
            <th scope="row" className="text-left font-normal">{pick(allValue, "Bütün sözlər", true)}</th>
            <td className="hidden sm:table-cell" />
            <Numbers rows={groups} query={{ all: "1" }} label="Bütün sözlər" />
          </tr>
        </tbody>
      </table>
    </div>
  );
}
