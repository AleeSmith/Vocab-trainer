"use client";

// Giriş səhifəsinin qara sahəsi: bazadan təsadüfi sözlər axır
import React, { useState } from "react";
import wordsData from "@/app/data/words.json";

const COUNT = 80; // hər açılışda başqa 80 söz, sonra təkrarlanır
const SECONDS_PER_WORD = 3;
// Sahəyə sığan qısa sözlər
const short = wordsData.filter((w) => /^[a-z-]{3,12}$/i.test(w.en) && w.az.length <= 24);

function pick() {
  const pool = [...short];
  for (let i = 0; i < COUNT; i++) {
    const j = i + Math.floor(Math.random() * (pool.length - i));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, COUNT);
}

// Yalnız brauzerdə göstərilir (giriş ekranı hesab yoxlanandan sonra açılır)
export default function WordWall() {
  const [words] = useState(pick);
  return (
    <div className="auth-words" aria-hidden="true">
      <div className="auth-track" style={{ animationDuration: `${COUNT * SECONDS_PER_WORD}s` }}>
        {/* İki nüsxə: axın kəsilmədən başa qayıtsın */}
        {[...words, ...words].map((w, i) => (
          <div key={i} className="auth-word">
            <b lang="en">{w.en}</b>
            <span>{w.az}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
