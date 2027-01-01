"use client";

// Tənzimləmələr: profil, təhlükəsizlik, görünüş və səs, hesabdan çıxış
import React, { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import BottomNav from "@/components/BottomNav";
import Button from "@/components/Button";
import FeedbackButton from "@/components/feedback/FeedbackButton";
import ThemeToggle from "@/components/ThemeToggle";
import { Card, Page } from "@/app/Report";
import { AUTOSPEAK_KEY, LOGOUT_KEY } from "@/lib/settings";

type Info = { name: string; email: string; created: string | null; isAdmin: boolean; isTeacher: boolean };
type Note = { ok: boolean; text: string } | null;

const INPUT = "w-full rounded-xl border border-neutral-700 bg-neutral-900 px-3 py-2";

function Row({ title, text, children }: { title: string; text?: string; children?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 border-t border-neutral-800 pt-3">
      <div className="min-w-0">
        <div className="font-medium">{title}</div>
        {text && <div className="break-words text-sm text-neutral-400">{text}</div>}
      </div>
      {children && <div className="shrink-0">{children}</div>}
    </div>
  );
}

const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
const autoSpeak = () => localStorage.getItem(AUTOSPEAK_KEY) === "1";

function AutoSpeak() {
  const on = useSyncExternalStore(subscribe, autoSpeak, () => false);
  const toggle = () => {
    localStorage.setItem(AUTOSPEAK_KEY, on ? "0" : "1");
    listeners.forEach((listener) => listener());
  };
  return (
    <Button variant="secondary" size="sm" aria-pressed={on} aria-label="Sözü avtomatik səsləndir" onClick={toggle}>
      {on ? "Açıq" : "Söndürülü"}
    </Button>
  );
}

const post = async (body: object) => {
  const res = await fetch("/api/account", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }).catch(() => null);
  const data = await res?.json().catch(() => null);
  return { ok: res?.ok === true, data, error: String(data?.error ?? "Serverə qoşulmaq alınmadı") };
};

export default function SettingsPage() {
  const router = useRouter();
  const [info, setInfo] = useState<Info | null>(null);
  const [state, setState] = useState<"loading" | "login" | "error" | "ready">("loading");
  const [editing, setEditing] = useState<"name" | "password" | null>(null);
  const [name, setName] = useState("");
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [note, setNote] = useState<Note>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/account")
      .then(async (res) => {
        if (res.status === 401) return setState("login");
        if (!res.ok) return setState("error");
        setInfo(await res.json());
        setState("ready");
      })
      .catch(() => setState("error"));
  }, []);

  const open = (form: "name" | "password") => {
    setNote(null);
    setName(info?.name ?? "");
    setCurrent("");
    setNext("");
    setEditing(editing === form ? null : form);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || !editing) return;
    setBusy(true);
    setNote(null);
    const result = await post(editing === "name" ? { action: "rename", name } : { action: "password", current, password: next });
    setBusy(false);
    if (!result.ok) return setNote({ ok: false, text: result.error });
    if (editing === "name") setInfo((i) => i && { ...i, name: String(result.data.name) });
    setNote({ ok: true, text: editing === "name" ? "Ad dəyişdirildi" : "Parol dəyişdirildi" });
    setEditing(null);
  };

  // Çıxışı ana səhifə edir: əvvəlcə irəliləyiş hesaba yazılır, sonra brauzerdən silinir
  const leave = (all: boolean) => {
    if (all && !window.confirm("Bütün cihazlarda hesabdan çıxılsın?")) return;
    sessionStorage.setItem(LOGOUT_KEY, all ? "all" : "local");
    router.push("/");
  };

  const role = info?.isAdmin ? "Admin" : info?.isTeacher ? "Müəllim" : "Tələbə";
  const initials = info?.name.split(" ").map((part) => part[0]).slice(0, 2).join("").toUpperCase();

  return (
    <Page title="Tənzimləmələr" feedback={false}>
      <div className="mx-auto w-full max-w-xl space-y-4">
        {state === "loading" && <p className="text-neutral-400">Yüklənir...</p>}
        {state === "error" && <p role="alert">Məlumat yüklənmədi, səhifəni yeniləyin.</p>}
        {state === "login" && <p>Bu səhifə üçün <Link href="/" className="underline">hesaba daxil olun</Link>.</p>}
        {state === "ready" && info && (
          <>
            {note && <p role="status" className={note.ok ? "text-emerald-300" : "text-rose-300"}>{note.text}</p>}
            <Card title="Profil">
              <div className="flex items-center gap-3">
                <span aria-hidden="true" className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-neutral-100 font-semibold text-neutral-950">{initials}</span>
                <div className="min-w-0">
                  <div className="break-words font-semibold">{info.name}</div>
                  <div className="text-sm text-neutral-400">{role} · Pulsuz plan</div>
                </div>
              </div>
              <Row title="Ad və soyad" text={info.name}>
                <Button variant="secondary" size="sm" aria-expanded={editing === "name"} onClick={() => open("name")}>Dəyiş</Button>
              </Row>
              {editing === "name" && (
                <form onSubmit={submit} className="anim-open space-y-2">
                  <input aria-label="Ad və soyad" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} required autoComplete="name" className={INPUT} />
                  <Button type="submit" size="sm" disabled={busy || name.trim().length < 2}>Yadda saxla</Button>
                </form>
              )}
              <Row title="E-poçt" text={info.email} />
              {info.created && <Row title="Qeydiyyat tarixi" text={new Date(info.created).toLocaleDateString("ru-RU")} />}
            </Card>
            <Card title="Təhlükəsizlik">
              <Row title="Parol" text="••••••••">
                <Button variant="secondary" size="sm" aria-expanded={editing === "password"} onClick={() => open("password")}>Parolu dəyiş</Button>
              </Row>
              {editing === "password" && (
                <form onSubmit={submit} className="anim-open space-y-2">
                  <input aria-label="Cari parol" placeholder="Cari parol" type="password" value={current} onChange={(e) => setCurrent(e.target.value)} required autoComplete="current-password" className={INPUT} />
                  <input aria-label="Yeni parol" placeholder="Yeni parol (ən azı 8 simvol)" type="password" value={next} onChange={(e) => setNext(e.target.value)} minLength={8} required autoComplete="new-password" className={INPUT} />
                  <Button type="submit" size="sm" disabled={busy || !current || next.length < 8}>Yadda saxla</Button>
                </form>
              )}
              <Row title="Digər cihazlar" text="Bütün cihazlarda hesabdan çıxış">
                <Button variant="secondary" size="sm" onClick={() => leave(true)}>Hamısından çıx</Button>
              </Row>
            </Card>
            <Card title="Görünüş və səs">
              <Row title="Qaranlıq rejim"><ThemeToggle /></Row>
              <Row title="Sözü avtomatik səsləndir" text="Testdə yeni ingiliscə söz açılanda"><AutoSpeak /></Row>
            </Card>
            <Card title="Digər">
              <Row title="Planım" text="Pulsuz plan">
                <Link href="/plans" className="btn btn-secondary btn-sm">Planlar</Link>
              </Row>
              <Row title="Problem və ya təklif"><FeedbackButton /></Row>
            </Card>
            <Button variant="danger" className="w-full" onClick={() => leave(false)}>🚪 Hesabdan çıx</Button>
          </>
        )}
        <BottomNav />
      </div>
    </Page>
  );
}
