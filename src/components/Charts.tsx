"use client";

import React, { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { summary, type DayStat } from "@/lib/stats";

// Recharts böyükdür, ona görə yalnız göstəriləcək qrafik olanda yüklənir
const TimelineCharts = dynamic(() => import("./TimelineCharts"), {
  ssr: false,
  loading: () => <p role="status" className="notice">Qrafiklər yüklənir...</p>,
});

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
      <TimelineCharts days={days} />
    </div>
  );
}
