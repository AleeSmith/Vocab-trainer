"use client";

import { useEffect, useState } from "react";
import wordsData from "@/app/data/words.json";
import { relevel } from "@/lib/levels";
import { TEACHER_WORD_ID, type Word } from "@/app/questions";

export const LEARNED_KEY = "vocab_learned_ids"; // page.tsx ilə eyni açar
export const baseWords = wordsData as Word[];

// Baza sözləri + adminin sonradan əlavə etdikləri (müəllim dəstələri olmadan)
export function useBankWords() {
  const [bank, setBank] = useState(baseWords);
  useEffect(() => {
    fetch("/api/words")
      .then((res) => res.json())
      .then((words: Word[]) => {
        const added = Array.isArray(words) ? words.filter((w) => w.id < TEACHER_WORD_ID) : [];
        if (added.length) setBank(relevel([...baseWords, ...added]));
      })
      .catch(() => {});
  }, []);
  return bank;
}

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

// public/audio-dakı fayl adı (səs yaradan skriptlə eyni qayda)
export const audioName = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

let playing: HTMLAudioElement | null = null;

// Əvvəl hazır səs faylı; yoxdursa (məs. müəllimin öz sözü) brauzerin səsi
export function speak(text: string) {
  if (typeof window === "undefined") return false;
  playing?.pause();
  window.speechSynthesis?.cancel();
  const audio = new Audio(`/audio/${audioName(text)}.mp3`);
  playing = audio;
  audio.play().catch(() => {
    if (playing === audio) browserSpeak(text);
  });
  return true;
}

function browserSpeak(text: string) {
  if (!("speechSynthesis" in window)) return false;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "en-US";
  u.rate = 0.95;
  window.speechSynthesis.speak(u);
  return true;
}
