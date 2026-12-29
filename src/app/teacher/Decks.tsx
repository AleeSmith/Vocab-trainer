// Müəllimin öz söz dəstələri
"use client";

import React, { useEffect, useState } from "react";
import { Card } from "@/app/Report";
import { downloadWords, readWords, type Word } from "./files";

type Deck = { id: string; name: string; words: { id: number; en: string; az: string }[]; groups: string[] };
export type Group = { id: string; name: string; branch: string; size: number };

// «english - tərcümə»; ayırıcı « - », «=», «:» və ya tab ola bilər
function parse(text: string) {
  const words: { en: string; az: string }[] = [];
  const bad: string[] = [];
  for (const line of text.split("\n").map((l) => l.trim()).filter(Boolean)) {
    const match = line.match(/^(.+?)(?:\s+[-–—]\s+|\s*[=:\t]\s*)(.+)$/);
    if (match) words.push({ en: match[1].trim(), az: match[2].trim() });
    else bad.push(line);
  }
  return { words, bad };
}

const field =
  "min-w-0 rounded-xl border border-neutral-800 bg-neutral-900 px-3 py-2 text-sm focus:border-neutral-500 focus:outline-none";
const button =
  "rounded-xl bg-neutral-100 px-4 py-2 text-sm font-medium text-neutral-950 hover:bg-white disabled:opacity-40 cursor-pointer";

export default function Decks({ groups }: { groups: Group[] }) {
  const [decks, setDecks] = useState<Deck[] | null>(null);
  const [selected, setSelected] = useState("");
  const [name, setName] = useState("");
  const [text, setText] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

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

  const addWords = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deck) return;
    const { words, bad } = parse(text);
    if (words.length === 0) return setMessage("Hər sətirdə «english - tərcümə» yazın.");
    if (!(await send(deck.id, words))) return;
    setText(bad.join("\n"));
    setMessage(
      `${words.length} söz yazıldı.` + (bad.length ? ` ${bad.length} sətir oxunmadı, xanada qaldı.` : "")
    );
  };

  const addFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const file = input.files?.[0];
    input.value = ""; // eyni faylı təkrar seçmək mümkün olsun
    if (!file || !deck) return;
    setMessage("");
    const result = await readWords(file).catch(() => null);
    if (!result) return setMessage("Fayl oxunmadı. .xlsx və ya «CSV UTF-8» formatında saxlayın.");
    const { words, skipped } = result;
    if (words.length === 0) return setMessage("Faylda söz tapılmadı: 1-ci sütun ingiliscə, 2-ci sütun tərcümə olmalıdır.");
    if (!(await send(deck.id, words))) return;
    setMessage(`Fayldan ${words.length} söz yazıldı.` + (skipped ? ` ${skipped} yarımçıq sətir keçildi.` : ""));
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
                  onClick={() => { setSelected(d.id); setMessage(""); }}
                  className={`rounded-full border border-neutral-800 px-3 py-1 text-sm cursor-pointer ${
                    d.id === deck?.id ? "bg-neutral-100 text-neutral-950" : "text-neutral-400 hover:text-white"
                  }`}>
                  {d.name} ({d.words.length})
                </button>
              ))}
            </div>
          )}
          <form className="flex gap-2"
            onSubmit={async (e) => {
              e.preventDefault();
              const made = await change({ action: "createDeck", name });
              if (made) {
                setName("");
                setSelected(made.id);
              }
            }}>
            <input value={name} onChange={(e) => setName(e.target.value)} aria-label="Yeni dəstənin adı"
              placeholder="Yeni dəstənin adı (məs. Unit 1)" maxLength={40} required pattern=".*\S.*"
              className={`${field} flex-1`} />
            <button type="submit" disabled={busy} className={button}>Dəstə yarat</button>
          </form>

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

              <form onSubmit={addWords} className="space-y-2">
                <textarea value={text} onChange={(e) => setText(e.target.value)} aria-label="Yeni sözlər" rows={5}
                  placeholder={"Hər sətirdə bir söz:\napple - alma\ngive up - imtina etmək"}
                  className={`${field} w-full`} />
                <button type="submit" disabled={busy || !text.trim()} className={button}>Sözləri əlavə et</button>
              </form>
              <label className="block space-y-1 text-sm">
                <span className="text-xs text-neutral-500">
                  Və ya Excel (.xlsx) / CSV faylı seçin: 1-ci sütun ingiliscə, 2-ci sütun tərcümə
                </span>
                <input type="file" accept=".xlsx,.csv" disabled={busy} onChange={addFile}
                  className={`${field} w-full cursor-pointer`} />
              </label>
              {message && <p role="status" className="text-sm text-amber-300">{message}</p>}

              {deck.words.length > 0 && (
                <div className="flex gap-3 text-sm">
                  <span className="text-neutral-500">Dəstəni endir:</span>
                  {(["xlsx", "csv"] as const).map((type) => (
                    <button key={type} type="button"
                      onClick={() => downloadWords(deck.name, deck.words, type).catch(() => setMessage("Fayl hazırlanmadı."))}
                      className="underline hover:text-white cursor-pointer">
                      {type === "xlsx" ? "Excel" : "CSV"}
                    </button>
                  ))}
                </div>
              )}

              {deck.words.length > 0 && (
                <ul className="max-h-72 overflow-y-auto text-sm">
                  {deck.words.map((w) => (
                    <li key={w.id} className="flex items-center justify-between gap-3 border-t border-neutral-900 py-1">
                      <span className="min-w-0 break-words">{w.en} — {w.az}</span>
                      <button type="button" disabled={busy} aria-label={`${w.en} sözünü sil`}
                        onClick={() => change({ action: "removeWord", word: w.id })}
                        className="shrink-0 text-neutral-500 hover:text-white cursor-pointer">
                        ✕
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <button type="button" disabled={busy}
                onClick={() => {
                  if (confirm(`«${deck.name}» dəstəsi və sözləri silinsin?`)) change({ action: "deleteDeck", deck: deck.id });
                }}
                className="text-xs text-neutral-500 underline hover:text-white cursor-pointer">
                Dəstəni sil
              </button>
            </div>
          )}
          {!deck && message && <p role="status" className="text-sm text-amber-300">{message}</p>}
        </>
      )}
    </Card>
  );
}
