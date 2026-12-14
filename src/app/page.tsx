"use client";

import React, { useEffect, useMemo, useState } from "react";
import rawWords from "./data/words.json";

type WordItem = {
  id: number;
  deck: string;
  en: string;
  az: string;
  options: string[];
};

const words = rawWords as WordItem[];
const STORAGE_KEY = "vocab_trainer_learned_ids_v1";

export default function HomePage() {
  const [selectedDeck, setSelectedDeck] = useState<string>("All");
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [learnedIds, setLearnedIds] = useState<number[]>([]);
  const [score, setScore] = useState<{ correct: number; total: number }>({
    correct: 0,
    total: 0,
  });

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        setLearnedIds(JSON.parse(saved));
      }
    } catch {}
  }, []);

  const decks = useMemo(() => {
    const uniqueDecks = Array.from(new Set(words.map((w) => w.deck)));
    return ["All", ...uniqueDecks];
  }, []);

  const filteredWords = useMemo(() => {
    if (selectedDeck === "All") return words;
    return words.filter((w) => w.deck === selectedDeck);
  }, [selectedDeck]);

  const currentWord = filteredWords[currentIndex] ?? filteredWords[0];

  const speakWord = (text: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "en-US";
    utterance.rate = 0.95;
    window.speechSynthesis.speak(utterance);
  };

  const handleDeckChange = (deck: string) => {
    setSelectedDeck(deck);
    setCurrentIndex(0);
    setSelectedOption(null);
  };

  const handleSelectOption = (option: string) => {
    if (selectedOption !== null || !currentWord) return;
    setSelectedOption(option);

    const isCorrect = option === currentWord.az;
    setScore((prev) => ({
      correct: prev.correct + (isCorrect ? 1 : 0),
      total: prev.total + 1,
    }));

    if (isCorrect && !learnedIds.includes(currentWord.id)) {
      const updated = [...learnedIds, currentWord.id];
      setLearnedIds(updated);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      } catch {}
    }
  };

  const handleNext = () => {
    setSelectedOption(null);
    setCurrentIndex((prev) => (prev + 1) % filteredWords.length);
  };

  if (!currentWord) {
    return (
      <main className="min-h-screen bg-neutral-950 text-neutral-100 flex items-center justify-center p-6">
        <p>Söz bazası boşdur.</p>
      </main>
    );
  }

  const isLearned = learnedIds.includes(currentWord.id);

  return (
    <main className="min-h-screen bg-neutral-950 text-neutral-100 flex flex-col items-center justify-center p-6">
      <div className="w-full max-w-xl rounded-2xl border border-neutral-800 bg-neutral-900/80 p-6 shadow-xl space-y-6">
        <div className="flex items-center justify-between gap-4 border-b border-neutral-800 pb-4">
          <div>
            <h1 className="text-xl font-semibold tracking-tight">Vocab Trainer</h1>
            <p className="text-xs text-neutral-400">
              Öyrənilən sözlər: {learnedIds.length} / {words.length} · Sessiya:{" "}
              {score.correct}/{score.total}
            </p>
          </div>
          <select
            value={selectedDeck}
            onChange={(e) => handleDeckChange(e.target.value)}
            className="rounded-lg border border-neutral-700 bg-neutral-800 px-3 py-1.5 text-sm text-neutral-100 focus:outline-none"
          >
            {decks.map((deck) => (
              <option key={deck} value={deck}>
                {deck}
              </option>
            ))}
          </select>
        </div>

        <div className="rounded-xl bg-neutral-950/70 border border-neutral-800 p-6 text-center space-y-3">
          <div className="flex items-center justify-center gap-2">
            <span className="text-xs uppercase tracking-wider text-neutral-400">
              {currentWord.deck} · {currentIndex + 1}/{filteredWords.length}
            </span>
            {isLearned && (
              <span className="rounded-full bg-emerald-500/15 text-emerald-400 px-2.5 py-0.5 text-xs">
                Öyrənilib
              </span>
            )}
          </div>

          <div className="flex items-center justify-center gap-3">
            <h2 className="text-3xl font-bold tracking-tight">{currentWord.en}</h2>
            <button
              type="button"
              onClick={() => speakWord(currentWord.en)}
              className="rounded-lg border border-neutral-700 bg-neutral-800 hover:bg-neutral-700 px-3 py-1.5 text-sm transition cursor-pointer"
              title="Tələffüzə qulaq as"
            >
              🔊 Dinlə
            </button>
          </div>
          <p className="text-sm text-neutral-400">
            Doğru Azərbaycan tərcüməsini seçin
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {currentWord.options.map((option) => {
            const isChosen = selectedOption === option;
            const isRightAnswer = option === currentWord.az;

            let btnStyle =
              "border-neutral-800 bg-neutral-800/70 hover:bg-neutral-800 text-neutral-100";
            if (selectedOption !== null) {
              if (isRightAnswer) {
                btnStyle =
                  "border-emerald-500 bg-emerald-500/20 text-emerald-200";
              } else if (isChosen) {
                btnStyle = "border-rose-500 bg-rose-500/20 text-rose-200";
              } else {
                btnStyle = "border-neutral-800 bg-neutral-900 text-neutral-500";
              }
            }

            return (
              <button
                key={option}
                type="button"
                onClick={() => handleSelectOption(option)}
                disabled={selectedOption !== null}
                className={`rounded-xl border p-3.5 text-left text-sm font-medium transition cursor-pointer ${btnStyle}`}
              >
                {option}
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between pt-2">
          <span className="text-xs text-neutral-400">
            {selectedOption === null
              ? "Cavab seçin..."
              : selectedOption === currentWord.az
              ? "Doğrudur!"
              : `Doğru cavab: ${currentWord.az}`}
          </span>
          <button
            type="button"
            onClick={handleNext}
            className="rounded-xl bg-white text-neutral-950 hover:bg-neutral-200 px-4 py-2 text-sm font-semibold transition cursor-pointer"
          >
            Növbəti söz →
          </button>
        </div>
      </div>
    </main>
  );
}
