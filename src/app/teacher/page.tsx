"use client";

import React, { useEffect, useState } from "react";
import { Card, HardWords, Page, StudentReport, date, percent, type Hard, type Report } from "@/app/Report";

type Stats = {
  code: string;
  students: {
    id: string;
    name: string;
    answers: number;
    correct: number;
    words: number;
    points: number;
    last_active: string | null;
  }[];
  hardest: Hard;
};

const ERRORS: Record<string, string> = {
  login: "Əvvəlcə ana səhifədə hesabınıza daxil olun.",
  forbidden: "Bu səhifə yalnız müəllimlər üçündür.",
  unavailable: "Məlumatı oxumaq olmadı, bir az sonra yoxlayın.",
};

export default function TeacherPage() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/teacher")
      .then(async (res) => {
        const data = await res.json();
        if (res.ok) setStats(data);
        else setError(ERRORS[data.error] ?? ERRORS.unavailable);
      })
      .catch(() => setError("Şəbəkə xətası"));
  }, []);

  const openReport = async (id: string) => {
    setError("");
    const res = await fetch(`/api/teacher?student=${id}`).catch(() => null);
    if (res?.ok) setReport(await res.json());
    else setError("Hesabatı açmaq olmadı.");
  };

  return (
    <Page title="Müəllim paneli">
      {!stats ? (
        <p role="status" className="text-sm text-neutral-400">{error || "Yüklənir..."}</p>
      ) : report ? (
        <StudentReport report={report} onClose={() => setReport(null)} />
      ) : (
        <>
          <Card title="Qrup kodu">
            <p className="font-mono text-2xl tracking-widest">{stats.code}</p>
            <p className="text-xs text-neutral-500">
              Tələbələr bu kodu «Nəticələrim» səhifəsində yazıb qrupunuza qoşulur.
            </p>
          </Card>

          <Card title={`Tələbələr (${stats.students.length})`}>
            {stats.students.length === 0 ? (
              <p className="text-sm text-neutral-500">Hələ heç kim qoşulmayıb.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full whitespace-nowrap text-left text-sm">
                  <thead className="text-xs text-neutral-500">
                    <tr>
                      {["Ad", "Son aktivlik", "Cavab", "Doğru", "Söz", "Ay xalı"].map((h) => (
                        <th key={h} className="py-1.5 pr-4 font-normal">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {stats.students.map((s) => (
                      <tr key={s.id} className="border-t border-neutral-900">
                        <td className="py-2 pr-4">
                          <button type="button" onClick={() => openReport(s.id)}
                            className="underline decoration-neutral-700 underline-offset-4 hover:text-white cursor-pointer">
                            {s.name}
                          </button>
                        </td>
                        <td className="pr-4 text-neutral-400">{date(s.last_active)}</td>
                        <td className="pr-4 tabular-nums">{s.answers}</td>
                        <td className="pr-4 tabular-nums">{percent(s.correct, s.answers)}</td>
                        <td className="pr-4 tabular-nums">{s.words}</td>
                        <td className="tabular-nums">{s.points}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {error && <p role="status" className="text-sm text-amber-300">{error}</p>}
          </Card>

          <HardWords words={stats.hardest} />
        </>
      )}
    </Page>
  );
}
