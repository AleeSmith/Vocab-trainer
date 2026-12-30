"use client";

// Üç qrafik (Recharts). Charts.tsx bunu yalnız qrafik göstəriləndə yükləyir
import React from "react";
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { accuracySeries, shortDay, type DayStat } from "@/lib/stats";

const BLUE = "#2563eb";
const GRID = "#e2e8f0";
const TICK = { fontSize: 11, fill: "#64748b" };

type Point = DayStat & { accuracy: number | null };

const xAxis = <XAxis dataKey="day" tickFormatter={shortDay} tick={TICK} stroke="#cbd5e1" minTickGap={16} />;
const grid = <CartesianGrid stroke={GRID} strokeDasharray="3 3" vertical={false} />;

// Üzərinə gələndə həmin günün sayı
function tip(text: (p: Point) => string) {
  return (
    <Tooltip
      isAnimationActive={false}
      content={({ active, payload, label }) => {
        const point = payload?.[0]?.payload as Point | undefined;
        if (!active || !label) return null;
        return (
          <div className="rounded-lg border border-neutral-800 px-2.5 py-1.5 text-xs shadow-sm" style={{ background: "#ffffff" }}>
            <div className="text-neutral-500">{shortDay(String(label))}</div>
            <div className="font-semibold tabular-nums">{point ? text(point) : "cavab yoxdur"}</div>
          </div>
        );
      }}
    />
  );
}

function Frame({ title, label, note, children }: { title: string; label: string; note: string; children: React.ReactElement }) {
  return (
    <section className="card min-w-0 space-y-2">
      <h3 className="text-sm font-semibold">{title}</h3>
      <div role="group" aria-label={label}>
        <ResponsiveContainer width="100%" height={180} initialDimension={{ width: 300, height: 180 }}>
          {children}
        </ResponsiveContainer>
      </div>
      <p className="text-xs text-neutral-500">{note}</p>
    </section>
  );
}

export default function TimelineCharts({ days }: { days: DayStat[] }) {
  const accuracy = accuracySeries(days);
  const data: Point[] = days.map((d, i) => ({ ...d, accuracy: accuracy[i] }));
  const peak = Math.max(0, ...days.map((d) => d.answers));
  const learned = days.at(-1)?.learned ?? 0;
  const margin = { top: 6, right: 8, bottom: 0, left: 0 };
  return (
    <div className="grid gap-3 md:grid-cols-2">
      <Frame title="Gündəlik fəaliyyət (cavab sayı)" label={`Gündəlik cavab sayı, ən çox ${peak}`} note={`Ən çox: ${peak} cavab`}>
        <BarChart data={data} margin={margin}>
          {grid}
          {xAxis}
          <YAxis allowDecimals={false} tick={TICK} stroke="#cbd5e1" width={36} />
          {tip((p) => `${p.answers} cavab`)}
          <Bar dataKey="answers" fill={BLUE} radius={[2, 2, 0, 0]} isAnimationActive={false} />
        </BarChart>
      </Frame>
      <Frame title="Dəqiqlik zamanla (% doğru)" label="Gündəlik doğru cavab faizi" note="Cavab verilməyən günlərdə xətt kəsilir.">
        <LineChart data={data} margin={margin}>
          {grid}
          {xAxis}
          <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tickFormatter={(v) => `${v}%`} tick={TICK} stroke="#cbd5e1" width={40} />
          {tip((p) => (p.accuracy === null ? "cavab yoxdur" : `${p.accuracy}% (${p.correct}/${p.answers} doğru)`))}
          <Line dataKey="accuracy" stroke={BLUE} strokeWidth={2} dot={{ r: 2.5, fill: BLUE }} connectNulls={false} isAnimationActive={false} />
        </LineChart>
      </Frame>
      <Frame title="Öyrənilən sözlər (yığılmış)" label={`Öyrənilən söz sayı, hazırda ${learned}`} note={`Doğru cavablanmış fərqli sözlər: ${learned}`}>
        <LineChart data={data} margin={margin}>
          {grid}
          {xAxis}
          <YAxis allowDecimals={false} tick={TICK} stroke="#cbd5e1" width={36} />
          {tip((p) => `${p.learned} söz`)}
          <Line dataKey="learned" stroke={BLUE} strokeWidth={2} dot={false} isAnimationActive={false} />
        </LineChart>
      </Frame>
    </div>
  );
}
