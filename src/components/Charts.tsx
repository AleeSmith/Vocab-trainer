"use client";

import React, { useEffect, useState } from "react";
import { accuracySeries, linePaths, shortDay, summary, type DayStat } from "@/lib/stats";

const W = 300;
const H = 100;

function Axis({ days }: { days: DayStat[] }) {
  return (
    <div className="flex justify-between text-xs text-neutral-500">
      <span>{days[0] && shortDay(days[0].day)}</span>
      <span>{days.at(-1) && shortDay(days.at(-1)!.day)}</span>
    </div>
  );
}

function Frame({ title, label, children, days, note }: { title: string; label: string; children: React.ReactNode; days: DayStat[]; note: string }) {
  return (
    <section className="card space-y-2">
      <h3 className="text-sm font-semibold">{title}</h3>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="h-32 w-full overflow-visible" preserveAspectRatio="none">
        <line x1="0" x2={W} y1={H} y2={H} stroke="#cbd5e1" />
        <line x1="0" x2={W} y1="0" y2="0" stroke="#e2e8f0" strokeDasharray="3 3" />
        {children}
      </svg>
      <Axis days={days} />
      <p className="text-xs text-neutral-500">{note}</p>
    </section>
  );
}

export function ActivityChart({ days }: { days: DayStat[] }) {
  const peak = Math.max(1, ...days.map((d) => d.answers));
  const bw = W / days.length;
  return (
    <Frame title="Gündəlik fəaliyyət (cavab sayı)" label={`Gündəlik cavab sayı, ən çox ${peak}`} days={days} note={`Ən çox: ${peak} cavab`}>
      {days.map((d, i) => (
        <rect key={d.day} x={i * bw + 1} width={Math.max(bw - 2, 1)} y={H - (d.answers / peak) * H} height={(d.answers / peak) * H} fill="#2563eb" rx="1">
          <title>{`${shortDay(d.day)}: ${d.answers} cavab`}</title>
        </rect>
      ))}
    </Frame>
  );
}

export function AccuracyChart({ days }: { days: DayStat[] }) {
  const values = accuracySeries(days);
  const step = days.length > 1 ? W / (days.length - 1) : 0;
  return (
    <Frame title="Dəqiqlik zamanla (% doğru)" label="Gündəlik doğru cavab faizi" days={days} note="Cavab verilməyən günlərdə xətt kəsilir. Üst xətt 100%.">
      {linePaths(values, W, H, 100).map((d) => <path key={d} d={d} fill="none" stroke="#2563eb" strokeWidth="2" vectorEffect="non-scaling-stroke" />)}
      {values.map((v, i) => v !== null && (
        <circle key={days[i].day} cx={i * step} cy={H - v} r="2.5" fill="#2563eb"><title>{`${shortDay(days[i].day)}: ${v}%`}</title></circle>
      ))}
    </Frame>
  );
}

export function LearnedChart({ days }: { days: DayStat[] }) {
  const max = Math.max(1, ...days.map((d) => d.learned));
  return (
    <Frame title="Öyrənilən sözlər (yığılmış)" label={`Öyrənilən söz sayı, hazırda ${days.at(-1)?.learned ?? 0}`} days={days} note={`Doğru cavablanmış fərqli sözlər: ${days.at(-1)?.learned ?? 0}`}>
      {linePaths(days.map((d) => d.learned), W, H, max).map((d) => <path key={d} d={d} fill="none" stroke="#2563eb" strokeWidth="2" vectorEffect="non-scaling-stroke" />)}
    </Frame>
  );
}

// url: /api/stats, /api/stats?student=ID və ya /api/stats?group=ID
export default function Timeline({ url }: { url: string }) {
  const [days, setDays] = useState<DayStat[] | null>(null);
  const [state, setState] = useState<"loading" | "off">("loading");

  useEffect(() => {
    let alive = true;
    queueMicrotask(() => alive && setState("loading"));
    fetch(url)
      .then(async (res) => {
        const body = await res.json();
        if (!alive) return;
        if (res.ok && Array.isArray(body)) setDays(body);
        else setState("off");
      })
      .catch(() => alive && setState("off"));
    return () => { alive = false; };
  }, [url]);

  if (!days) {
    return <p role="status" className="notice">{state === "off" ? "Qrafiklər hələ aktiv deyil (bazada supabase/stats.sql işə salınmalıdır)." : "Qrafiklər yüklənir..."}</p>;
  }
  const s = summary(days);
  if (s.answers === 0 && s.learnedNow === 0) return <p className="notice">Son {days.length} gündə məlumat yoxdur.</p>;
  return (
    <div className="space-y-3">
      <p className="text-sm text-neutral-500">
        Son {days.length} gün: {s.answers} cavab, {s.accuracy ?? "—"}% doğru, {s.activeDays} aktiv gün, {s.learnedGain} yeni söz.
      </p>
      <div className="grid gap-3 md:grid-cols-2">
        <ActivityChart days={days} />
        <AccuracyChart days={days} />
        <LearnedChart days={days} />
      </div>
    </div>
  );
}
