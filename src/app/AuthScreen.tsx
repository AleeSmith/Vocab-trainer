"use client";

import WordWall from "@/app/WordWall";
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
    <main className="auth">
      <WordWall />
      <div className="auth-intro">
        <div className="auth-brand">Extere<i>um</i></div>
        <h1>Hər söz yeni<br />bir qapı açır.</h1>
        <p>İngilis sözlərini hər gün bir az öyrənin, nəticənizi izləyin.</p>
      </div>
      <form onSubmit={submit} className="auth-form">
        <h2>{TITLES[view][0]}</h2>

        {view === "signup" && (
          <div className="auth-row">
            <input value={name} onChange={(e) => setName(e.target.value)}
              placeholder="Ad" aria-label="Ad" autoComplete="given-name" maxLength={30} required />
            <input value={lastName} onChange={(e) => setLastName(e.target.value)}
              placeholder="Soyad" aria-label="Soyad" autoComplete="family-name" maxLength={30} required />
          </div>
        )}
        {view === "guest" && (
          <input value={name} onChange={(e) => setName(e.target.value)}
            placeholder="Ad və ya ləqəb" aria-label="Ad və ya ləqəb" autoComplete="nickname" maxLength={40} required />
        )}
        {view !== "guest" && (
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)}
            placeholder="E-poçt" aria-label="E-poçt" autoComplete="email" required />
        )}
        {(view === "signup" || view === "login") && (
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)}
            placeholder={view === "signup" ? "Parol (ən azı 8 simvol)" : "Parol"} aria-label="Parol"
            autoComplete={view === "signup" ? "new-password" : "current-password"} minLength={8} required />
        )}

        <button type="submit" disabled={busy} className="auth-submit">
          {busy ? "Gözləyin..." : TITLES[view][1]}
        </button>
        {message && <p role="status" className="auth-message">{message}</p>}

        <div className="auth-links">
          {view !== "login" && <button type="button" onClick={() => go("login")}>Hesabım var, daxil ol</button>}
          {view !== "signup" && <button type="button" onClick={() => go("signup")}>Qeydiyyatdan keç</button>}
          {view === "login" && <button type="button" onClick={() => go("recover")}>Parolu unutdum</button>}
          {view !== "guest" && <button type="button" onClick={() => go("guest")}>Qonaq kimi davam et (reytinqsiz)</button>}
          {onCancel && <button type="button" onClick={onCancel}>Ləğv et</button>}
        </div>
      </form>
    </main>
  );
}
