"use client";

// Qrupa dəstə tapşırmaq və kim nə qədərini etdiyini görmək
import React, { useEffect, useState } from "react";
import { Card, percent } from "@/app/Report";
import wordsData from "@/app/data/words.json";

type Assignment = { id: string; deck: string; due: string; total: number; students: { name: string; done: number }[] };

const BASE_DECKS = Array.from(new Set(wordsData.map((w) => w.deck)));
const field = "min-w-0 rounded-xl border border-neutral-800 bg-neutral-900 px-3 py-2 text-sm";

export default function Assignments({ groupId, groupName }: { groupId: string; groupName: string }) {
  const [list, setList] = useState<Assignment[]>([]);
  const [own, setOwn] = useState<{ id: string; name: string }[]>([]);
  const [deck, setDeck] = useState(`b:${BASE_DECKS[0]}`);
  const [due, setDue] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let current = true;
    fetch(`/api/teacher?assignments=${groupId}`)
      .then(async (res) => res.ok && current && setList(await res.json()))
      .catch(() => {});
    return () => {
      current = false;
    };
  }, [groupId, version]);

  // Dəstə siyahısı açılanda yenilənir: aşağıda yeni dəstə yaradıla bilər
  const loadDecks = () =>
    fetch("/api/teacher?decks=1")
      .then(async (res) => res.ok && setOwn(await res.json()))
      .catch(() => {});

  useEffect(() => {
    loadDecks();
  }, []);

  const send = async (body: object) => {
    setBusy(true);
    setMessage("");
    const res = await fetch("/api/teacher", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }).catch(() => null);
    if (!res?.ok) setMessage("Alınmadı, yenidən yoxlayın.");
    setVersion((v) => v + 1);
    setBusy(false);
  };

  return (
    <Card title={`«${groupName}» qrupunun tapşırıqları`}>
      <form
        className="flex flex-wrap gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const [type, value] = [deck.slice(0, 1), deck.slice(2)];
          send({ action: "assign", group: groupId, due, ...(type === "d" ? { deckId: value } : { deckName: value }) });
        }}
      >
        <select value={deck} onChange={(e) => setDeck(e.target.value)} onFocus={loadDecks} aria-label="Tapşırılacaq dəstə" className={`${field} flex-1`}>
          {own.length > 0 && (
            <optgroup label="Mənim dəstələrim">
              {own.map((d) => <option key={d.id} value={`d:${d.id}`}>{d.name}</option>)}
            </optgroup>
          )}
          <optgroup label="Proqramın dəstələri">
            {BASE_DECKS.map((d) => <option key={d} value={`b:${d}`}>{d}</option>)}
          </optgroup>
        </select>
        <input type="date" value={due} onChange={(e) => setDue(e.target.value)} aria-label="Son tarix" required className={field} />
        <button type="submit" disabled={busy}
          className="rounded-xl bg-neutral-100 px-4 py-2 text-sm font-medium text-neutral-950 disabled:opacity-40 cursor-pointer">
          Tapşır
        </button>
      </form>
      {message && <p role="status" className="text-sm text-amber-300">{message}</p>}
      {list.length === 0 && <p className="text-sm text-neutral-500">Hələ tapşırıq yoxdur.</p>}
      {list.map((a) => {
        const finished = a.students.filter((s) => a.total > 0 && s.done >= a.total).length;
        return (
          <details key={a.id} className="border-t border-neutral-900 pt-2 text-sm">
            <summary className="flex cursor-pointer justify-between gap-3">
              <span>{a.deck} <span className="text-xs text-neutral-500">{a.due.slice(8, 10)}.{a.due.slice(5, 7)}-dək</span></span>
              <span className="shrink-0 text-neutral-400">{finished}/{a.students.length} bitirib</span>
            </summary>
            <ul className="mt-2 space-y-1">
              {a.students.map((s, i) => (
                <li key={i} className="flex justify-between gap-3">
                  <span>{s.name}</span>
                  <span className="text-neutral-400">{s.done}/{a.total} · {percent(Math.min(s.done, a.total), a.total)}</span>
                </li>
              ))}
            </ul>
            <button type="button" disabled={busy}
              onClick={() => window.confirm(`«${a.deck}» tapşırığı silinsin?`) && send({ action: "unassign", assignment: a.id })}
              className="mt-2 text-xs text-neutral-500 underline cursor-pointer">
              Tapşırığı sil
            </button>
          </details>
        );
      })}
    </Card>
  );
}
