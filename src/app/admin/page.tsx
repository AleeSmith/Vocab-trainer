"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";

type User = {
  name: string;
  email: string;
  registered: string;
  last_sign_in: string | null;
  provider: string | null;
  answers: number;
  correct: number;
  words: number;
  points: number;
  last_active: string | null;
};

type Stats = {
  totals: { users: number; answers: number; correct: number; active7: number; guests: number; guestAnswers: number };
  daily: { day: string; answers: number }[];
  users: User[];
  hardest: { word: string; answers: number; wrong: number }[];
  modes: { mode: string; answers: number; correct: number; avg_ms: number | null }[];
};

const percent = (part: number, total: number) => (total ? `${Math.round((part / total) * 100)}%` : "—");
const date = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("az-AZ") : "—");

const ERRORS: Record<string, string> = {
  login: "Əvvəlcə ana səhifədə hesabınıza daxil olun.",
  forbidden: "Bu səhifə yalnız admin üçündür.",
  unavailable: "Məlumatı oxumaq olmadı. accounts.sql faylının işə salındığını yoxlayın.",
};

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3 rounded-2xl border border-neutral-800 p-4">
      <h2 className="text-sm font-semibold">{title}</h2>
      {children}
    </section>
  );
}

export default function AdminPage() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/admin")
      .then(async (res) => {
        const data = await res.json();
        if (res.ok) setStats(data);
        else setError(ERRORS[data.error] ?? ERRORS.unavailable);
      })
      .catch(() => setError("Şəbəkə xətası"));
  }, []);

  const peak = Math.max(1, ...(stats?.daily.map((d) => d.answers) ?? []));

  return (
    <main className="min-h-dvh bg-neutral-950 px-5 py-8 text-neutral-100">
      <div className="mx-auto w-full max-w-4xl space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-semibold">Admin panel</h1>
          <Link href="/" className="text-sm text-neutral-400 hover:text-white">← Proqrama qayıt</Link>
        </div>

        {!stats ? (
          <p role="status" className="text-sm text-neutral-400">{error || "Yüklənir..."}</p>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                ["Qeydiyyatlı", stats.totals.users],
                ["Aktiv (7 gün)", stats.totals.active7],
                ["Cavab", stats.totals.answers],
                ["Doğru", percent(stats.totals.correct, stats.totals.answers)],
              ].map(([label, value]) => (
                <div key={label} className="rounded-2xl border border-neutral-800 p-4">
                  <div className="text-2xl font-semibold tabular-nums">{value}</div>
                  <div className="text-xs text-neutral-500">{label}</div>
                </div>
              ))}
            </div>
            <p className="text-xs text-neutral-500">
              Qonaqlar: {stats.totals.guests} brauzer, {stats.totals.guestAnswers} cavab
            </p>

            <Card title="Son 14 gün (cavab sayı)">
              <div className="flex h-32 items-end gap-1">
                {stats.daily.map((d) => (
                  <div key={d.day} title={`${d.day}: ${d.answers}`} className="flex h-full flex-1 flex-col justify-end">
                    <div className="rounded-t bg-emerald-500" style={{ height: `${(d.answers / peak) * 100}%` }} />
                  </div>
                ))}
              </div>
              <div className="flex justify-between text-xs text-neutral-500">
                <span>{stats.daily[0]?.day}</span>
                <span>ən çox: {peak}</span>
                <span>{stats.daily.at(-1)?.day}</span>
              </div>
            </Card>

            <Card title="İstifadəçilər">
              <div className="overflow-x-auto">
                <table className="w-full whitespace-nowrap text-left text-sm">
                  <thead className="text-xs text-neutral-500">
                    <tr>
                      {["Ad", "E-poçt", "Qeydiyyat", "Son aktivlik", "Cavab", "Doğru", "Söz", "Ay xalı"].map((h) => (
                        <th key={h} className="py-1.5 pr-4 font-normal">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {stats.users.map((u) => (
                      <tr key={u.email} className="border-t border-neutral-900">
                        <td className="py-2 pr-4">{u.name}</td>
                        <td className="pr-4 text-neutral-400">{u.email}</td>
                        <td className="pr-4 text-neutral-400">{date(u.registered)}</td>
                        <td className="pr-4 text-neutral-400">{date(u.last_active)}</td>
                        <td className="pr-4 tabular-nums">{u.answers}</td>
                        <td className="pr-4 tabular-nums">{percent(u.correct, u.answers)}</td>
                        <td className="pr-4 tabular-nums">{u.words}</td>
                        <td className="tabular-nums">{u.points}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>

            <div className="grid gap-4 sm:grid-cols-2">
              <Card title="Ən çətin sözlər">
                <ul className="space-y-1 text-sm">
                  {stats.hardest.map((h) => (
                    <li key={h.word} className="flex justify-between">
                      <span>{h.word}</span>
                      <span className="text-neutral-400">{h.wrong} səhv / {h.answers}</span>
                    </li>
                  ))}
                </ul>
              </Card>
              <Card title="Rejimlər">
                <ul className="space-y-2 text-sm">
                  {stats.modes.map((m) => (
                    <li key={m.mode} className="flex justify-between">
                      <span>{m.mode === "fast" ? "⚡ Sürətli" : "Adi"}</span>
                      <span className="text-neutral-400">
                        {m.answers} cavab · {percent(m.correct, m.answers)} doğru
                        {m.avg_ms ? ` · ${(m.avg_ms / 1000).toFixed(1)} san` : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              </Card>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
