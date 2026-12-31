"use client";

// Əsas səhifə: davam et, dəstələr, test ayarları, statistika və reytinq
import React, { useEffect, useState } from "react";
import Link from "next/link";
import { categoryLabel, type DeckInfo } from "@/app/DeckPicker";
import ShineBorder from "@/components/magicui/ShineBorder";
import { DAILY_GOAL } from "@/lib/daily";
import WordOfDay from "@/app/WordOfDay";

type Row = { place: number; nickname: string; points: number; is_me: boolean };

// enaz / azen: hər istiqamətdə doğru cavablanan sözlərin sayı
export type DeckCard = DeckInfo & { enaz: number; azen: number };

type Props = {
  decks: DeckCard[];
  selected: string;
  allValue: string;
  mistakesValue: string;
  mistakeCount: number;
  title: string;
  position: number;
  total: number;
  learned: number;
  streak: number;
  onSelect: (deck: string) => void;
  today: number; // bu gün cavablanan söz
  onStart: () => void;
  onRestart: () => void;
  settings: React.ReactNode;
};

export default function Home(props: Props) {
  const { decks, selected, allValue, mistakesValue, mistakeCount, title, position, total } = props;
  const categories = Array.from(new Set(decks.map((d) => d.category)));
  const [chosenTab, setTab] = useState<string | null>(null);
  const tab = chosenTab ?? decks.find((d) => d.name === selected)?.category ?? categories[0];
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

  // 100% yalnız bütün sözlər öyrənildikdə görünsün deyə aşağı yuvarlaqlaşdırılır
  const bar = (label: string, done: number, total: number) => {
    const percent = Math.floor((done / total) * 100);
    return (
      <span className="dir-bar">
        <small>{label}</small>
        <span className="meter"><i style={{ width: `${percent}%` }} /></span>
        <small>{percent}%</small>
      </span>
    );
  };

  const tile = (name: string, label: string, note: string, deck?: DeckCard) => (
    <button key={name} type="button" aria-pressed={selected === name} onClick={() => props.onSelect(name)} className="deck-tile">
      <span className="flex items-baseline justify-between gap-2">
        <b>{label}</b>
        <small>{note}</small>
      </span>
      {deck && bar("EN → AZ", deck.enaz, deck.total)}
      {deck && bar("AZ → EN", deck.azen, deck.total)}
    </button>
  );

  return (
    <div className="home">
      <div className="home-top">
      <section className="hero">
        <ShineBorder colors={["#93c5fd", "#ffffff", "#c4b5fd"]} />
        <div className="min-w-0">
          <p>{position > 0 ? "Qaldığın yerdən davam et" : "Seçilmiş dəstə"}</p>
          <h1>{title}</h1>
          <p>
            {empty ? "Bu dəstədə söz yoxdur" : props.today >= DAILY_GOAL ? `Bugünkü hədəf tamamlandı ✓ (${props.today} söz)` : `Bu gün: ${props.today} / ${DAILY_GOAL} söz`}
            {position > 0 && (
              <button type="button" onClick={props.onRestart} className="hero-reset">↺ Əvvəldən başla</button>
            )}
          </p>
        </div>
        <button type="button" onClick={props.onStart} disabled={empty}>
          {position > 0 ? "Davam et →" : "Başla →"}
        </button>
      </section>

      <WordOfDay />
      </div>

      <section className="decks space-y-3">
        <h2>Söz dəstələri</h2>
        <div className="grid grid-cols-2 gap-3">
          {tile(allValue, "Bütün sözlər", "Hamısı")}
          {tile(mistakesValue, "Səhv etdiklərim", `${mistakeCount} söz`)}
        </div>
        <div role="group" aria-label="Bölmə" className="flex flex-wrap gap-2">
          {categories.map((c) => (
            <button key={c} type="button" aria-pressed={tab === c} onClick={() => setTab(c)} className="chip">
              {categoryLabel(c)}
            </button>
          ))}
        </div>
        <div className="deck-grid">
          {decks
            .filter((d) => d.category === tab)
            .map((d) => tile(d.name, d.category === "Müəllim" ? d.name : d.range, `${d.total} söz`, d))}
        </div>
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
