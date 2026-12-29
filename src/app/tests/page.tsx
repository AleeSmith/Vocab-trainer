"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Card, Page, dateTime } from "@/app/Report";

type Item = { id: string; title: string; deadline: string | null; words: number; done: boolean; score: number | null; total: number | null; expired: boolean };

export default function MyTestsPage() {
  const [items, setItems] = useState<Item[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/tests")
      .then(async (res) => {
        const body = await res.json();
        if (res.ok) setItems(body);
        else if (body.error === "login") setError("Əvvəlcə ana səhifədə hesabınıza daxil olun.");
        else setError("Testlər hələ aktiv deyil. Bir az sonra yoxlayın.");
      })
      .catch(() => setError("Şəbəkə xətası"));
  }, []);

  return (
    <Page title="Testlərim">
      {error ? (
        <p role="status" className="notice">{error}</p>
      ) : !items ? (
        <p role="status" className="text-sm text-neutral-400">Yüklənir...</p>
      ) : items.length === 0 ? (
        <Card title="Test yoxdur"><p className="text-sm text-neutral-500">Müəlliminiz sizə test təyin edəndə burada görünəcək.</p></Card>
      ) : (
        <ul className="space-y-3">
          {items.map((t) => (
            <li key={t.id} className="card flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="font-semibold">{t.title}</div>
                <div className="text-xs text-neutral-500">
                  {t.words} söz{t.deadline ? ` · son tarix: ${dateTime(t.deadline)}` : ""}
                </div>
              </div>
              {t.done ? (
                <span className="font-semibold tabular-nums">{t.score}/{t.total}</span>
              ) : t.expired ? (
                <span className="text-sm text-neutral-500">Vaxtı bitib</span>
              ) : (
                <Link href={`/tests/${t.id}`} className="btn btn-sm">Başla</Link>
              )}
            </li>
          ))}
        </ul>
      )}
    </Page>
  );
}
