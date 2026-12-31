"use client";

// Söz bazası: admin yeni söz əlavə edir, sonradan əlavə etdiklərini silə bilir
import React, { useEffect, useState } from "react";
import { categoryLabel } from "@/app/DeckPicker";
import { Card } from "@/app/Report";
import { baseWords } from "@/lib/practice";
import { parseLines } from "@/lib/wordlines";

type Added = { id: number; deck: string; en: string; az: string };
const CATEGORIES = ["Nouns", "Adverbs", "Phrases", "Adjectives", "Verbs", "Essential Words"];
const MAX = 500; // bir dəfəyə
const UNIQUE = new Set(baseWords.map((w) => w.en.trim().toLowerCase())).size;
const deckLabel = (deck: string) => deck.replace(/^(.*) (\d+-\d+)$/, (_, c, r) => `${categoryLabel(c)} ${r}`);

export default function AdminWords() {
  const [added, setAdded] = useState<Added[] | null>(null);
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [text, setText] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const load = () =>
    fetch("/api/admin/words")
      .then(async (res) => {
        const body = await res.json();
        if (res.ok && Array.isArray(body)) setAdded(body);
        else setMessage("Söz bazası oxunmadı (supabase/words-admin.sql işə salınmalıdır).");
      })
      .catch(() => setMessage("Şəbəkə xətası"));
  useEffect(() => { load(); }, []);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    const { words, bad } = parseLines(text);
    if (words.length === 0) return setMessage("Hər sətirdə «english - tərcümə» yazın.");
    if (words.length > MAX) return setMessage(`Bir dəfəyə ən çox ${MAX} söz əlavə etmək olar.`);
    setBusy(true);
    setMessage("");
    const res = await fetch("/api/admin/words", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ category, words }),
    }).catch(() => null);
    const result = await res?.json().catch(() => null);
    setBusy(false);
    if (!res?.ok || !result) return setMessage("Sözlər əlavə olunmadı, yenidən yoxlayın.");
    setText(bad.join("\n"));
    setMessage(
      `${result.added} söz əlavə edildi.` +
        (result.existing.length ? ` Bazada artıq var: ${result.existing.join(", ")}.` : "") +
        (bad.length ? ` ${bad.length} sətir oxunmadı, xanada qaldı.` : "")
    );
    load();
  };

  const remove = async (word: Added) => {
    if (!window.confirm(`«${word.en}» bazadan silinsin?`)) return;
    setMessage("");
    const res = await fetch(`/api/admin/words?id=${word.id}`, { method: "DELETE" }).catch(() => null);
    if (res?.ok) setAdded((list) => list && list.filter((w) => w.id !== word.id));
    else setMessage("Söz silinmədi, yenidən yoxlayın.");
  };

  return (
    <Card title="Söz bazası">
      <p className="text-sm text-neutral-400">
        Unikal söz: <strong>{UNIQUE + (added?.length ?? 0)}</strong>{added && added.length > 0 && ` (${added.length} sonradan əlavə edilib)`}
      </p>
      <form onSubmit={add} className="space-y-2">
        <select className="input" value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Kateqoriya">
          {CATEGORIES.map((c) => <option key={c} value={c}>{categoryLabel(c)}</option>)}
        </select>
        <textarea className="input" rows={5} value={text} onChange={(e) => setText(e.target.value)} aria-label="Yeni sözlər"
          placeholder={"Hər sətirdə bir söz:\nriver - çay\nbridge - körpü"} />
        <button type="submit" className="btn" disabled={busy || !text.trim()}>{busy ? "Əlavə edilir..." : "Bazaya əlavə et"}</button>
      </form>
      {message && <p role="status" className="text-sm text-amber-300">{message}</p>}
      {added && added.length > 0 && (
        <ul className="max-h-72 overflow-y-auto text-sm" aria-label="Əlavə edilmiş sözlər">
          {[...added].reverse().map((w) => (
            <li key={w.id} className="flex items-center justify-between gap-3 border-t border-neutral-800 py-1.5">
              <span className="min-w-0 break-words">
                <b lang="en">{w.en}</b> — {w.az} <span className="text-xs text-neutral-500">#{w.id} · {deckLabel(w.deck)}</span>
              </span>
              <button type="button" className="btn btn-quiet-danger btn-sm shrink-0" aria-label={`${w.en} sözünü sil`} onClick={() => remove(w)}>✕</button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
