"use client";

import React, { useEffect, useState } from "react";
import { Card, DailyChart, Page, StudentReport, date, percent, type Report } from "@/app/Report";
import AdminFeedback from "@/components/feedback/AdminFeedback";
import AdminWords from "./AdminWords";

type User = {
  id: string;
  role: "student" | "teacher";
  is_admin: boolean;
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
  me: string;
  owner: string | null;
  hardest: { word: string; answers: number; wrong: number }[];
  modes: { mode: string; answers: number; correct: number; avg_ms: number | null }[];
};

type Role = User["role"] | "admin";
const ROLE_NAMES: Record<Role, string> = { student: "tələbə", teacher: "müəllim", admin: "admin" };

const ERRORS: Record<string, string> = {
  login: "Əvvəlcə ana səhifədə hesabınıza daxil olun.",
  forbidden: "Bu səhifə yalnız admin üçündür.",
  unavailable: "Məlumatı oxumaq olmadı. accounts.sql və roles.sql fayllarının işə salındığını yoxlayın.",
};

export default function AdminPage() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [report, setReport] = useState<Report | null>(null);
  const [studentId, setStudentId] = useState("");

  useEffect(() => {
    fetch("/api/admin")
      .then(async (res) => {
        const data = await res.json();
        if (res.ok) setStats(data);
        else setError(ERRORS[data.error] ?? ERRORS.unavailable);
      })
      .catch(() => setError("Şəbəkə xətası"));
  }, []);

  const setRole = async (user: User, role: Role) => {
    setNotice("");
    if (role === "admin" && !window.confirm(`${user.name} admin olsun? Admin bütün istifadəçiləri və e-poçtları görür, rolları dəyişə bilir.`)) return;
    const res = await fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ user_id: user.id, role }),
    }).catch(() => null);
    if (!res?.ok) return setNotice("Rol dəyişmədi, yenidən yoxlayın.");
    const change = role === "admin" ? { is_admin: true } : { is_admin: false, role };
    setStats((s) => s && { ...s, users: s.users.map((u) => (u.id === user.id ? { ...u, ...change } : u)) });
    setNotice(`${user.name}: ${ROLE_NAMES[role]} oldu.`);
  };

  const openReport = async (id: string) => {
    const res = await fetch(`/api/teacher?student=${id}`).catch(() => null);
    if (res?.ok) {
      setStudentId(id);
      setReport(await res.json());
      window.scrollTo(0, 0);
    } else setNotice("Hesabatı açmaq olmadı.");
  };

  return (
    <Page title="Admin panel">
        {!stats ? (
          <p role="status" className="text-sm text-neutral-400">{error || "Yüklənir..."}</p>
        ) : report ? (
          <StudentReport report={report} studentId={studentId} onClose={() => setReport(null)} />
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

            <DailyChart daily={stats.daily} />

            <AdminWords />

            <AdminFeedback />

            <Card title="İstifadəçilər">
              <p className="text-xs text-neutral-500">Nəticələrə baxmaq üçün istifadəçinin adına klikləyin.</p>
              <div className="overflow-x-auto">
                <table className="w-full whitespace-nowrap text-left text-sm">
                  <thead className="text-xs text-neutral-500">
                    <tr>
                      {["Ad", "Rol", "E-poçt", "Qeydiyyat", "Son aktivlik", "Cavab", "Doğru", "Söz", "Ay xalı"].map((h) => (
                        <th key={h} className="py-1.5 pr-4 font-normal">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {stats.users.map((u) => (
                      <tr key={u.email} className="border-t border-neutral-900">
                        <td className="py-2 pr-4">
                          <button type="button" onClick={() => openReport(u.id)} className="btn-name">
                            {u.name}
                          </button>
                        </td>
                        <td className="pr-4">
                          {u.id === stats.owner ? "Baş admin" : u.id === stats.me || (u.is_admin && stats.me !== stats.owner) ? (u.is_admin ? "Admin" : u.role === "teacher" ? "Müəllim" : "Tələbə") : (
                            <select
                              aria-label={`${u.name} rolu`}
                              value={u.is_admin ? "admin" : u.role}
                              onChange={(e) => setRole(u, e.target.value as Role)}
                              className="rounded-lg border border-neutral-800 bg-neutral-900 px-2 py-1 text-sm"
                            >
                              <option value="student">Tələbə</option>
                              <option value="teacher">Müəllim</option>
                              {stats.me === stats.owner && <option value="admin">Admin</option>}
                            </select>
                          )}
                        </td>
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
              {notice && <p role="status" className="text-sm text-amber-300">{notice}</p>}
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
    </Page>
  );
}
