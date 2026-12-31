// Müəllim sözləri hazır bazadan işarə qoyub öz dəstəsinə əlavə edir
"use client";

import React, { useMemo, useState } from "react";
import { categoryLabel } from "@/app/DeckPicker";
import { baseWords, useBankWords } from "@/lib/practice";
import { searchWords } from "@/lib/wordtools";
import type { Word } from "./files";

// "Adjectives 1-50" -> "Sifətlər 1-50"
const sectionLabel = (deck: string) => {
  const match = /^(.*) (\d+-\d+)$/.exec(deck);
  return match ? `${categoryLabel(match[1])} ${match[2]}` : categoryLabel(deck);
};
const key = (en: string) => en.trim().toLowerCase();

type Props = {
  deckName: string;
  existing: Word[]; // dəstədə artıq olan sözlər
  busy: boolean;
  onAdd: (words: Word[]) => Promise<boolean>;
};

export default function Picker({ deckName, existing, busy, onAdd }: Props) {
  const bank = useBankWords();
  const sections = useMemo(() => Array.from(new Set(bank.map((w) => w.deck))), [bank]);
  const [section, setSection] = useState(baseWords[0].deck);
  const [query, setQuery] = useState("");
  // Seçim bölmə və axtarış dəyişəndə də qalır
  const [picked, setPicked] = useState<Map<string, Word>>(new Map());

  const have = useMemo(() => new Set(existing.map((w) => key(w.en))), [existing]);
  const list = useMemo(() => {
    const found = query.trim() ? searchWords(bank, query, 50) : bank.filter((w) => w.deck === section);
    return Array.from(new Map(found.map((w) => [key(w.en), w])).values());
  }, [bank, query, section]);
  const free = list.filter((w) => !have.has(key(w.en)));
  const allPicked = free.length > 0 && free.every((w) => picked.has(key(w.en)));
  const chosen = Array.from(picked.values()).filter((w) => !have.has(key(w.en)));

  const toggle = (words: Word[], on: boolean) => {
    const next = new Map(picked);
    for (const w of words) {
      if (on) next.set(key(w.en), { en: w.en, az: w.az });
      else next.delete(key(w.en));
    }
    setPicked(next);
  };

  return (
    <div className="space-y-2">
      <input type="search" className="input" value={query} onChange={(e) => setQuery(e.target.value)}
        placeholder="Söz axtar" aria-label="Bazada söz axtar" />
      {!query.trim() && (
        <select className="input" value={section} onChange={(e) => setSection(e.target.value)} aria-label="Bazanın bölməsi">
          {sections.map((s) => <option key={s} value={s}>{sectionLabel(s)}</option>)}
        </select>
      )}
      {list.length === 0 ? (
        <p role="status" className="text-sm text-neutral-500">Bazada belə söz tapılmadı.</p>
      ) : (
        <div className="max-h-80 overflow-y-auto rounded-xl border border-neutral-800 text-sm">
          <label className="flex cursor-pointer items-center gap-3 px-3 py-2 font-semibold">
            <input type="checkbox" checked={allPicked} disabled={free.length === 0} onChange={(e) => toggle(free, e.target.checked)} />
            Hamısını seç ({free.length})
          </label>
          <ul>
            {list.map((w) => {
              const added = have.has(key(w.en));
              return (
                <li key={w.id} className="border-t border-neutral-800">
                  <label className="flex cursor-pointer items-center gap-3 px-3 py-2">
                    <input type="checkbox" disabled={added} checked={added || picked.has(key(w.en))}
                      onChange={(e) => toggle([w], e.target.checked)} />
                    <b className="w-24 shrink-0 break-words sm:w-44" lang="en">{w.en}</b>
                    <span className="min-w-0 flex-1 break-words text-neutral-400">{w.az}</span>
                    {added && <span className="shrink-0 text-xs text-neutral-500">dəstədə var</span>}
                  </label>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      <button type="button" className="btn" disabled={busy || chosen.length === 0}
        onClick={async () => { if (await onAdd(chosen)) setPicked(new Map()); }}>
        {chosen.length ? `«${deckName}» dəstəsinə ${chosen.length} söz əlavə et` : "Əlavə ediləcək sözləri seçin"}
      </button>
    </div>
  );
}
