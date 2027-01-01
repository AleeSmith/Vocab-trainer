"use client";

// Test ayarları: rejim, sual formatı və istiqamət
import React from "react";
import { DIRECTIONS, FORMATS, type Direction, type Format } from "@/app/questions";

export type Mode = "normal" | "fast";

const MODES: [Mode, string][] = [
  ["normal", "Adi"],
  ["fast", "⚡ Sürətli"],
];

// Seçimin arxasındakı fon: .seg-in 0.25rem daxili boşluğu və gap-1 nəzərə alınır
function Pill({ index, count, cols }: { index: number; count: number; cols: number }) {
  if (index < 0) return null;
  const rows = Math.ceil(count / cols);
  return (
    <span aria-hidden className="pill" style={{
      left: "0.25rem",
      top: "0.25rem",
      width: `calc((100% - 0.5rem - ${(cols - 1) * 0.25}rem) / ${cols})`,
      height: `calc((100% - 0.5rem - ${(rows - 1) * 0.25}rem) / ${rows})`,
      translate: `calc(${index % cols} * (100% + 0.25rem)) calc(${Math.floor(index / cols)} * (100% + 0.25rem))`,
    }} />
  );
}

function Segment<T extends string>({ label, items, value, onChange, cols }: {
  label: string; items: readonly (readonly [T, string])[]; value: T; onChange: (v: T) => void; cols: string;
}) {
  return (
    <div role="group" aria-label={label} className={`seg grid ${cols} gap-1 text-sm`}>
      <Pill index={items.findIndex(([v]) => v === value)} count={items.length} cols={cols === "grid-cols-3" ? 3 : 2} />
      {items.map(([v, text]) => (
        <button key={v} type="button" aria-pressed={value === v} onClick={() => onChange(v)}
          className={`rounded-full py-0.5 transition cursor-pointer ${
            value === v ? "text-neutral-950" : "text-neutral-400 hover:text-white"
          }`}>
          {text}
        </button>
      ))}
    </div>
  );
}

type Props = {
  mode: Mode; format: Format; direction: Direction;
  onMode: (m: Mode) => void; onFormat: (f: Format) => void; onDirection: (d: Direction) => void;
};

export default function SettingsPanel({ mode, format, direction, onMode, onFormat, onDirection }: Props) {
  return (
    <>
      <Segment label="Rejim" items={MODES} value={mode} onChange={onMode} cols="grid-cols-2" />
      <Segment label="Sual formatı" items={FORMATS} value={format} onChange={onFormat} cols="grid-cols-2" />
      <Segment label="İstiqamət" items={DIRECTIONS} value={direction} onChange={onDirection} cols="grid-cols-3" />
    </>
  );
}
