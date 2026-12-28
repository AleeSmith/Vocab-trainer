"use client";

import Arena from "@/app/Arena";
import { GAME } from "@/app/game";

import React, { useState } from "react";

export type Account = { name: string; isAdmin: boolean; isTeacher: boolean };

type View = "signup" | "login" | "recover" | "guest";

type Props = {
  guestId: string;
  guestName: string;
  onSignedIn: (account: Account, claimed: number) => void;
  onGuest: (name: string) => void;
  onCancel?: () => void;
};

const input =
  "w-full rounded-2xl border border-neutral-800 bg-neutral-900 px-4 py-3.5 text-center text-base focus:border-neutral-500 focus:outline-none";
const link = "text-sm text-neutral-400 hover:text-neutral-200 cursor-pointer";

const TITLES: Record<View, [string, string]> = {
  signup: ["Qeydiyyat", "Qeydiyyatdan keç"],
  login: ["Hesaba giriş", "Daxil ol"],
  recover: ["Parolun bərpası", "Link göndər"],
  guest: ["Qonaq kimi", "Davam et"],
};

export default function AuthScreen({ guestId, guestName, onSignedIn, onGuest, onCancel }: Props) {
  const [view, setView] = useState<View>("signup");
  const [name, setName] = useState(guestName);
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const go = (next: View) => {
    setView(next);
    setMessage("");
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (view === "guest") {
      if (name.trim()) onGuest(name.trim());
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: view, first_name: name, last_name: lastName,
          email, password, guest_id: guestId,
        }),
      });
      const data = await res.json();
      if (!res.ok) setMessage(data.error);
      else if (data.account) onSignedIn(data.account, data.claimed);
      else if (data.confirmEmail) {
        setView("login");
        setMessage("E-poçtunuza təsdiq linki göndərildi. Təsdiqləyib daxil olun.");
      } else setMessage("Bu e-poçtla hesab varsa, bərpa linki göndərildi.");
    } catch {
      setMessage("Şəbəkə xətası");
    }
    setBusy(false);
  };

  return (
    <main className="quest min-h-dvh text-neutral-100 flex items-center justify-center p-6">
      <form onSubmit={submit} className="w-full max-w-xs space-y-3 text-center">
        {GAME ? (
          <>
            <h1 className="qtitle">VOCAB <span>QUEST</span></h1>
            <Arena mood="idle" />
          </>
        ) : (
          <h1 className="text-center text-2xl font-semibold">Söz testi</h1>
        )}
        <p className="pb-2 text-sm text-neutral-400">{TITLES[view][0]}</p>

        {view === "signup" && (
          <>
            <input className={input} value={name} onChange={(e) => setName(e.target.value)}
              placeholder="Ad" aria-label="Ad" autoComplete="given-name" maxLength={30} required />
            <input className={input} value={lastName} onChange={(e) => setLastName(e.target.value)}
              placeholder="Soyad" aria-label="Soyad" autoComplete="family-name" maxLength={30} required />
          </>
        )}
        {view === "guest" && (
          <input className={input} value={name} onChange={(e) => setName(e.target.value)}
            placeholder="Ad və ya ləqəb" aria-label="Ad və ya ləqəb" autoComplete="nickname" maxLength={40} required />
        )}
        {view !== "guest" && (
          <input className={input} type="email" value={email} onChange={(e) => setEmail(e.target.value)}
            placeholder="E-poçt" aria-label="E-poçt" autoComplete="email" required />
        )}
        {(view === "signup" || view === "login") && (
          <input className={input} type="password" value={password} onChange={(e) => setPassword(e.target.value)}
            placeholder={view === "signup" ? "Parol (ən azı 8 simvol)" : "Parol"} aria-label="Parol"
            autoComplete={view === "signup" ? "new-password" : "current-password"} minLength={8} required />
        )}

        <button type="submit" disabled={busy}
          className="w-full rounded-2xl bg-neutral-100 py-3.5 text-sm font-medium text-neutral-950 hover:bg-white cursor-pointer disabled:opacity-60">
          {busy ? "Gözləyin..." : TITLES[view][1]}
        </button>
        {message && <p role="status" className="text-sm text-amber-300">{message}</p>}

        <div className="flex flex-col items-center gap-2 pt-3">
          {view !== "login" && <button type="button" className={link} onClick={() => go("login")}>Hesabım var, daxil ol</button>}
          {view !== "signup" && <button type="button" className={link} onClick={() => go("signup")}>Qeydiyyatdan keç</button>}
          {view === "login" && <button type="button" className={link} onClick={() => go("recover")}>Parolu unutdum</button>}
          {view !== "guest" && <button type="button" className={link} onClick={() => go("guest")}>Qonaq kimi davam et (reytinqsiz)</button>}
          {onCancel && <button type="button" className={link} onClick={onCancel}>Ləğv et</button>}
        </div>
      </form>
    </main>
  );
}
