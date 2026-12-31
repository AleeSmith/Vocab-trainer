"use client";

import React, { useEffect, useState } from "react";
import { Card, Page, StudentReport, type Report } from "@/app/Report";
import StreakCalendar from "@/components/StreakCalendar";
import FeedbackButton from "@/components/feedback/FeedbackButton";

type Data = {
  info: { role: "student" | "teacher"; isAdmin: boolean; teacher: string | null };
  report: Report;
  group: { name: string; branch: string; teacher: string; members: { name: string; me: boolean }[] } | null;
};

const ERRORS: Record<string, string> = {
  login: "Əvvəlcə ana səhifədə hesabınıza daxil olun.",
  unavailable: "Nəticələri oxumaq olmadı, bir az sonra yoxlayın.",
};

export default function MyResultsPage() {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");
  const [code, setCode] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    fetch("/api/me")
      .then(async (res) => {
        const body = await res.json();
        if (res.ok) setData(body);
        else setError(ERRORS[body.error] ?? ERRORS.unavailable);
      })
      .catch(() => setError("Şəbəkə xətası"));
  }, []);

  const changeGroup = async (body: { action: "join" | "leave"; code?: string }) => {
    setMessage("");
    const res = await fetch("/api/me", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }).catch(() => null);
    const result = await res?.json().catch(() => null);
    if (!res?.ok) {
      return setMessage(result?.error === "code" ? "Belə kod yoxdur." : "Alınmadı, yenidən yoxlayın.");
    }
    setCode("");
    // Qrup məlumatı yeni vəziyyətə görə yenidən oxunur
    const fresh = await fetch("/api/me").then((r) => (r.ok ? r.json() : null)).catch(() => null);
    setData((d) => fresh ?? (d && { ...d, group: null, info: { ...d.info, teacher: result.teacher } }));
  };

  return (
    <Page title="Nəticələrim">
      {!data ? (
        <p role="status" className="text-sm text-neutral-400">{error || "Yüklənir..."}</p>
      ) : (
        <>
          <StreakCalendar />
          <StudentReport report={data.report} statsUrl="/api/stats" />
          {data.info.role === "student" && !data.info.isAdmin && (
            <Card title={data.group ? `Qrupum: ${data.group.name}` : "Müəllim qrupu"}>
              {data.info.teacher ? (
                <p className="text-sm">
                  Müəlliminiz: <strong>{data.info.teacher}</strong>. Nəticələrinizi görür.{" "}
                  <button type="button" onClick={() => changeGroup({ action: "leave" })}
                    className="btn btn-quiet-danger btn-sm ml-2">
                    Qrupdan çıx
                  </button>
                </p>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    changeGroup({ action: "join", code });
                  }}
                  className="space-y-2"
                >
                  <p className="text-sm text-neutral-400">
                    Müəlliminizin verdiyi kodu yazın. Qoşulandan sonra o, nəticələrinizi görəcək.
                  </p>
                  <div className="flex gap-2">
                    <input value={code} onChange={(e) => setCode(e.target.value)} aria-label="Qrup kodu"
                      placeholder="Qrup kodu" maxLength={20} required
                      className="min-w-0 flex-1 rounded-xl border border-neutral-800 bg-neutral-900 px-3 py-2 text-sm uppercase focus:border-neutral-500 focus:outline-none" />
                    <button type="submit" className="rounded-xl bg-neutral-100 px-4 text-sm font-medium text-neutral-950 hover:bg-white cursor-pointer">
                      Qoşul
                    </button>
                  </div>
                </form>
              )}
              {data.group && (
                <>
                  <p className="text-xs text-neutral-500">
                    {data.group.branch} filialı · {data.group.members.length} tələbə
                  </p>
                  <ul className="text-sm">
                    {data.group.members.map((m, i) => (
                      <li key={i} className="border-t border-neutral-900 py-1.5">
                        {m.name} {m.me && <span className="text-xs text-neutral-500">(siz)</span>}
                      </li>
                    ))}
                  </ul>
                </>
              )}
              {message && <p role="status" className="text-sm text-amber-300">{message}</p>}
              <div className="border-t border-neutral-800 pt-3">
                <p className="mb-2 text-sm text-neutral-400">Siz özünüz müəllimsiniz?</p>
                <FeedbackButton form="teacher" />
              </div>
            </Card>
          )}
        </>
      )}
    </Page>
  );
}
