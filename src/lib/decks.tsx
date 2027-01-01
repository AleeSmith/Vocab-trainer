"use client";

// Məşq səhifələri üçün söz dəstəsi seçimi (baza sözləri + müəllimin dəstələri)
import React, { useEffect, useMemo, useState } from "react";
import { baseWords } from "@/lib/practice";
import { deckLabel, relevel } from "@/lib/levels";
import type { Word } from "@/app/questions";

export const ALL = "All";

export function useDecks() {
  const [mine, setMine] = useState<Word[] | null>(null);
  const [deck, setDeck] = useState(ALL);
  useEffect(() => {
    queueMicrotask(() => setDeck(localStorage.getItem("vocab_deck") || ALL));
    fetch("/api/words")
      .then((res) => res.json())
      .then((words: Word[]) => setMine(Array.isArray(words) ? words.map((w) => ({ ...w, options: [] })) : []))
      .catch(() => setMine([]));
  }, []);
  const all = useMemo(() => relevel([...baseWords, ...(mine ?? [])]), [mine]);
  const names = useMemo(() => Array.from(new Set(all.map((w) => w.deck))), [all]);
  const selected = deck === ALL || names.includes(deck) ? deck : ALL;
  const words = useMemo(() => (selected === ALL ? all : all.filter((w) => w.deck === selected)), [all, selected]);
  return { ready: mine !== null, all, names, deck: selected, setDeck, words };
}

export function DeckSelect({ names, deck, onChange }: { names: string[]; deck: string; onChange: (deck: string) => void }) {
  return (
    <select className="input" value={deck} onChange={(e) => onChange(e.target.value)} aria-label="Söz dəstəsi">
      <option value={ALL}>Bütün sözlər</option>
      {names.map((n) => (
        <option key={n} value={n}>{deckLabel(n)}</option>
      ))}
    </select>
  );
}

export const shuffled = <T,>(items: T[]) => {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
