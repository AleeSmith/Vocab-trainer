"use client";

import { useEffect, useState } from "react";
import wordsData from "@/app/data/words.json";
import type { Word } from "@/app/questions";

export const LEARNED_KEY = "vocab_learned_ids"; // page.tsx ilə eyni açar
export const baseWords = wordsData as Word[];

// Cihazda öyrənilmiş sözlərin ID-ləri (yüklənənə qədər null)
export function useLearnedIds() {
  const [ids, setIds] = useState<number[] | null>(null);
  useEffect(() => {
    queueMicrotask(() => {
      try {
        const parsed = JSON.parse(localStorage.getItem(LEARNED_KEY) || "[]");
        setIds(Array.isArray(parsed) ? parsed.map(Number).filter((n) => Number.isInteger(n)) : []);
      } catch {
        setIds([]);
      }
    });
  }, []);
  return ids;
}

// Öyrənilmiş söz azdırsa, oyun üçün ümumi sözlərdən tamamlanır
export function practicePool(learned: number[], min: number): { words: Word[]; padded: boolean } {
  const set = new Set(learned);
  const own = baseWords.filter((w) => set.has(w.id));
  if (own.length >= min) return { words: own, padded: false };
  const extra = baseWords.filter((w) => !set.has(w.id)).sort(() => Math.random() - 0.5).slice(0, min - own.length);
  return { words: [...own, ...extra], padded: true };
}

export function speak(text: string) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return false;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "en-US";
  u.rate = 0.95;
  window.speechSynthesis.speak(u);
  return true;
}
