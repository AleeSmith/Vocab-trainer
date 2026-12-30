"use client";

// Canlı oyun: tələbə PIN ilə qoşulur
import React, { useEffect, useState } from "react";
import Link from "next/link";
import Button from "@/components/Button";
import { Page } from "@/app/Report";
import Game, { post } from "./Game";

export default function LivePage() {
  const [pin, setPin] = useState("");
  const [game, setGame] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [canHost, setCanHost] = useState(false);

  // Oyun yaratmaq düyməsi yalnız müəllim və adminə göstərilir (server də yoxlayır)
  useEffect(() => {
    fetch("/api/auth")
      .then((res) => res.json())
      .then((data) => setCanHost(Boolean(data.account?.isTeacher || data.account?.isAdmin)))
      .catch(() => {});
  }, []);

  const join = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage("");
    const res = await post({ action: "join", pin });
    if (res?.ok) setGame((await res.json()).result.id);
    else setMessage(res?.status === 401 ? "Əvvəlcə ana səhifədə hesabınıza daxil olun." : "Bu kodla açıq oyun tapılmadı.");
  };

  return (
    <Page title="Canlı oyun" feedback={!game}>
      {!game && canHost && <Link href="/live/host" className="btn btn-lg w-full">🎮 Oyun yarat</Link>}
      {game ? (
        <Game id={game} onExit={() => setGame(null)} />
      ) : (
        <form onSubmit={join} className="space-y-3">
          <input className="input text-center text-2xl tracking-widest" inputMode="numeric" maxLength={6} value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} placeholder="Oyun kodu" aria-label="Oyun kodu" />
          <Button type="submit" disabled={pin.length !== 6}>Qoşul</Button>
          {message && <p role="status" className="notice">{message}</p>}
        </form>
      )}
    </Page>
  );
}
