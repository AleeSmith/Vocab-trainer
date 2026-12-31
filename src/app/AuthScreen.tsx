"use client";

import WordWall from "@/app/WordWall";
import { deviceType } from "@/lib/feedback";
import { INFO_MAX, ROLES, type SignupRole } from "@/lib/signup";
import Link from "next/link";
import React, { useState } from "react";

export type Account = { name: string; isAdmin: boolean; isTeacher: boolean };

type View = "signup" | "login" | "recover";

type Props = {
  guestId: string;
  onSignedIn: (account: Account, claimed: number) => void;
};

const TITLES: Record<View, [string, string]> = {
  signup: ["Qeydiyyat", "Qeydiyyatdan keç"],
  login: ["Hesaba giriş", "Daxil ol"],
  recover: ["Parolun bərpası", "Link göndər"],
};

export default function AuthScreen({ guestId, onSignedIn }: Props) {
  const [view, setView] = useState<View>("signup");
  const [name, setName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<SignupRole>("student");
  const [roleInfo, setRoleInfo] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const go = (next: View) => {
    setView(next);
    setMessage("");
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: view, first_name: name, last_name: lastName,
          email, password, guest_id: guestId, role, role_info: roleInfo,
          width: window.innerWidth,
          device: deviceType(window.innerWidth, window.innerHeight, window.matchMedia("(pointer: coarse)").matches),
        }),
      });
      const data = await res.json();
      if (!res.ok) setMessage(data.error);
      else if (data.account) {
        if (data.requested === true) window.alert("Müraciətiniz adminə göndərildi. Təsdiqlənənə qədər tələbə kimi istifadə edə bilərsiniz.");
        if (data.requested === false) window.alert("Hesab yarandı, amma müraciət göndərilmədi. Planlar səhifəsindən yenidən göndərin.");
        onSignedIn(data.account, data.claimed);
      } else if (data.confirmEmail) {
        setView("login");
        const note = data.requested === true ? " Müraciətiniz adminə göndərildi."
          : data.requested === false ? " Müraciət göndərilmədi, daxil olandan sonra Planlar səhifəsindən göndərin." : "";
        setMessage(`E-poçtunuza təsdiq linki göndərildi. Təsdiqləyib daxil olun.${note}`);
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
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)}
          placeholder="E-poçt" aria-label="E-poçt" autoComplete="email" required />
        {(view === "signup" || view === "login") && (
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)}
            placeholder={view === "signup" ? "Parol (ən azı 8 simvol)" : "Parol"} aria-label="Parol"
            autoComplete={view === "signup" ? "new-password" : "current-password"} minLength={8} required />
        )}

        {view === "signup" && (
          <>
            <fieldset className="auth-roles">
              <legend>Kim kimi qeydiyyatdan keçirsiniz?</legend>
              {ROLES.map(([value, label]) => (
                <label key={value}>
                  <input type="radio" name="role" value={value} checked={role === value} onChange={() => setRole(value)} />
                  <span>{label}</span>
                </label>
              ))}
            </fieldset>
            {role !== "student" && (
              <>
                <input value={roleInfo} onChange={(e) => setRoleInfo(e.target.value)} maxLength={INFO_MAX}
                  required={role === "center"}
                  placeholder={role === "center" ? "Mərkəz, tələbə sayı, telefon" : "Dərs yeri (istəyə bağlı)"}
                  aria-label={role === "center" ? "Kurs mərkəzi haqqında" : "Dərs haqqında"} />
                <p className="auth-note">
                  Ad, e-poçt və bu məlumat adminə göndəriləcək. {role === "teacher"
                    ? "Təsdiqlənənə qədər hesabınız tələbə hesabı olacaq."
                    : "Şərtləri razılaşdırmaq üçün sizinlə əlaqə saxlayacağıq."}
                </p>
              </>
            )}
          </>
        )}

        <button type="submit" disabled={busy} className="auth-submit">
          {busy ? "Gözləyin..." : TITLES[view][1]}
        </button>
        {message && <p role="status" className="auth-message">{message}</p>}

        <div className="auth-links">
          {view !== "login" && <button type="button" onClick={() => go("login")}>Hesabım var, daxil ol</button>}
          {view !== "signup" && <button type="button" onClick={() => go("signup")}>Qeydiyyatdan keç</button>}
          {view === "login" && <button type="button" onClick={() => go("recover")}>Parolu unutdum</button>}
          <Link href="/plans">Planlar və qiymətlər</Link>
        </div>
      </form>
    </main>
  );
}
