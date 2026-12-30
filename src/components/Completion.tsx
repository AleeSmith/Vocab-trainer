"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Card } from "@/app/Report";
import { categoryLabel } from "@/app/DeckPicker";
import { completion, type Done } from "@/lib/completion";
import { baseWords } from "@/lib/practice";

type Student = Done & { id: string; name: string; group: string | null };

// Söz dəstələri: bölmə («Sifətlər») və onun hissələri («Sifətlər 1-50»)
const sets = new Map<string, Set<number>>([["", new Set(baseWords.map((w) => w.id))]]);
const options = new Map<string, string[]>();
for (const word of baseWords) {
  const [, category = word.deck] = word.deck.match(/^(.*) (\d+-\d+)$/) ?? [];
  if (!options.has(category)) options.set(category, []);
  if (!sets.has(word.deck)) options.get(category)!.push(word.deck);
  for (const key of new Set([category, word.deck])) {
    if (!sets.has(key)) sets.set(key, new Set());
    sets.get(key)!.add(word.id);
  }
}
const label = (deck: string) => deck.replace(/^(.*?)( \d+-\d+)?$/, (_, c: string, r = "") => categoryLabel(c) + r);

// url: /api/completion (admin) və ya /api/completion?group=ID (müəllim)
export default function Completion({ url }: { url: string }) {
  const [loaded, setLoaded] = useState<{ url: string; students: Student[] | null } | null>(null);
  const [deck, setDeck] = useState("");
  const current = loaded?.url === url ? loaded : null;

  useEffect(() => {
    let alive = true;
    fetch(url)
      .then(async (res) => {
        const body = await res.json();
        if (alive) setLoaded({ url, students: res.ok && Array.isArray(body) ? body : null });
      })
      .catch(() => alive && setLoaded({ url, students: null }));
    return () => { alive = false; };
  }, [url]);

  const rows = useMemo(() => {
    const ids = sets.get(deck)!;
    return (current?.students ?? [])
      .map((s) => ({ ...s, percent: completion(s, ids) }))
      .sort((a, b) => b.percent.total - a.percent.total || a.name.localeCompare(b.name, "az"));
  }, [current, deck]);
  const showGroup = !url.includes("group=");

  return (
    <Card title="Tamamlama faizi">
      <label className="flex flex-wrap items-center gap-2 text-sm">
        Sözlər:
        <select value={deck} onChange={(e) => setDeck(e.target.value)}
          className="min-w-0 flex-1 rounded-xl border border-neutral-800 bg-neutral-900 px-3 py-2 text-sm">
          <option value="">Bütün sözlər ({sets.get("")!.size})</option>
          {[...options].map(([category, decks]) => (
            <optgroup key={category} label={categoryLabel(category)}>
              <option value={category}>{categoryLabel(category)} — hamısı ({sets.get(category)!.size})</option>
              {decks.filter((d) => d !== category).map((d) => <option key={d} value={d}>{label(d)}</option>)}
            </optgroup>
          ))}
        </select>
      </label>
      {!current ? (
        <p role="status" className="text-sm text-neutral-500">Yüklənir...</p>
      ) : !current.students ? (
        <p role="status" className="text-sm text-amber-300">Məlumatı oxumaq olmadı (supabase/completion.sql işə salınmalıdır).</p>
      ) : rows.length === 0 ? (
        <p className="text-sm text-neutral-500">Hələ tələbə yoxdur.</p>
      ) : (
        <div className="max-h-96 overflow-auto">
          <table className="w-full whitespace-nowrap text-left text-sm">
            <thead className="text-xs text-neutral-500">
              <tr>
                {["Ad", ...(showGroup ? ["Qrup"] : []), "Ümumi", "EN → AZ", "AZ → EN"].map((h) => (
                  <th key={h} className="py-1.5 pr-4 font-normal">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((s) => (
                <tr key={s.id} className="border-t border-neutral-900">
                  <td className="py-2 pr-4">{s.name}</td>
                  {showGroup && <td className="pr-4 text-neutral-400">{s.group ?? "—"}</td>}
                  <td className="pr-4">
                    <span className="flex items-center gap-2">
                      <span className="h-2 w-16 overflow-hidden rounded-full bg-neutral-800">
                        <span className="block h-full rounded-full bg-blue-600" style={{ width: `${s.percent.total}%` }} />
                      </span>
                      <span className="w-10 text-right font-semibold tabular-nums">{s.percent.total}%</span>
                    </span>
                  </td>
                  <td className="pr-4 tabular-nums">{s.percent.enaz}%</td>
                  <td className="tabular-nums">{s.percent.azen}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-xs text-neutral-500">Ümumi: hər iki istiqamətin orta göstəricisi. Müəllimlərin öz dəstələri sayılmır.</p>
    </Card>
  );
}
