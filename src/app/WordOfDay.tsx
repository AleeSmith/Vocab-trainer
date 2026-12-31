"use client";

// Ana səhifədə «Günün sözü»: hər gün bir söz və cümləsi
import React, { useEffect, useState } from "react";
import sentencesData from "@/app/data/sentences.json";
import { buildOptions, type Word } from "@/app/questions";
import { baseWords, speak } from "@/lib/practice";
import { dayString } from "@/lib/spaced";
import { wordOfDay } from "@/lib/wordtools";

const sentences: Record<string, string> = sentencesData;
const withSentence = baseWords.filter((w) => sentences[w.id]);

export default function WordOfDay() {
  const [word, setWord] = useState<Word | null>(null);
  const [options, setOptions] = useState<string[] | null>(null); // null: yoxlama açılmayıb
  const [picked, setPicked] = useState<string | null>(null);
  // Gün yalnız brauzerdə oxunur
  useEffect(() => {
    queueMicrotask(() => setWord(wordOfDay(withSentence, dayString())));
  }, []);
  if (!word) return null;
  const [before, after] = sentences[word.id].split("___");

  return (
    <section aria-label="Günün sözü" className="panel space-y-2">
      <p className="text-xs text-neutral-500">☀️ Günün sözü</p>
      <div className="flex items-center justify-between gap-3">
        {/* Yoxlama zamanı söz gizlədilir ki, cavab görünməsin */}
        <b lang="en" className="min-w-0 break-words text-3xl">{options && !picked ? "?" : word.en}</b>
        <button type="button" onClick={() => speak(word.en)} aria-label="Günün sözünü dinlə"
          disabled={options !== null && !picked} className="btn btn-secondary">🔊</button>
      </div>
      <p className="text-lg">{word.az}</p>
      <p lang="en" className="text-sm text-neutral-400">
        {before}<strong>{options && !picked ? "______" : word.en}</strong>{after}
      </p>
      {!options ? (
        <button type="button" onClick={() => setOptions(buildOptions(word, baseWords, "cloze"))} className="btn btn-sm">
          Cümlədə yoxla
        </button>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          {options.map((o) => (
            <button key={o} type="button" lang="en" disabled={picked !== null} onClick={() => setPicked(o)}
              className={`btn btn-secondary ${picked && o === word.en ? "!border-2 !border-emerald-600 !bg-emerald-100 !opacity-100" : picked === o ? "!border-2 !border-rose-600 !bg-rose-100 !opacity-100" : ""}`}>
              {o}
            </button>
          ))}
        </div>
      )}
      {picked && (
        <p role="status" className="text-sm font-semibold">
          {picked === word.en ? "Düzdür ✓" : `Səhvdir. Doğru cavab: ${word.en}`}
        </p>
      )}
    </section>
  );
}
