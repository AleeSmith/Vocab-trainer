"use client";

// «Mənim günlərim»: hansı gün hədəfə çatılıb. Məlumat bazadan gəlir, bütün cihazlarda eynidir
import React, { useEffect, useState } from "react";
import { DAILY_GOAL } from "@/lib/daily";
import { monthCells, shiftMonth, streaks, type DayCount } from "@/lib/wordtools";

const DAYS = 180; // bazanın verdiyi ən uzun müddət
const WEEK = ["B.e", "Ç.a", "Ç", "C.a", "C", "Ş", "B"];
const MONTHS = ["Yanvar", "Fevral", "Mart", "Aprel", "May", "İyun", "İyul", "Avqust", "Sentyabr", "Oktyabr", "Noyabr", "Dekabr"];

export default function StreakCalendar() {
  const [days, setDays] = useState<DayCount[] | null>(null);
  const [shown, setShown] = useState<string | null>(null); // «2026-12»

  useEffect(() => {
    fetch(`/api/stats?days=${DAYS}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => Array.isArray(data) && data.length && setDays(data))
      .catch(() => {});
  }, []);
  if (!days) return null;

  const today = days[days.length - 1].day;
  const month = shown ?? today.slice(0, 7);
  const count = new Map(days.map((d) => [d.day, d.answers]));
  const { current, best, active } = streaks(days);
  const [year, number] = month.split("-").map(Number);

  return (
    <section className="card space-y-3">
      <h2 className="text-sm font-semibold">Mənim günlərim</h2>
      <div className="grid grid-cols-3 gap-2 text-center">
        {[[`🔥 ${current}`, "gün ardıcıl"], [best, "ən uzun seriya"], [active, "aktiv gün"]].map(([value, label]) => (
          <div key={label} className="card !p-2">
            <b className="text-xl tabular-nums">{value}</b>
            <p className="text-xs text-neutral-500">{label}</p>
          </div>
        ))}
      </div>
      <div className="mx-auto max-w-sm space-y-2">
        <div className="flex items-center justify-between">
          <button type="button" aria-label="Əvvəlki ay" className="btn btn-secondary btn-sm"
            disabled={month <= days[0].day.slice(0, 7)} onClick={() => setShown(shiftMonth(month, -1))}>←</button>
          <b>{MONTHS[number - 1]} {year}</b>
          <button type="button" aria-label="Sonrakı ay" className="btn btn-secondary btn-sm"
            disabled={month >= today.slice(0, 7)} onClick={() => setShown(shiftMonth(month, 1))}>→</button>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center text-xs">
          {WEEK.map((d) => <span key={d} className="text-neutral-500">{d}</span>)}
          {monthCells(month).map((day, i) => {
            if (!day) return <span key={i} />;
            const n = count.get(day) ?? 0;
            const full = n >= DAILY_GOAL;
            return (
              <span key={day} title={`${n} cavab`} aria-label={`${Number(day.slice(8))}: ${n} cavab`} role="img"
                className={`grid aspect-square place-items-center rounded-lg ${day === today ? "ring-2 ring-amber-500" : ""}`}
                style={{ background: full ? "#2563eb" : n ? "#93c5fd" : "var(--soft, #f1f5f9)", color: full ? "#fff" : n ? "#0f172a" : undefined }}>
                {Number(day.slice(8))}
              </span>
            );
          })}
        </div>
      </div>
      <p className="flex flex-wrap justify-center gap-3 text-xs text-neutral-500">
        <span><i className="mr-1 inline-block size-3 rounded bg-[#2563eb]" />Hədəf tamam ({DAILY_GOAL}+)</span>
        <span><i className="mr-1 inline-block size-3 rounded bg-[#93c5fd]" />Qismən</span>
        <span>Test cavabları sayılır</span>
      </p>
    </section>
  );
}
