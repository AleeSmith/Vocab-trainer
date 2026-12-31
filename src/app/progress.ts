// İrəliləyişin hesabla sinxronlaşdırılması. Brauzerdəki nüsxə localStorage-də qalır
import { useEffect, useRef, useState } from "react";
import { LEITNER_KEY, parseDeck, type Deck } from "@/lib/spaced";
import { DAYS_KEY, mergeDays, type Days } from "@/lib/days";

export type Progress = {
  learned: number[];
  by: { enaz: number[]; azen: number[] };
  mistakes: Record<number, number>;
  positions: Record<string, number>;
  streak: { day: string; count: number };
  review: Deck; // «Təkrar» bölməsinin kartları
  days: Days; // gün üzrə cavab sayı
};

export const EMPTY_PROGRESS: Progress = {
  learned: [],
  by: { enaz: [], azen: [] },
  mistakes: {},
  positions: {},
  streak: { day: "", count: 0 },
  review: {},
  days: {},
};

export const USER_KEY = "vocab_progress_user"; // bu brauzerdəki nüsxə kimindir
const SAVED_KEY = "vocab_progress_saved"; // bazaya sonuncu yazılan nüsxə

type Server = {
  userId: string;
  data: Partial<Progress> | null;
  history: { learned: number[]; enaz: number[]; azen: number[] };
};

// page.tsx ilə eyni açarlar
const KEYS = {
  learned: "vocab_learned_ids",
  by: "vocab_learned_by_direction",
  mistakes: "vocab_mistake_streaks",
  positions: "vocab_positions",
  streak: "vocab_streak",
  days: DAYS_KEY,
};

export function readProgress(): Progress {
  const get = <T,>(key: string, fallback: T): T => {
    try {
      return (JSON.parse(localStorage.getItem(key) || "null") as T) ?? fallback;
    } catch {
      return fallback;
    }
  };
  return {
    learned: get(KEYS.learned, EMPTY_PROGRESS.learned),
    by: { ...EMPTY_PROGRESS.by, ...get(KEYS.by, EMPTY_PROGRESS.by) },
    mistakes: get(KEYS.mistakes, EMPTY_PROGRESS.mistakes),
    positions: get(KEYS.positions, EMPTY_PROGRESS.positions),
    streak: get(KEYS.streak, EMPTY_PROGRESS.streak),
    days: get(KEYS.days, EMPTY_PROGRESS.days),
    review: parseDeck(localStorage.getItem(LEITNER_KEY)),
  };
}

export function writeProgress(p: Progress) {
  for (const [name, key] of Object.entries(KEYS)) localStorage.setItem(key, JSON.stringify(p[name as keyof typeof KEYS]));
  localStorage.setItem(LEITNER_KEY, JSON.stringify(p.review));
}

const union = (...lists: (number[] | undefined)[]) => [...new Set(lists.flatMap((l) => l ?? []))].sort((a, b) => a - b);
const encode = (p: Progress) =>
  JSON.stringify({
    learned: union(p.learned),
    by: { enaz: union(p.by.enaz), azen: union(p.by.azen) },
    mistakes: p.mistakes,
    positions: p.positions,
    streak: p.streak,
    // Boş olanda yazılmır ki, əvvəlki nüsxələrlə müqayisə pozulmasın
    review: Object.keys(p.review).length ? p.review : undefined,
    days: Object.keys(p.days).length ? p.days : undefined, // həmişə sonda
  });

// Gün sayları ayrıca birləşdirilir, «yazılmamış dəyişiklik» sayılmır
const withoutDays = (saved: string) => JSON.stringify({ ...JSON.parse(saved), days: undefined });

// owner: brauzerdəki nüsxənin sahibi (null = qonaq və ya köhnə versiya)
export function resolve(local: Progress, owner: string | null, saved: string | null, server: Server): Progress {
  const remote = { ...EMPTY_PROGRESS, ...server.data };
  // Başqa hesabın məlumatı götürülmür
  const mine = owner === null || owner === server.userId ? local : EMPTY_PROGRESS;
  // Yazılmamış dəyişiklik varsa brauzer üstündür, sahibsiz nüsxə bazaya əlavə olunur, qalan halda baza
  // «review»-suz yazılmış köhnə nüsxə onsuz müqayisə olunur
  const compared = saved?.includes('"review":') ? local : { ...local, review: {} };
  const unsaved = owner === server.userId && saved !== null && encode({ ...compared, days: {} }) !== withoutDays(saved);
  const keep = unsaved || owner === null ? mine : EMPTY_PROGRESS;
  // Üst-üstə düşən açarlarda: yazılmamış dəyişiklik varsa brauzer, yoxdursa baza
  const pick = <T extends object>(browser: T, base: T): T => (unsaved ? { ...base, ...browser } : { ...browser, ...base });
  return {
    learned: union(remote.learned, server.history.learned, keep.learned),
    by: {
      enaz: union(remote.by.enaz, server.history.enaz, keep.by.enaz),
      azen: union(remote.by.azen, server.history.azen, keep.by.azen),
    },
    mistakes: unsaved ? keep.mistakes : pick(keep.mistakes, remote.mistakes),
    positions: pick(keep.positions, remote.positions),
    streak: keep.streak.day > remote.streak.day ? keep.streak : remote.streak,
    // Kartlar silinmir, ona görə bu hesabın brauzerdəki kartları həmişə saxlanılır
    review: pick(mine.review, parseDeck(JSON.stringify(remote.review))),
    days: mergeDays(remote.days, mine.days),
  };
}

type Options = {
  signedIn: boolean;
  paused: boolean; // test gedərkən bazadan yenidən oxunmur
  progress: Progress;
  apply: (next: Progress) => void;
};

export function useProgressSync({ signedIn, paused, progress, apply }: Options) {
  const latest = useRef({ progress, apply, paused });
  const userId = useRef<string | null>(null);
  const [ready, setReady] = useState(false); // bazadan ilk oxuma cəhdi bitib
  useEffect(() => {
    latest.current = { progress, apply, paused };
  });

  const push = async () => {
    const id = userId.current;
    const value = encode(latest.current.progress);
    if (!id || value === localStorage.getItem(SAVED_KEY)) return true;
    const res = await fetch("/api/progress", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: id, data: JSON.parse(value) }),
      keepalive: value.length < 60_000,
    }).catch(() => null);
    if (res?.ok) localStorage.setItem(SAVED_KEY, value);
    return res?.ok === true;
  };

  useEffect(() => {
    if (!signedIn) return;
    let cancelled = false;
    const pull = async () => {
      const res = await fetch("/api/progress").catch(() => null);
      if (!res?.ok || cancelled) return;
      const server: Server = await res.json();
      if (!server?.userId || !server.history) return; // gözlənilməz cavab: brauzerdəki nüsxə qalır
      const next = resolve(latest.current.progress, localStorage.getItem(USER_KEY), localStorage.getItem(SAVED_KEY), server);
      userId.current = server.userId;
      localStorage.setItem(USER_KEY, server.userId);
      // Bazadakı ilə eyni deyilsə, aşağıdakı effekt yenidən yazacaq
      localStorage.setItem(SAVED_KEY, encode({ ...EMPTY_PROGRESS, ...server.data }));
      latest.current.progress = next;
      latest.current.apply(next);
      await push();
    };
    pull()
      .catch(() => {})
      .finally(() => setReady(true));
    // Başqa cihazdan qayıdanda təzələnir
    const onVisible = () => {
      if (document.visibilityState !== "visible") push();
      else if (!latest.current.paused) pull();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      userId.current = null;
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [signedIn]);

  const value = encode(progress);
  useEffect(() => {
    const timer = setTimeout(push, 1000);
    return () => clearTimeout(timer);
  }, [value]);

  // Çıxışdan əvvəl: yazılıbsa brauzerdəki nüsxə silinir ki, başqası görməsin
  const leave = async () => {
    if (!userId.current || !(await push())) return false;
    userId.current = null;
    localStorage.removeItem(USER_KEY);
    localStorage.removeItem(SAVED_KEY);
    return true;
  };
  return { leave, ready };
}
