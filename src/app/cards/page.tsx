"use client";

// Flaş kartlar: kartı çevir, «bilirəm / hələ yox». Bilinməyənlər sonda qayıdır
import React, { useState } from "react";
import Button from "@/components/Button";
import { Page } from "@/app/Report";
import { speak } from "@/lib/practice";
import { DeckSelect, shuffled, useDecks } from "@/lib/decks";
import type { Word } from "@/app/questions";

export default function CardsPage() {
  const { ready, names, deck, setDeck, words } = useDecks();
  const [azFirst, setAzFirst] = useState(false);
  const [round, setRound] = useState(0);
  return (
    <Page title="Flaş kartlar">
      <div className="flex flex-wrap gap-2">
        <div className="min-w-48 flex-1"><DeckSelect names={names} deck={deck} onChange={setDeck} /></div>
        <Button variant="secondary" onClick={() => setAzFirst((v) => !v)}>{azFirst ? "AZ → EN" : "EN → AZ"}</Button>
      </div>
      {ready ? (
        <Cards key={`${deck}|${round}`} words={words} azFirst={azFirst} onAgain={() => setRound((n) => n + 1)} />
      ) : (
        <p role="status" className="text-sm text-neutral-400">Yüklənir...</p>
      )}
    </Page>
  );
}

function Cards({ words, azFirst, onAgain }: { words: Word[]; azFirst: boolean; onAgain: () => void }) {
  const [queue, setQueue] = useState(() => shuffled(words).slice(0, 20));
  const [total] = useState(queue.length);
  const [flipped, setFlipped] = useState(false);
  const [startX, setStartX] = useState<number | null>(null);
  const word = queue[0];

  const rate = (known: boolean) => {
    setFlipped(false);
    setQueue((q) => (known ? q.slice(1) : [...q.slice(1), q[0]]));
  };

  if (!word) {
    return (
      <div className="space-y-3 text-center">
        <p role="status" className="text-2xl font-semibold">Bitdi! {total} kartın hamısını bildiniz.</p>
        <Button onClick={onAgain}>Yeni kartlar</Button>
      </div>
    );
  }
  const front = azFirst ? word.az : word.en;
  const back = azFirst ? word.en : word.az;
  return (
    <div className="space-y-3">
      <p className="text-sm text-neutral-500">Qalıb: {queue.length} / {total}. Karta toxunub çevirin; sağa sürüşdürmək «bilirəm», sola «hələ yox».</p>
      <button
        type="button"
        className="flex min-h-64 w-full touch-pan-y flex-col items-center justify-center rounded-3xl border border-neutral-800 p-6 text-center cursor-pointer"
        onClick={() => setFlipped((v) => !v)}
        onTouchStart={(e) => setStartX(e.touches[0].clientX)}
        onTouchEnd={(e) => {
          const dx = startX === null ? 0 : e.changedTouches[0].clientX - startX;
          setStartX(null);
          if (Math.abs(dx) > 70) {
            e.preventDefault();
            rate(dx > 0);
          }
        }}
      >
        <span className="text-4xl font-semibold">{flipped ? back : front}</span>
        <span className="mt-3 text-xs text-neutral-500">{flipped ? "cavab" : "çevirmək üçün toxunun"}</span>
      </button>
      <div className="grid grid-cols-3 gap-2">
        <Button variant="secondary" size="lg" onClick={() => rate(false)}>Hələ yox</Button>
        <Button variant="secondary" size="lg" onClick={() => speak(word.en)} aria-label="Dinlə">🔊</Button>
        <Button size="lg" onClick={() => rate(true)}>Bilirəm</Button>
      </div>
    </div>
  );
}
