"use client";

// Müəllim: dəstə seçib canlı oyun açır
import React, { useState } from "react";
import Button from "@/components/Button";
import { Page } from "@/app/Report";
import { DeckSelect, shuffled, useDecks } from "@/lib/decks";
import Game, { post } from "../Game";

export default function HostPage() {
  const { ready, names, deck, setDeck, words } = useDecks();
  const [kind, setKind] = useState("en2az");
  const [count, setCount] = useState(10);
  const [seconds, setSeconds] = useState(20);
  const [game, setGame] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const create = async () => {
    setMessage("");
    setBusy(true);
    const chosen = shuffled(words).slice(0, count).map((w) => ({ en: w.en, az: w.az }));
    const res = await post({ action: "create", words: chosen, kind, seconds });
    setBusy(false);
    if (res?.ok) setGame((await res.json()).result.id);
    else setMessage(res?.status === 401 || res?.status === 403 ? "Oyunu yalnız müəllim hesabı yarada bilər." : "Oyun yaradılmadı. Dəstədə ən azı 4 söz olmalıdır.");
  };

  return (
    <Page title="Canlı oyun yarat" feedback={!game}>
      {game ? (
        <Game id={game} onExit={() => setGame(null)} />
      ) : (
        <div className="space-y-3">
          <DeckSelect names={names} deck={deck} onChange={setDeck} />
          <select className="input" value={kind} onChange={(e) => setKind(e.target.value)} aria-label="İstiqamət">
            <option value="en2az">EN → AZ</option>
            <option value="az2en">AZ → EN</option>
          </select>
          <select className="input" value={count} onChange={(e) => setCount(Number(e.target.value))} aria-label="Sual sayı">
            {[5, 10, 20, 30].map((n) => <option key={n} value={n}>{n} sual</option>)}
          </select>
          <select className="input" value={seconds} onChange={(e) => setSeconds(Number(e.target.value))} aria-label="Sual başına vaxt">
            {[10, 20, 30, 60].map((n) => <option key={n} value={n}>{n} saniyə</option>)}
          </select>
          <Button onClick={create} disabled={!ready} loading={busy}>Oyun kodu al</Button>
          {message && <p role="status" className="notice">{message}</p>}
        </div>
      )}
    </Page>
  );
}
