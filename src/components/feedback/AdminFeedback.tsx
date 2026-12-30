"use client";

// Admin panelində «Rəylər» bölməsi. Mətnlər yalnız adi mətn kimi göstərilir
import React, { useEffect, useState } from "react";
import Button from "@/components/Button";
import { Card, dateTime } from "@/app/Report";
import { DEVICE_NAMES, KIND_NAMES, STATUSES, type Device, type Kind, type Status } from "@/lib/feedback";

type Row = {
  id: string; kind: Kind; rating: 1 | -1 | null; message: string | null; page: string;
  device: Device; screen_width: number; status: Status; created_at: string; name: string | null;
};
type List = { rows: Row[]; total: number; newCount: number; up: number; down: number };

const select = "rounded-lg border border-neutral-800 bg-neutral-900 px-2 py-1 text-sm";

export default function AdminFeedback() {
  const [filter, setFilter] = useState({ kind: "", status: "", page: 0 });
  const [reload, setReload] = useState(0);
  const [list, setList] = useState<List | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    fetch(`/api/feedback?kind=${filter.kind}&status=${filter.status}&page=${filter.page}`)
      .then(async (res) => {
        const body = await res.json();
        if (!alive) return;
        if (!res.ok || !Array.isArray(body?.rows)) return setError("Rəyləri oxumaq olmadı. supabase/feedback.sql faylının işə salındığını yoxlayın.");
        setList(body);
        setError("");
      })
      .catch(() => alive && setError("Şəbəkə xətası"));
    return () => { alive = false; };
  }, [filter, reload]);

  const mark = async (id: string, status: Status) => {
    const res = await fetch("/api/feedback", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    }).catch(() => null);
    if (res?.ok) setReload((n) => n + 1);
    else setError("Status dəyişmədi, yenidən yoxlayın.");
  };

  const pages = list ? Math.max(1, Math.ceil(list.total / 50)) : 1;

  return (
    <Card title={list ? `Rəylər (yeni: ${list.newCount})` : "Rəylər"}>
      {list && <p className="text-sm tabular-nums">Məşq qiyməti: 👍 {list.up} · 👎 {list.down}</p>}
      <div className="flex flex-wrap gap-2">
        <select aria-label="Növ üzrə filtr" value={filter.kind} onChange={(e) => setFilter({ ...filter, kind: e.target.value, page: 0 })} className={select}>
          <option value="">Bütün növlər</option>
          {Object.entries(KIND_NAMES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
        <select aria-label="Status üzrə filtr" value={filter.status} onChange={(e) => setFilter({ ...filter, status: e.target.value, page: 0 })} className={select}>
          <option value="">Bütün statuslar</option>
          {STATUSES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </div>
      {error && <p role="status" className="text-sm text-amber-300">{error}</p>}
      {!list ? (
        !error && <p role="status" className="text-sm text-neutral-500">Yüklənir...</p>
      ) : list.rows.length === 0 ? (
        <p className="text-sm text-neutral-500">Rəy tapılmadı.</p>
      ) : (
        <ul className="space-y-2">
          {list.rows.map((r) => (
            <li key={r.id} className="space-y-1.5 rounded-xl border border-neutral-800 p-3 text-sm">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-neutral-500">
                <span className="font-semibold text-neutral-200">
                  {KIND_NAMES[r.kind]}{r.rating !== null && (r.rating === 1 ? " 👍" : " 👎")}
                </span>
                <span>{STATUSES.find(([s]) => s === r.status)?.[1]}</span>
                <span>{r.name ?? "Qonaq"}</span>
                <span className="break-all">{r.page}</span>
                <span>{DEVICE_NAMES[r.device]}, {r.screen_width}px</span>
                <span>{dateTime(r.created_at)}</span>
              </div>
              {r.message && <p className="whitespace-pre-wrap break-words">{r.message}</p>}
              <div className="flex gap-2">
                {r.status === "new" && <Button variant="secondary" size="sm" onClick={() => mark(r.id, "seen")}>Baxıldı</Button>}
                {r.status !== "done" && <Button variant="secondary" size="sm" onClick={() => mark(r.id, "done")}>Həll olundu</Button>}
              </div>
            </li>
          ))}
        </ul>
      )}
      {list && pages > 1 && (
        <div className="flex items-center justify-between gap-3">
          <Button variant="secondary" size="sm" disabled={filter.page === 0} onClick={() => setFilter({ ...filter, page: filter.page - 1 })}>← Yenilər</Button>
          <span className="text-xs text-neutral-500">{filter.page + 1} / {pages}</span>
          <Button variant="secondary" size="sm" disabled={filter.page + 1 >= pages} onClick={() => setFilter({ ...filter, page: filter.page + 1 })}>Köhnələr →</Button>
        </div>
      )}
    </Card>
  );
}
