"use client";

import React, { useEffect, useState } from "react";
import { Card, HardWords, Page, StudentReport, date, percent, type Hard, type Report } from "@/app/Report";
import Decks, { type Group } from "./Decks";
import Tests from "./Tests";
import Timeline from "@/components/Charts";

const BRANCHES = ["Elmlər", "28 May"];

type Stats = {
  groups: Group[];
  group: string | null;
  code: string | null;
  available: { id: string; name: string; hint: string }[];
  students: {
    id: string;
    name: string;
    answers: number;
    correct: number;
    words: number;
    points: number;
    last_active: string | null;
    mastered: number;
    days7: number;
    recent: number;
    recent_correct: number;
    previous: number;
    previous_correct: number;
  }[];
  hardest: Hard;
};

const ERRORS: Record<string, string> = {
  login: "Əvvəlcə ana səhifədə hesabınıza daxil olun.",
  forbidden: "Bu səhifə yalnız müəllimlər və adminlər üçündür.",
  unavailable: "Məlumatı oxumaq olmadı, bir az sonra yoxlayın.",
};

// Müəllimin baxmalı olduğu hallar
function warning(s: Stats["students"][number]) {
  if (!s.last_active) return "hələ başlamayıb";
  if (Date.now() - new Date(s.last_active).getTime() > 3 * 86_400_000) return "3 gündən çoxdur girmir";
  if (s.recent >= 10 && s.previous >= 10 && s.previous_correct / s.previous - s.recent_correct / s.recent >= 0.15) {
    return "nəticəsi düşüb";
  }
  return "";
}

export default function TeacherPage() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [report, setReport] = useState<Report | null>(null);
  const [studentId, setStudentId] = useState("");
  const [error, setError] = useState("");
  const [newName, setNewName] = useState("");
  const [chosenBranch, setChosenBranch] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);

  const load = async (group?: string | null) => {
    const res = await fetch(group ? `/api/teacher?group=${group}` : "/api/teacher").catch(() => null);
    const data = await res?.json().catch(() => null);
    if (res?.ok) setStats(data);
    else setError(ERRORS[data?.error] ?? ERRORS.unavailable);
  };

  const change = async (body: Record<string, string>, show?: string | null) => {
    setError("");
    setBusy(true);
    const res = await fetch("/api/teacher", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }).catch(() => null);
    const result = await res?.json().catch(() => null);
    if (!res?.ok) setError("Alınmadı, yenidən yoxlayın.");
    await load(body.action === "create" ? result?.id : show);
    setBusy(false);
    return res?.ok === true;
  };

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
    if (res?.ok) {
      setStudentId(id);
      setReport(await res.json());
    }
    else setError("Hesabatı açmaq olmadı.");
  };

  const branch = chosenBranch ?? stats?.groups.find((g) => g.id === stats.group)?.branch ?? BRANCHES[0];
  const branchGroups = stats?.groups.filter((g) => g.branch === branch) ?? [];
  const current = branchGroups.find((g) => g.id === stats?.group);
  const students = current ? (stats?.students ?? []) : [];

  const showBranch = (next: string) => {
    setChosenBranch(next);
    setSearch("");
    const first = stats?.groups.find((g) => g.branch === next);
    if (first) load(first.id);
  };
  const query = search.trim().toLocaleLowerCase("az");
  const matches = stats?.available.filter((s) => s.name.toLocaleLowerCase("az").includes(query)) ?? [];
  const field =
    "min-w-0 flex-1 rounded-xl border border-neutral-800 bg-neutral-900 px-3 py-2 text-sm focus:border-neutral-500 focus:outline-none";
  const button =
    "rounded-xl bg-neutral-100 px-4 py-2 text-sm font-medium text-neutral-950 hover:bg-white disabled:opacity-40 cursor-pointer";

  return (
    <Page title="Müəllim paneli">
      {!stats ? (
        <p role="status" className="text-sm text-neutral-400">{error || "Yüklənir..."}</p>
      ) : report ? (
        <StudentReport report={report} statsUrl={`/api/stats?student=${studentId}`} onClose={() => setReport(null)} />
      ) : (
        <>
          <div role="group" aria-label="Filial" className="grid grid-cols-2 gap-2">
            {BRANCHES.map((b) => (
              <button key={b} type="button" aria-pressed={branch === b} onClick={() => showBranch(b)}
                className={`rounded-xl border border-neutral-800 py-2 text-sm cursor-pointer ${
                  branch === b ? "bg-neutral-100 text-neutral-950" : "text-neutral-400 hover:text-white"
                }`}>
                {b} filialı
              </button>
            ))}
          </div>

          <Card title={`${branch}: qruplarım`}>
            {branchGroups.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {branchGroups.map((g) => (
                  <button key={g.id} type="button" aria-pressed={g.id === stats.group}
                    onClick={() => load(g.id)}
                    className={`rounded-full border border-neutral-800 px-3 py-1 text-sm cursor-pointer ${
                      g.id === stats.group ? "bg-neutral-100 text-neutral-950" : "text-neutral-400 hover:text-white"
                    }`}>
                    {g.name} ({g.size})
                  </button>
                ))}
              </div>
            )}
            <form className="flex gap-2"
              onSubmit={async (e) => {
                e.preventDefault();
                setChosenBranch(branch);
                if (await change({ action: "create", name: newName, branch })) setNewName("");
              }}>
              <input value={newName} onChange={(e) => setNewName(e.target.value)} aria-label="Yeni qrupun adı"
                placeholder="Yeni qrupun adı (məs. 9A)" maxLength={40} required pattern=".*\S.*" className={field} />
              <button type="submit" disabled={busy} className={button}>Qrup yarat</button>
            </form>
            {current && (
              <p className="text-xs text-neutral-500">
                «{current.name}» qrupunun kodu:{" "}
                <span className="font-mono text-base tracking-widest text-neutral-100">{stats.code}</span>. Tələbə bu kodla
                özü də qoşula bilər.{" "}
                <button type="button" disabled={busy}
                  onClick={() => {
                    if (confirm(`«${current.name}» qrupu silinsin? Tələbələrin hesabları və nəticələri qalır.`)) {
                      change({ action: "delete", group: current.id });
                    }
                  }}
                  className="underline hover:text-white cursor-pointer">
                  Qrupu sil
                </button>
              </p>
            )}
            {error && <p role="status" className="text-sm text-amber-300">{error}</p>}
          </Card>

          {current && (
            <Card title={`«${current.name}» qrupuna tələbə əlavə et`}>
              <input value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Tələbə axtar"
                placeholder="Adla axtar" className={`${field} w-full`} />
              {matches.length === 0 ? (
                <p className="text-sm text-neutral-500">Əlavə edilə bilən tələbə tapılmadı.</p>
              ) : (
                <ul className="max-h-60 overflow-y-auto text-sm">
                  {matches.map((s) => (
                    <li key={s.id} className="flex items-center justify-between gap-3 border-t border-neutral-900 py-1.5">
                      <span className="min-w-0 truncate">
                        {s.name} <span className="text-xs text-neutral-500">{s.hint}</span>
                      </span>
                      <button type="button" disabled={busy}
                        onClick={() => change({ action: "add", group: current.id, student: s.id }, current.id)}
                        className="shrink-0 underline hover:text-white cursor-pointer">
                        Əlavə et
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )}

          <Card title={`Tələbələr (${students.length})`}>
            {students.length === 0 ? (
              <p className="text-sm text-neutral-500">
                {current ? "Bu qrupda hələ tələbə yoxdur." : "Əvvəlcə qrup yaradın."}
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full whitespace-nowrap text-left text-sm">
                  <thead className="text-xs text-neutral-500">
                    <tr>
                      {["Ad", "Son aktivlik", "7 gündə", "Cavab", "Doğru", "Möhkəm söz", "Ay xalı"].map((h) => (
                        <th key={h} className="py-1.5 pr-4 font-normal">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {students.map((s) => (
                      <tr key={s.id} className="border-t border-neutral-900">
                        <td className="py-2 pr-4">
                          <button type="button" onClick={() => openReport(s.id)}
                            className="underline decoration-neutral-700 underline-offset-4 hover:text-white cursor-pointer">
                            {s.name}
                          </button>
                          <button type="button" disabled={busy}
                            onClick={() => change({ action: "remove", student: s.id }, stats.group)}
                            className="ml-3 text-xs text-neutral-500 underline hover:text-white cursor-pointer">
                            Çıxar
                          </button>
                          {warning(s) && <span className="block text-xs text-amber-300">⚠ {warning(s)}</span>}
                        </td>
                        <td className="pr-4 text-neutral-400">{date(s.last_active)}</td>
                        <td className="pr-4 tabular-nums">{s.days7}/7</td>
                        <td className="pr-4 tabular-nums">{s.answers}</td>
                        <td className="pr-4 tabular-nums">{percent(s.correct, s.answers)}</td>
                        <td className="pr-4 tabular-nums">{s.mastered}</td>
                        <td className="tabular-nums">{s.points}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          {current && (
            <Card title={`«${current.name}» qrupunun statistikası`}>
              <Timeline url={`/api/stats?group=${current.id}`} />
            </Card>
          )}

          <HardWords words={current ? stats.hardest : []} />

          <p><a href="/live/host" className="btn btn-secondary">🎮 Canlı sinif oyunu yarat</a></p>

          <Tests groups={stats.groups} students={students.map((s) => ({ id: s.id, name: s.name }))} />

          <Decks groups={stats.groups} />
        </>
      )}
    </Page>
  );
}
