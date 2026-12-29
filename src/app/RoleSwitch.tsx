"use client";

import React, { useEffect, useState } from "react";

const ROLES = [
  ["student", "Tələbə"],
  ["teacher", "Müəllim"],
  ["admin", "Admin"],
] as const;

export const ACCOUNT_EVENT = "vocab-account";

// Yalnız baş adminə görünür: saytı başqa rolda yoxlamaq üçün
export default function RoleSwitch() {
  const [viewAs, setViewAs] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const load = () =>
      fetch("/api/auth")
        .then((res) => res.json())
        .then(({ account }) => setViewAs(account?.canSwitch ? account.viewAs : null))
        .catch(() => {});
    load();
    window.addEventListener(ACCOUNT_EVENT, load);
    return () => window.removeEventListener(ACCOUNT_EVENT, load);
  }, []);

  if (!viewAs) return null;

  const choose = async (role: string) => {
    setBusy(true);
    setFailed(false);
    const res = await fetch("/api/me", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "view", role }),
    }).catch(() => null);
    // Səhifə yenidən yüklənir ki, hər şey yeni rola görə oxunsun
    if (res?.ok) return window.location.reload();
    setFailed(true);
    setBusy(false);
  };

  return (
    <>
    {/* Üzən düymələr səhifənin sonunu örtməsin */}
    <div aria-hidden className="h-14 shrink-0" />
    <div role="group" aria-label="Rol kimi bax"
      className="fixed bottom-3 left-1/2 z-50 flex -translate-x-1/2 items-center gap-1 whitespace-nowrap rounded-full border border-neutral-700 bg-neutral-900 p-1 text-xs shadow-lg">
      <span className="px-2 text-neutral-400">{failed ? "Alınmadı" : "Rol:"}</span>
      {ROLES.map(([role, label]) => (
        <button key={role} type="button" disabled={busy} aria-pressed={viewAs === role}
          onClick={() => choose(role)}
          className={`rounded-full px-3 py-1 cursor-pointer disabled:opacity-40 ${
            viewAs === role ? "bg-neutral-100 text-neutral-950" : "text-neutral-300 hover:text-white"
          }`}>
          {label}
        </button>
      ))}
    </div>
    </>
  );
}
