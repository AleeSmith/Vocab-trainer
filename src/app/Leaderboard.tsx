"use client";

import React, { useRef, useState } from "react";

type Row = { place: number; nickname: string; points: number; is_me: boolean };

const MONTHS = [
  "Yanvar", "Fevral", "Mart", "Aprel", "May", "İyun",
  "İyul", "Avqust", "Sentyabr", "Oktyabr", "Noyabr", "Dekabr",
];
const MEDALS: Record<number, string> = { 1: "🥇", 2: "🥈", 3: "🥉" };

type Props = {
  onOpenChange: (open: boolean) => void;
};

export default function Leaderboard({ onOpenChange }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [signedIn, setSignedIn] = useState(true);
  const [month, setMonth] = useState("");

  const open = async () => {
    // Bakı vaxtı (UTC+4) ilə cari ay
    setMonth(MONTHS[new Date(Date.now() + 4 * 3600_000).getUTCMonth()]);
    setRows(null);
    setFailed(false);
    dialogRef.current?.showModal();
    onOpenChange(true);
    try {
      const res = await fetch("/api/leaderboard");
      if (!res.ok) throw new Error();
      const data = await res.json();
      setSignedIn(data.signedIn);
      setRows(data.rows);
    } catch {
      setFailed(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={open}
        aria-haspopup="dialog"
        className="shrink-0 py-2 text-sm text-neutral-300 hover:text-white cursor-pointer"
      >
        🏆 Reytinq
      </button>

      <dialog
        ref={dialogRef}
        aria-label="Aylıq reytinq"
        onClose={() => onOpenChange(false)}
        onClick={(e) => {
          if (e.target === e.currentTarget) e.currentTarget.close();
        }}
        className="mx-auto mb-0 mt-auto max-h-[85dvh] w-full max-w-md rounded-t-3xl border border-neutral-800 bg-neutral-950 text-neutral-100 backdrop:bg-black/70 sm:my-auto sm:rounded-3xl"
      >
        <div className="space-y-4 p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">{month} reytinqi</h2>
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              aria-label="Bağla"
              className="px-2 text-neutral-400 hover:text-white cursor-pointer"
            >
              ✕
            </button>
          </div>
          <p className="text-xs text-neutral-500">
            Bu ay doğru cavablanan hər fərqli söz 10 xaldır. Reytinqdə yalnız tələbələr görünür.
          </p>

          {failed ? (
            <p className="py-6 text-center text-sm text-amber-400">Reytinqi yükləmək olmadı.</p>
          ) : !rows ? (
            <p className="py-6 text-center text-sm text-neutral-400">Yüklənir...</p>
          ) : (
            <>
              {rows.length === 0 && (
                <p className="py-6 text-center text-sm text-neutral-400">
                  Bu ay hələ xal yoxdur. İlk siz olun!
                </p>
              )}
              <ol className="space-y-1.5">
                {rows.map((row, i) => (
                  <li
                    key={i}
                    className={`flex items-center gap-3 rounded-2xl border px-4 py-2.5 text-sm ${
                      row.is_me ? "border-neutral-300 bg-neutral-800" : "border-neutral-800"
                    } ${i === 10 ? "mt-4" : ""}`}
                  >
                    <span className="w-7 shrink-0 text-center">{MEDALS[row.place] ?? row.place}</span>
                    <span className="min-w-0 flex-1 truncate">
                      {row.nickname}
                      {row.is_me && <span className="text-neutral-400"> (siz)</span>}
                    </span>
                    <span className="tabular-nums">{row.points} xal</span>
                  </li>
                ))}
              </ol>
              {rows.length > 0 && !rows.some((r) => r.is_me) && (
                <p className="text-center text-xs text-neutral-400">
                  {signedIn
                    ? "Reytinqə düşmək üçün bu ay ən azı bir sözü doğru cavablayın."
                    : "Reytinqə düşmək üçün qeydiyyatdan keçin."}
                </p>
              )}
            </>
          )}
        </div>
      </dialog>
    </>
  );
}
