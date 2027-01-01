"use client";

import React, { useRef, useState } from "react";

export type DeckInfo = {
  name: string;
  category: string;
  range: string;
  total: number;
  learned: number;
};

const CATEGORY_LABELS: Record<string, string> = {
  A1: "A1 səviyyəsi",
  A2: "A2 səviyyəsi",
  B1: "B1 səviyyəsi",
  B2: "B2 səviyyəsi",
  C1: "C1 səviyyəsi",
  C2: "C2 səviyyəsi",
  Extra: "Əlavə sözlər",
  Adjectives: "Sifətlər",
  Verbs: "Fellər",
  "Essential Words": "Əsas sözlər",
  Nouns: "İsimlər",
  Adverbs: "Zərflər",
  Phrases: "İfadələr",
  "Müəllim": "Müəllim sözləri",
};

export const categoryLabel = (category: string) =>
  CATEGORY_LABELS[category] ?? category;

type Props = {
  decks: DeckInfo[];
  selected: string;
  allValue: string;
  mistakesValue: string;
  mistakeCount: number;
  onSelect: (deck: string) => void;
  onOpenChange: (open: boolean) => void;
};

export default function DeckPicker({
  decks,
  selected,
  allValue,
  mistakesValue,
  mistakeCount,
  onSelect,
  onOpenChange,
}: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const categories = Array.from(new Set(decks.map((d) => d.category)));
  const current = decks.find((d) => d.name === selected);
  const [tab, setTab] = useState<string>(categories[0]);

  const title = current
    ? current.category === "Müəllim" ? current.name : `${categoryLabel(current.category)} ${current.range}`
    : selected === mistakesValue
      ? "Səhv etdiklərim"
      : "Bütün sözlər";

  const open = () => {
    if (current) setTab(current.category);
    dialogRef.current?.showModal();
    onOpenChange(true);
  };

  const choose = (deck: string) => {
    dialogRef.current?.close();
    onSelect(deck);
  };

  const card = (deck: string) =>
    `rounded-2xl border transition cursor-pointer ${
      selected === deck
        ? "border-neutral-300 bg-neutral-800"
        : "border-neutral-800 hover:border-neutral-600"
    }`;

  return (
    <>
      <button
        type="button"
        onClick={open}
        aria-haspopup="dialog"
        className="min-w-0 truncate py-2 text-sm text-neutral-300 hover:text-white cursor-pointer"
      >
        {title} <span aria-hidden>▾</span>
      </button>

      <dialog
        ref={dialogRef}
        aria-label="Dəstə seçin"
        onClose={() => onOpenChange(false)}
        // Paneldən kənara (arxa fona) klik paneli bağlayır
        onClick={(e) => {
          if (e.target === e.currentTarget) e.currentTarget.close();
        }}
        className="mx-auto mb-0 mt-auto max-h-[85dvh] w-full max-w-md rounded-t-3xl border border-neutral-800 bg-neutral-950 text-neutral-100 backdrop:bg-black/70 sm:my-auto sm:rounded-3xl"
      >
        <div className="space-y-4 p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Dəstə seçin</h2>
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              aria-label="Bağla"
              className="px-2 text-neutral-400 hover:text-white cursor-pointer"
            >
              ✕
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2 text-sm">
            <button type="button" onClick={() => choose(allValue)} className={`${card(allValue)} px-3 py-3`}>
              Bütün sözlər
            </button>
            <button type="button" onClick={() => choose(mistakesValue)} className={`${card(mistakesValue)} px-3 py-3`}>
              Səhv etdiklərim <span className="text-rose-300">{mistakeCount}</span>
            </button>
          </div>

          <div className="flex gap-1 rounded-full bg-neutral-900 p-1 text-sm">
            {categories.map((category) => (
              <button
                key={category}
                type="button"
                aria-pressed={tab === category}
                onClick={() => setTab(category)}
                className={`flex-1 rounded-full py-2 transition cursor-pointer ${
                  tab === category
                    ? "bg-neutral-100 text-neutral-950"
                    : "text-neutral-400 hover:text-white"
                }`}
              >
                {categoryLabel(category)}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-2">
            {decks
              .filter((d) => d.category === tab)
              .map((d) => (
                <button
                  key={d.name}
                  type="button"
                  onClick={() => choose(d.name)}
                  aria-current={selected === d.name}
                  className={`${card(d.name)} px-2 py-2.5 text-center`}
                >
                  <span className="block text-sm">{d.range}</span>
                  <span className={`block text-[11px] ${d.learned === d.total ? "text-emerald-400" : "text-neutral-500"}`}>
                    {d.learned}/{d.total}
                  </span>
                  <span className="mt-1.5 block h-1 overflow-hidden rounded-full bg-neutral-800">
                    <span
                      className="block h-full bg-emerald-500"
                      style={{ width: `${(d.learned / d.total) * 100}%` }}
                    />
                  </span>
                </button>
              ))}
          </div>
        </div>
      </dialog>
    </>
  );
}
