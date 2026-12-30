"use client";

import React, { useRef, useState } from "react";

type Row = {
  place: number;
  nickname: string;
  points: number;
  is_me: boolean;
  // Açıq profil (public-profiles.sql)
  joined?: string;
  branch?: string | null;
  group?: string | null;
  words?: number;
  answers?: number;
  correct?: number;
  days?: number;
  streak?: number;
  enaz?: number | null; // doğruluq faizi
  azen?: number | null;
  avg_ms?: number | null;
  mastered?: number;
};

const MONTHS = [
  "Yanvar", "Fevral", "Mart", "Aprel", "May", "İyun",
  "İyul", "Avqust", "Sentyabr", "Oktyabr", "Noyabr", "Dekabr",
];
const MEDALS: Record<number, string> = { 1: "🥇", 2: "🥈", 3: "🥉" };

type Props = {
  onOpenChange: (open: boolean) => void;
};

function Profile({ row, onBack }: { row: Row; onBack: () => void }) {
  const stats = [
    [row.place, "yer (bu ay)"],
    [row.points, "xal (bu ay)"],
    [row.words ?? 0, "öyrənilən söz"],
    [row.answers ?? 0, "cavab"],
    [row.answers ? `${Math.round(((row.correct ?? 0) / row.answers) * 100)}%` : "—", "doğruluq"],
    [row.days ?? 0, "aktiv gün"],
  ];
  // Baza hələ yenilənməyibsə, yeni göstəricilər gizlənir
  if (row.streak !== undefined) {
    stats.push(
      [`🔥 ${row.streak}`, "ardıcıl gün"],
      [row.mastered ?? 0, "möhkəm söz"],
      [row.avg_ms ? `${(row.avg_ms / 1000).toFixed(1)} san` : "—", "orta cavab"],
    );
  }
  const directions = [
    ["EN → AZ", row.enaz],
    ["AZ → EN", row.azen],
  ] as const;
  const info = [
    ["Filial", row.branch],
    ["Qrup", row.group],
    ["Qoşulub", row.joined && new Date(row.joined).toLocaleDateString("en-GB").replace(/\//g, ".")],
  ];
  return (
    <div className="space-y-4">
      <dl className="space-y-1 text-sm">
        {info.map(
          ([label, value]) =>
            value && (
              <div key={label} className="flex justify-between gap-3">
                <dt className="text-neutral-500">{label}</dt>
                <dd>{value}</dd>
              </div>
            )
        )}
      </dl>
      <div className="grid grid-cols-3 gap-2 text-center">
        {stats.map(([value, label]) => (
          <div key={label} className="rounded-2xl border border-neutral-800 px-2 py-3">
            <div className="text-lg font-semibold tabular-nums">{value}</div>
            <div className="text-xs text-neutral-500">{label}</div>
          </div>
        ))}
      </div>
      {row.streak !== undefined && (
        <dl className="space-y-2 text-sm">
          {directions.map(([label, percent]) => (
            <div key={label} className="flex items-center gap-3">
              <dt className="w-20 shrink-0 text-neutral-500">{label}</dt>
              <dd className="flex min-w-0 flex-1 items-center gap-3">
                <span className="h-2 flex-1 overflow-hidden rounded-full bg-neutral-800">
                  <span className="block h-full rounded-full bg-blue-600" style={{ width: `${percent ?? 0}%` }} />
                </span>
                <span className="w-10 text-right tabular-nums">{percent == null ? "—" : `${percent}%`}</span>
              </dd>
            </div>
          ))}
          <p className="text-xs text-neutral-500">Variantlı suallarda doğruluq. Möhkəm söz: ayrı günlərdə təkrar doğru cavablanıb.</p>
        </dl>
      )}
      <button type="button" onClick={onBack} className="btn btn-secondary btn-sm w-full">
        ← Reytinqə qayıt
      </button>
    </div>
  );
}

export default function Leaderboard({ onOpenChange }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [signedIn, setSignedIn] = useState(true);
  const [month, setMonth] = useState("");
  const [profile, setProfile] = useState<Row | null>(null);

  const open = async () => {
    // Bakı vaxtı (UTC+4) ilə cari ay
    setMonth(MONTHS[new Date(Date.now() + 4 * 3600_000).getUTCMonth()]);
    setRows(null);
    setProfile(null);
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
        className="navbtn navbtn-gold shrink-0"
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
            <h2 className="font-semibold">{profile ? profile.nickname : `${month} reytinqi`}</h2>
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              aria-label="Bağla"
              className="px-2 text-neutral-400 hover:text-white cursor-pointer"
            >
              ✕
            </button>
          </div>
          {!profile && (
            <p className="text-xs text-neutral-500">
              Bu ay doğru cavablanan hər fərqli söz 10 xaldır. Reytinqdə yalnız tələbələr görünür.
            </p>
          )}

          {profile ? (
            <Profile row={profile} onBack={() => setProfile(null)} />
          ) : failed ? (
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
                  <li key={i} className={i === 10 ? "mt-4" : ""}>
                  <button
                    type="button"
                    disabled={row.answers === undefined}
                    onClick={() => setProfile(row)}
                    className={`flex w-full items-center gap-3 rounded-2xl border px-4 py-2.5 text-left text-sm enabled:cursor-pointer enabled:hover:border-neutral-600 ${
                      row.is_me ? "border-neutral-300 bg-neutral-800" : "border-neutral-800"
                    }`}
                  >
                    <span className="w-7 shrink-0 text-center">{MEDALS[row.place] ?? row.place}</span>
                    <span className="min-w-0 flex-1 truncate">
                      {row.nickname}
                      {row.is_me && <span className="text-neutral-400"> (siz)</span>}
                    </span>
                    <span className="tabular-nums">{row.points} xal</span>
                  </button>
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
