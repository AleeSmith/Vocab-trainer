"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Page } from "@/app/Report";
import sentencesData from "@/app/data/sentences.json";
import type { Word } from "@/app/questions";
import { baseWords, speak, useLearnedIds } from "@/lib/practice";
import { relevel } from "@/lib/levels";
import { categoryLabel } from "@/app/DeckPicker";
import { searchWords } from "@/lib/wordtools";

const sentences: Record<string, string> = sentencesData;

export default function SearchPage() {
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<number | null>(null);
  const [teacher, setTeacher] = useState<Word[]>([]);
  const learned = useLearnedIds();

  // Müəllimin verdiyi sözlər də axtarılır (qonaqda boş siyahı gəlir)
  useEffect(() => {
    fetch("/api/words")
      .then((res) => res.json())
      .then((words) => Array.isArray(words) && setTeacher(words))
      .catch(() => {});
  }, []);

  const found = useMemo(() => searchWords(relevel([...baseWords, ...teacher]), query), [query, teacher]);
  const word = found.find((w) => w.id === picked) ?? found[0];
  const sentence = word && sentences[word.id]?.split("___");

  return (
    <Page title="Söz axtarışı">
      <input type="search" className="input" value={query} autoFocus aria-label="Söz axtar"
        placeholder="İngiliscə və ya Azərbaycanca yazın"
        onChange={(e) => {
          setQuery(e.target.value);
          setPicked(null);
        }} />
      <p role="status" className="text-sm text-neutral-400">
        {query.trim() ? (found.length ? "" : "Belə söz tapılmadı.") : "Axtardığınız sözü yazmağa başlayın."}
      </p>
      {word && (
        <div className="grid grid-cols-1 items-start gap-3 sm:grid-cols-2">
          <section aria-label="Seçilmiş söz" className="card min-w-0 space-y-2 sm:order-2">
            <div className="flex items-center justify-between gap-3">
              <h2 lang="en" className="min-w-0 break-words text-3xl font-bold">{word.en}</h2>
              <button type="button" onClick={() => speak(word.en)} aria-label={`${word.en}: dinlə`}
                className="btn btn-secondary">🔊</button>
            </div>
            <p className="text-lg">{word.az}</p>
            {sentence && (
              <p lang="en" className="text-sm text-neutral-400">
                {sentence[0]}<strong>{word.en}</strong>{sentence[1]}
              </p>
            )}
            <p className="flex justify-between gap-3 text-sm text-neutral-500">
              <span>{word.deck.replace(/^(.*) (\d+-\d+)$/, (_, c, r) => `${categoryLabel(c)} ${r}`)}</span>
              {learned?.includes(word.id) && <span className="font-semibold text-emerald-600">✓ Öyrənilib</span>}
            </p>
          </section>
          <ul className="min-w-0 space-y-2 sm:order-1">
            {found.map((w) => (
              <li key={w.id}>
                <button type="button" onClick={() => setPicked(w.id)} aria-pressed={w.id === word.id}
                  className="card flex w-full cursor-pointer justify-between gap-3 text-left aria-pressed:!border-blue-600">
                  <b lang="en">{w.en}</b>
                  <span className="min-w-0 truncate text-sm text-neutral-500">{w.az}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Page>
  );
}
