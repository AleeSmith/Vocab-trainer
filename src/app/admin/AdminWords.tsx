"use client";

// Söz bazası: admin hazır siyahıdan işarə qoyub söz əlavə edir, əlavə etdiklərini silə bilir
import React, { useEffect, useMemo, useState } from "react";
import suggestions from "@/app/data/suggestions.json";
import { categoryLabel } from "@/app/DeckPicker";
import { Card } from "@/app/Report";
import { baseWords } from "@/lib/practice";
import { relevel } from "@/lib/levels";
import { searchWords } from "@/lib/wordtools";

type Added = { id: number; deck: string; en: string; az: string };
type Row = { category: string; en: string; az: string };
const CATEGORIES = Object.keys(suggestions);
const READY: Row[] = Object.entries(suggestions).flatMap(([category, rows]) => rows.map(([en, az]) => ({ category, en, az })));
const key = (en: string) => en.trim().toLowerCase();
const BASE = new Set(baseWords.map((w) => key(w.en)));
const deckLabel = (deck: string) => deck.replace(/^(.*) (\d+-\d+)$/, (_, c, r) => `${categoryLabel(c)} ${r}`);
const FAILED = "Söz bazası oxunmadı (supabase/words-admin.sql işə salınmalıdır).";

export default function AdminWords() {
  const [added, setAdded] = useState<Added[] | null>(null);
  const [tab, setTab] = useState<"ready" | "added">("ready");
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<Set<string>>(new Set()); // bölmə dəyişəndə də qalır
  const [edits, setEdits] = useState<Record<string, string>>({}); // düzəldilmiş tərcümələr
  const [editing, setEditing] = useState("");
  const [own, setOwn] = useState<Row[]>([]); // siyahıda olmayan, əllə yazılan sözlər
  const [draft, setDraft] = useState({ en: "", az: "" });
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const load = () =>
    fetch("/api/admin/words")
      .then(async (res) => {
        const body = await res.json();
        if (res.ok && Array.isArray(body)) setAdded(body);
        else setMessage(FAILED);
      })
      .catch(() => setMessage("Şəbəkə xətası"));
  useEffect(() => { load(); }, []);

  // Bazaya düşən söz siyahıdan çıxır
  const rows = useMemo(() => {
    const have = new Set(added?.map((w) => key(w.en)));
    return [...own, ...READY].filter((r) => !have.has(key(r.en))).map((r) => ({ ...r, az: edits[key(r.en)] ?? r.az }));
  }, [added, own, edits]);
  const list = query.trim() ? searchWords(rows, query, 50) : rows.filter((r) => r.category === category);
  const chosen = rows.filter((r) => picked.has(key(r.en)));
  const allPicked = list.length > 0 && list.every((r) => picked.has(key(r.en)));

  const toggle = (items: Row[], on: boolean) => {
    const next = new Set(picked);
    for (const r of items) {
      if (on) next.add(key(r.en));
      else next.delete(key(r.en));
    }
    setPicked(next);
  };

  const addOwn = (e: React.FormEvent) => {
    e.preventDefault();
    const row = { category, en: draft.en.trim(), az: draft.az.trim() };
    if (!row.en || !row.az) return setMessage("Sözü və tərcüməsini yazın.");
    if (BASE.has(key(row.en)) || added?.some((w) => key(w.en) === key(row.en))) return setMessage(`«${row.en}» bazada artıq var.`);
    if (rows.some((r) => key(r.en) === key(row.en))) return setMessage(`«${row.en}» siyahıda var, axtarışla tapın.`);
    setOwn([row, ...own]);
    toggle([row], true);
    setDraft({ en: "", az: "" });
    setMessage("");
  };

  const save = async () => {
    if (chosen.some((r) => !r.az.trim())) return setMessage("Seçilən sözlərdən birinin tərcüməsi boşdur.");
    setBusy(true);
    setMessage("");
    let count = 0;
    let failed = false;
    const existing: string[] = [];
    const left = new Set(picked);
    for (const c of CATEGORIES) {
      const words = chosen.filter((r) => r.category === c).map(({ en, az }) => ({ en, az: az.trim() }));
      if (words.length === 0) continue;
      const res = await fetch("/api/admin/words", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category: c, words }),
      }).catch(() => null);
      const result = await res?.json().catch(() => null);
      if (!res?.ok || !result) {
        failed = true;
        break;
      }
      count += result.added;
      existing.push(...result.existing);
      for (const w of words) left.delete(key(w.en));
    }
    setPicked(left);
    setEditing("");
    await load();
    setBusy(false);
    setMessage(
      (count || !failed ? `${count} söz əlavə edildi.` : "") +
        (existing.length ? ` Bazada artıq var: ${existing.join(", ")}.` : "") +
        (failed ? " Qalan sözlər əlavə olunmadı, yenidən yoxlayın." : "")
    );
  };

  const remove = async (word: Added) => {
    if (!window.confirm(`«${word.en}» bazadan silinsin?`)) return;
    setMessage("");
    const res = await fetch(`/api/admin/words?id=${word.id}`, { method: "DELETE" }).catch(() => null);
    if (res?.ok) setAdded((words) => words && words.filter((w) => w.id !== word.id));
    else setMessage("Söz silinmədi, yenidən yoxlayın.");
  };

  return (
    <Card title="Söz bazası">
      <p className="text-sm text-neutral-400">Bazada: <strong>{BASE.size + (added?.length ?? 0)}</strong> söz</p>
      <div role="group" aria-label="Görünüş" className="flex flex-wrap gap-2">
        <button type="button" className="chip" aria-pressed={tab === "ready"} onClick={() => setTab("ready")}>Hazır siyahı</button>
        <button type="button" className="chip" aria-pressed={tab === "added"} onClick={() => setTab("added")}>Əlavə etdiklərim ({added?.length ?? 0})</button>
      </div>

      {tab === "ready" ? (
        <>
          {!query.trim() && (
            <div role="group" aria-label="Kateqoriya" className="flex flex-wrap gap-2">
              {CATEGORIES.map((c) => (
                <button key={c} type="button" className="chip" aria-pressed={category === c} onClick={() => setCategory(c)}>
                  {categoryLabel(c)} ({rows.filter((r) => r.category === c).length})
                </button>
              ))}
            </div>
          )}
          <input type="search" className="input" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Söz axtar" aria-label="Hazır siyahıda axtar" />
          <div className="rounded-xl border border-neutral-800 text-sm">
            {list.length === 0 ? (
              <p role="status" className="px-3 py-2 text-neutral-500">Burada söz qalmayıb.</p>
            ) : (
              <>
                <label className="flex cursor-pointer items-center gap-3 px-3 py-2 font-semibold">
                  <input type="checkbox" checked={allPicked} onChange={(e) => toggle(list, e.target.checked)} />
                  Hamısını seç ({list.length})
                </label>
                <ul className="max-h-96 overflow-y-auto" aria-label="Hazır sözlər">
                  {list.map((r) => {
                    const k = key(r.en);
                    return (
                      <li key={k} className="flex items-center gap-3 border-t border-neutral-800 px-3 py-1.5">
                        <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
                          <input type="checkbox" checked={picked.has(k)} onChange={(e) => toggle([r], e.target.checked)} />
                          <b className="w-24 shrink-0 break-words sm:w-44" lang="en">{r.en}</b>
                          {editing !== k && <span className="min-w-0 flex-1 break-words text-neutral-400">{r.az}</span>}
                        </label>
                        {editing === k && (
                          <input className="input min-w-0 flex-1" autoFocus value={r.az} maxLength={200} aria-label={`${r.en} tərcüməsi`}
                            onChange={(e) => setEdits({ ...edits, [k]: e.target.value })}
                            onKeyDown={(e) => { if (e.key === "Enter") setEditing(""); }} />
                        )}
                        <button type="button" className="btn btn-secondary btn-sm shrink-0" aria-label={editing === k ? "Hazırdır" : `${r.en} tərcüməsini düzəlt`}
                          onClick={() => setEditing(editing === k ? "" : k)}>{editing === k ? "✓" : "✎"}</button>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
            <form onSubmit={addOwn} className="flex gap-2 border-t border-neutral-800 px-3 py-2">
              <input className="input min-w-0" value={draft.en} maxLength={80} onChange={(e) => setDraft({ ...draft, en: e.target.value })} placeholder="İngiliscə" aria-label="Yeni söz" />
              <input className="input min-w-0" value={draft.az} maxLength={200} onChange={(e) => setDraft({ ...draft, az: e.target.value })} placeholder="Tərcümə" aria-label="Yeni sözün tərcüməsi" />
              <button type="submit" className="btn btn-secondary shrink-0" aria-label="Siyahıya qoy">+</button>
            </form>
          </div>
          <button type="button" className="btn" disabled={busy || chosen.length === 0} onClick={save}>
            {busy ? "Əlavə edilir..." : chosen.length ? `${chosen.length} sözü bazaya əlavə et` : "Əlavə ediləcək sözləri seçin"}
          </button>
        </>
      ) : !added?.length ? (
        <p className="text-sm text-neutral-500">Hələ söz əlavə etməmisiniz.</p>
      ) : (
        <ul className="max-h-96 overflow-y-auto text-sm" aria-label="Əlavə edilmiş sözlər">
          {relevel([...baseWords, ...added]).slice(baseWords.length).reverse().map((w) => (
            <li key={w.id} className="flex items-center justify-between gap-3 border-t border-neutral-800 py-1.5">
              <span className="min-w-0 break-words">
                <b lang="en">{w.en}</b> — {w.az} <span className="text-xs text-neutral-500">#{w.id} · {deckLabel(w.deck)}</span>
              </span>
              <button type="button" className="btn btn-quiet-danger btn-sm shrink-0" aria-label={`${w.en} sözünü sil`} onClick={() => remove(w)}>✕</button>
            </li>
          ))}
        </ul>
      )}
      {message && <p role="status" className="text-sm text-amber-300">{message}</p>}
    </Card>
  );
}
