"use client";

import React, { useState } from "react";
import Link from "next/link";

export default function ResetPage() {
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [done, setDone] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    // Supabase bərpa linki tokeni ünvanın # hissəsində göndərir
    const token = new URLSearchParams(window.location.hash.slice(1)).get("access_token");
    if (!token) {
      setMessage("Link etibarsızdır. «Parolu unutdum» ilə yenisini istəyin.");
      return;
    }
    const res = await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "reset", password, access_token: token }),
    }).catch(() => null);
    if (res?.ok) setDone(true);
    else setMessage((await res?.json().catch(() => null))?.error ?? "Şəbəkə xətası");
  };

  return (
    <main className="min-h-dvh bg-neutral-950 text-neutral-100 flex items-center justify-center p-6">
      <div className="w-full max-w-xs space-y-3 text-center">
        <h1 className="text-xl font-semibold">Yeni parol</h1>
        {done ? (
          <p className="text-sm text-emerald-300">Parol dəyişdirildi.</p>
        ) : (
          <form onSubmit={submit} className="space-y-3">
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)}
              placeholder="Yeni parol (ən azı 8 simvol)" aria-label="Yeni parol" autoComplete="new-password"
              minLength={8} required
              className="w-full rounded-2xl border border-neutral-800 bg-neutral-900 px-4 py-3.5 text-center focus:border-neutral-500 focus:outline-none" />
            <button type="submit" className="w-full rounded-2xl bg-neutral-100 py-3.5 text-sm font-medium text-neutral-950 cursor-pointer">
              Yadda saxla
            </button>
          </form>
        )}
        {message && <p role="status" className="text-sm text-amber-300">{message}</p>}
        {/* Tam yenidən yükləmə: əsas səhifə hesabı yenidən oxusun */}
        <Link href="/" className="block text-sm text-neutral-400 hover:text-neutral-200">Ana səhifə</Link>
      </div>
    </main>
  );
}
