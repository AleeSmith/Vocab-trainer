"use client";

// Tələbə profilində: hansı dəstənin neçə faizi tamamlanıb (ana səhifədəki zolaqlar kimi)
import React, { useEffect, useMemo, useState } from "react";
import { completion, type Done } from "@/lib/completion";
import { categoryLabel, splitDeck, themeOf } from "@/lib/levels";
import { useBankWords } from "@/lib/practice";

// Bölmə («A1») -> mövzu və ya dəstə («Heyvanlar», «1-50») -> söz ID-ləri
function group(words: { id: number; deck: string }[]) {
  const categories = new Map<string, Map<string, Set<number>>>();
  for (const word of words) {
    const [category, name] = splitDeck(word.deck);
    const range = themeOf(word.deck) ?? name;
    if (!categories.has(category)) categories.set(category, new Map());
    const decks = categories.get(category)!;
    if (!decks.has(range)) decks.set(range, new Set());
    decks.get(range)!.add(word.id);
  }
  return categories;
}
const union = (decks: Map<string, Set<number>>) => new Set([...decks.values()].flatMap((ids) => [...ids]));

function Bar({ label, percent }: { label: string; percent: number }) {
  return (
    <span className="dir-bar">
      <small>{label}</small>
      <span className="meter"><i style={{ width: `${percent}%` }} /></span>
      <small>{percent}%</small>
    </span>
  );
}

export default function DeckCompletion({ studentId }: { studentId: string }) {
  const [loaded, setLoaded] = useState<{ id: string; done: Done | null } | null>(null);
  const bank = useBankWords();
  const categories = useMemo(() => group(bank), [bank]);
  const [tab, setTab] = useState("A1");
  const current = loaded?.id === studentId ? loaded : null;

  useEffect(() => {
    let alive = true;
    fetch(`/api/completion?student=${studentId}`)
      .then(async (res) => {
        const body = await res.json();
        if (alive) setLoaded({ id: studentId, done: res.ok && Array.isArray(body?.enaz) && Array.isArray(body?.azen) ? body : null });
      })
      .catch(() => alive && setLoaded({ id: studentId, done: null }));
    return () => { alive = false; };
  }, [studentId]);

  const done = current?.done;
  return (
    <section className="space-y-3 rounded-2xl border border-neutral-800 p-4">
      <h2 className="text-sm font-semibold">Dəstələr üzrə tamamlanma</h2>
      {!current ? (
        <p role="status" className="text-sm text-neutral-500">Yüklənir...</p>
      ) : !done ? (
        <p role="status" className="text-sm text-amber-300">Məlumatı oxumaq olmadı (supabase/completion.sql işə salınmalıdır).</p>
      ) : (
        <>
          <div role="group" aria-label="Bölmə" className="flex flex-wrap gap-2">
            {[...categories].map(([category, decks]) => (
              <button key={category} type="button" aria-pressed={tab === category} onClick={() => setTab(category)} className="chip">
                {categoryLabel(category)} · {completion(done, union(decks)).total}%
              </button>
            ))}
          </div>
          <div className="deck-grid">
            {[...categories.get(tab)!].map(([range, ids]) => {
              const p = completion(done, ids);
              return (
                <div key={range} className="deck-tile !cursor-default">
                  <span className="flex items-baseline justify-between gap-2">
                    <b>{range}</b>
                    <small>{p.total}%</small>
                  </span>
                  <Bar label="EN → AZ" percent={p.enaz} />
                  <Bar label="AZ → EN" percent={p.azen} />
                </div>
              );
            })}
          </div>
          <p className="text-xs text-neutral-500">Yuxarıdakı faiz hər iki istiqamətin orta göstəricisidir.</p>
        </>
      )}
    </section>
  );
}
