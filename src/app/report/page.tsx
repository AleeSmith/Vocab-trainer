"use client";

import React, { useState } from "react";

type Player = {
  id: string;
  nickname: string;
  attempts: number;
  correct: number;
  words: number;
  lastAt: string | null;
  misses: [string, number][];
};

type Report = { players: Player[]; truncated: boolean };

const percent = (p: Player) => Math.round((p.correct / p.attempts) * 100);

const formatDate = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("az-AZ") : "—";

// Excel formulu kimi işə düşməsin deyə =, +, -, @ ilə başlayan mətnin qarşısına ' qoyulur
const csvCell = (value: string | number) => {
  const text = String(value);
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
};

function downloadCsv(players: Player[]) {
  const rows = [
    ["İstifadəçi", "Cavab", "Doğru", "Faiz", "Fərqli söz", "Son fəaliyyət", "Ən çox səhv"],
    ...players.map((p) => [
      p.nickname,
      p.attempts,
      p.correct,
      percent(p),
      p.words,
      formatDate(p.lastAt),
      p.misses.map(([word, count]) => `${word} (${count})`).join(", "),
    ]),
  ];
  // BOM: Excel Azərbaycan hərflərini düzgün açsın
  const csv = "\uFEFF" + rows.map((r) => r.map(csvCell).join(",")).join("\r\n");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  link.download = "vocab-report.csv";
  link.click();
  URL.revokeObjectURL(link.href);
}

export default function ReportPage() {
  const [password, setPassword] = useState("");
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);

  const load = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = await res.json();
      if (res.ok) setReport(data);
      else setError(data.error);
    } catch {
      setError("Şəbəkə xətası");
    }
    setLoading(false);
  };

  return (
    <main className="min-h-dvh bg-neutral-950 px-5 py-8 text-neutral-100">
      <div className="mx-auto w-full max-w-2xl space-y-5">
        <h1 className="text-xl font-semibold">Nəticələr</h1>

        {!report ? (
          <form onSubmit={load} className="max-w-xs space-y-3">
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Parol"
              aria-label="Parol"
              required
              className="w-full rounded-2xl border border-neutral-800 bg-neutral-900 px-4 py-3 focus:border-neutral-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-2xl bg-neutral-100 py-3 text-sm font-medium text-neutral-950 cursor-pointer disabled:opacity-60"
            >
              {loading ? "Yüklənir..." : "Göstər"}
            </button>
            {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
          </form>
        ) : (
          <>
            <div className="flex items-center justify-between text-sm text-neutral-400">
              <span>{report.players.length} istifadəçi</span>
              <button
                type="button"
                onClick={() => downloadCsv(report.players)}
                className="rounded-full border border-neutral-700 px-4 py-1.5 text-neutral-200 hover:border-neutral-500 cursor-pointer"
              >
                CSV yüklə
              </button>
            </div>
            {report.truncated && (
              <p className="text-sm text-amber-400">
                Məlumat çoxdur: yalnız ilk 100 000 cavab hesablanıb.
              </p>
            )}
            <ul className="space-y-2">
              {report.players.map((p) => (
                <li key={p.id} className="rounded-2xl border border-neutral-800">
                  <button
                    type="button"
                    aria-expanded={openId === p.id}
                    onClick={() => setOpenId(openId === p.id ? null : p.id)}
                    className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left cursor-pointer"
                  >
                    <span className="min-w-0">
                      <span className="block truncate">{p.nickname}</span>
                      <span className="block text-xs text-neutral-500">
                        {p.correct}/{p.attempts} doğru · {p.words} söz
                      </span>
                    </span>
                    <span className="text-lg font-semibold">{percent(p)}%</span>
                  </button>
                  {openId === p.id && (
                    <div className="space-y-1 border-t border-neutral-800 px-4 py-3 text-sm text-neutral-400">
                      <p>Son fəaliyyət: {formatDate(p.lastAt)}</p>
                      <p>
                        Ən çox səhv:{" "}
                        {p.misses.length
                          ? p.misses.map(([word, count]) => `${word} (${count})`).join(", ")
                          : "yoxdur"}
                      </p>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </main>
  );
}
