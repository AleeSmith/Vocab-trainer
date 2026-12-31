// Müəllimin öz söz dəstələri
"use client";

import React, { useEffect, useState } from "react";
import { Card } from "@/app/Report";
import { downloadWords, type Word } from "./files";
import Picker from "./Picker";

type Deck = { id: string; name: string; words: { id: number; en: string; az: string }[]; groups: string[] };
export type Group = { id: string; name: string; branch: string; size: number };

const field =
  "min-w-0 rounded-xl border border-neutral-800 bg-neutral-900 px-3 py-2 text-sm focus:border-neutral-500 focus:outline-none";
const button =
  "rounded-xl bg-neutral-100 px-4 py-2 text-sm font-medium text-neutral-950 hover:bg-white disabled:opacity-40 cursor-pointer";

export default function Decks({ groups }: { groups: Group[] }) {
  const [decks, setDecks] = useState<Deck[] | null>(null);
  const [selected, setSelected] = useState("");
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<{ id: number; en: string; az: string } | null>(null);
  const [newName, setNewName] = useState<string | null>(null); // null: ad dəyişdirilmir
  const [creating, setCreating] = useState(false);

  const load = async () => {
    const res = await fetch("/api/teacher?decks=1").catch(() => null);
    if (res?.ok) setDecks(await res.json());
    else setMessage("Dəstələri oxumaq olmadı.");
  };

  useEffect(() => {
    fetch("/api/teacher?decks=1")
      .then(async (res) => {
        if (res.ok) setDecks(await res.json());
        else setMessage("Dəstələri oxumaq olmadı.");
      })
      .catch(() => setMessage("Şəbəkə xətası"));
  }, []);

  const change = async (body: Record<string, unknown>) => {
    setMessage("");
    setBusy(true);
    const res = await fetch("/api/teacher", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }).catch(() => null);
    const result = await res?.json().catch(() => null);
    if (!res?.ok) setMessage("Alınmadı, yenidən yoxlayın.");
    await load();
    setBusy(false);
    return res?.ok ? result : null;
  };

  const deck = decks?.find((d) => d.id === selected) ?? decks?.[0];

  // Çox söz hissə-hissə göndərilir
  const send = async (deckId: string, words: Word[]) => {
    for (let i = 0; i < words.length; i += 500) {
      if (!(await change({ action: "addWords", deck: deckId, words: words.slice(i, i + 500) }))) return false;
    }
    return true;
  };

  const addPicked = async (words: Word[]) => {
    if (!deck || !(await send(deck.id, words))) return false;
    setMessage(`${words.length} söz əlavə edildi.`);
    return true;
  };

  const saveWord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing?.en.trim() || !editing.az.trim()) return setMessage("Sözün və tərcüməsinin ikisi də yazılmalıdır.");
    const result = await change({ action: "updateWord", word: editing.id, en: editing.en, az: editing.az });
    if (result?.id === false) setMessage("Bu ingiliscə söz dəstədə artıq var.");
    else if (result) setEditing(null);
  };

  const rename = async (e: React.FormEvent, deckId: string) => {
    e.preventDefault();
    const result = await change({ action: "renameDeck", deck: deckId, name: newName });
    if (result?.id === false) setMessage("Bu adda dəstəniz artıq var.");
    else if (result) setNewName(null);
  };

  return (
    <Card title="Söz dəstələrim">
      {!decks ? (
        <p role="status" className="text-sm text-neutral-400">{message || "Yüklənir..."}</p>
      ) : (
        <>
          {decks.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {decks.map((d) => (
                <button key={d.id} type="button" aria-pressed={d.id === deck?.id}
                  onClick={() => { setSelected(d.id); setMessage(""); setEditing(null); setNewName(null); }}
                  className={`rounded-full border border-neutral-800 px-3 py-1 text-sm cursor-pointer ${
                    d.id === deck?.id ? "bg-neutral-100 text-neutral-950" : "text-neutral-400 hover:text-white"
                  }`}>
                  {d.name} ({d.words.length})
                </button>
              ))}
              {!creating && (
                <button type="button" onClick={() => setCreating(true)} className="btn btn-secondary btn-sm">+ Yeni dəstə</button>
              )}
            </div>
          )}
          {(creating || decks.length === 0) && (
          <form className="flex gap-2"
            onSubmit={async (e) => {
              e.preventDefault();
              const made = await change({ action: "createDeck", name });
              if (made) {
                setName("");
                setSelected(made.id);
                setCreating(false);
              }
            }}>
            <input value={name} onChange={(e) => setName(e.target.value)} aria-label="Yeni dəstənin adı"
              placeholder="Yeni dəstənin adı (məs. Unit 1)" maxLength={40} required pattern=".*\S.*"
              className={`${field} flex-1`} />
            <button type="submit" disabled={busy} className={button}>Dəstə yarat</button>
          </form>
          )}

          {deck && (
            <div className="space-y-3 border-t border-neutral-800 pt-3">
              <fieldset className="space-y-1 text-sm">
                <legend className="text-xs text-neutral-500">«{deck.name}» dəstəsini hansı qruplar görsün?</legend>
                {groups.length === 0 && <p className="text-neutral-500">Əvvəlcə qrup yaradın.</p>}
                <div className="flex flex-wrap gap-x-4 gap-y-1">
                  {groups.map((g) => (
                    <label key={g.id} className="flex items-center gap-1.5 cursor-pointer">
                      <input type="checkbox" disabled={busy} checked={deck.groups.includes(g.id)}
                        onChange={(e) =>
                          change({
                            action: "deckGroups",
                            deck: deck.id,
                            groups: e.target.checked ? [...deck.groups, g.id] : deck.groups.filter((id) => id !== g.id),
                          })
                        } />
                      {g.name} <span className="text-xs text-neutral-500">({g.branch})</span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <Picker key={deck.id} deckName={deck.name} existing={deck.words} busy={busy} onAdd={addPicked} />

              {!editing && newName === null && message && <p role="status" className="text-sm text-amber-300">{message}</p>}

              {deck.words.length > 0 && (
                <div className="flex gap-3 text-sm">
                  <span className="text-neutral-500">Dəstəni endir:</span>
                  {(["xlsx", "csv"] as const).map((type) => (
                    <button key={type} type="button"
                      onClick={() => downloadWords(deck.name, deck.words, type).catch(() => setMessage("Fayl hazırlanmadı."))}
                      className="btn btn-secondary btn-sm">
                      {type === "xlsx" ? "Excel" : "CSV"}
                    </button>
                  ))}
                </div>
              )}

              {deck.words.length > 0 && (
                <ul className="max-h-72 overflow-y-auto text-sm">
                  {deck.words.map((w) => (
                    <li key={w.id} className="border-t border-neutral-900 py-1">
                      {editing?.id === w.id ? (
                        <form onSubmit={saveWord} className="flex flex-wrap items-center gap-2">
                          <input autoFocus value={editing.en} maxLength={80} aria-label="İngiliscə söz"
                            onChange={(e) => setEditing({ ...editing, en: e.target.value })} className={`${field} flex-1`} />
                          <input value={editing.az} maxLength={200} aria-label="Tərcümə"
                            onChange={(e) => setEditing({ ...editing, az: e.target.value })} className={`${field} flex-1`} />
                          <button type="submit" disabled={busy} className="btn btn-sm">✓ Saxla</button>
                          <button type="button" onClick={() => { setEditing(null); setMessage(""); }} className="btn btn-secondary btn-sm">Ləğv et</button>
                          {message && <p role="status" className="w-full text-sm text-amber-300">{message}</p>}
                        </form>
                      ) : (
                        <div className="flex items-center justify-between gap-3">
                          <span className="min-w-0 break-words">{w.en} — {w.az}</span>
                          <span className="flex shrink-0 gap-1.5">
                            <button type="button" disabled={busy} aria-label={`${w.en} sözünü redaktə et`}
                              onClick={() => { setEditing({ id: w.id!, en: w.en, az: w.az }); setMessage(""); }}
                              className="btn btn-secondary btn-sm">
                              ✎
                            </button>
                            <button type="button" disabled={busy} aria-label={`${w.en} sözünü sil`}
                              onClick={() => change({ action: "removeWord", word: w.id })}
                              className="btn btn-quiet-danger btn-sm">
                              ✕
                            </button>
                          </span>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              {newName !== null ? (
                <form onSubmit={(e) => rename(e, deck.id)} className="flex flex-wrap items-center gap-2">
                  <input autoFocus value={newName} maxLength={40} required pattern=".*\S.*" aria-label="Dəstənin yeni adı"
                    onChange={(e) => setNewName(e.target.value)} className={`${field} flex-1`} />
                  <button type="submit" disabled={busy} className="btn btn-sm">✓ Saxla</button>
                  <button type="button" onClick={() => { setNewName(null); setMessage(""); }} className="btn btn-secondary btn-sm">Ləğv et</button>
                  {message && <p role="status" className="w-full text-sm text-amber-300">{message}</p>}
                </form>
              ) : (
                <div className="flex flex-wrap gap-2">
                  <button type="button" disabled={busy} onClick={() => { setNewName(deck.name); setMessage(""); }}
                    className="btn btn-secondary btn-sm">
                    ✎ Adını dəyiş
                  </button>
                  <button type="button" disabled={busy}
                    onClick={() => {
                      if (confirm(`«${deck.name}» dəstəsi və sözləri silinsin?`)) change({ action: "deleteDeck", deck: deck.id });
                    }}
                    className="btn btn-quiet-danger btn-sm">
                    Dəstəni sil
                  </button>
                </div>
              )}
            </div>
          )}
          {!deck && message && <p role="status" className="text-sm text-amber-300">{message}</p>}
        </>
      )}
    </Card>
  );
}
