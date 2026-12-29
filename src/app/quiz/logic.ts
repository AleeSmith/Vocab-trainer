// Quiz ekranının təmiz məntiqi (React-dan asılı deyil, testlənir)
import type { Kind } from "@/app/questions";

export type Learned = { enaz: number[]; azen: number[] };
export type MistakeStreaks = Record<number, number>; // word.id -> ardıcıl doğru cavab sayı
export type Streak = { day: string; count: number };

export const CLEAR_STREAK_TARGET = 2; // Səhv siyahısından çıxmaq üçün ardıcıl doğru sayı

// «writeaz» və «en2az» ingiliscədən azərbaycancaya, qalanları əksinədir
export const directionOf = (kind: Kind): keyof Learned => (kind === "en2az" || kind === "writeaz" ? "enaz" : "azen");

// Cihazın yerli tarixi (YYYY-MM-DD)
export const dayOf = (daysAgo = 0, now = Date.now()) => new Date(now - daysAgo * 86_400_000).toLocaleDateString("en-CA");

// Bu gün ilk cavabdırsa, ardıcıl gün sayı yenilənir; dünən də məşq olubsa artır, yoxsa 1-dən başlayır
export function countDay(streak: Streak, now = Date.now()): Streak {
  const today = dayOf(0, now);
  if (streak.day === today) return streak;
  return { day: today, count: streak.day === dayOf(1, now) ? streak.count + 1 : 1 };
}

// Ekranda göstərilən seriya: dünən və ya bu gün məşq olmayıbsa, 0
export const visibleStreak = (streak: Streak, now = Date.now()) =>
  streak.day === dayOf(0, now) || streak.day === dayOf(1, now) ? streak.count : 0;

// localStorage-dən oxunanı təmizləyir
export function cleanMistakes(parsed: unknown): MistakeStreaks {
  const cleaned: MistakeStreaks = {};
  if (parsed && typeof parsed === "object") {
    for (const [key, val] of Object.entries(parsed)) {
      const id = Number(key);
      const n = Number(val);
      if (!Number.isNaN(id) && !Number.isNaN(n)) cleaned[id] = n;
    }
  }
  return cleaned;
}

// Cavabdan sonra «Səhv etdiklərim» siyahısı: səhv əlavə edir, ardıcıl doğru cavab çıxarır
export function updateMistakes(streaks: MistakeStreaks, wordId: number, correct: boolean) {
  const next = { ...streaks };
  let note = "";
  if (!correct) {
    next[wordId] = 0;
    note = "«Səhv etdiklərim» siyahısına əlavə edildi";
  } else if (wordId in next) {
    const n = (next[wordId] || 0) + 1;
    if (n >= CLEAR_STREAK_TARGET) {
      delete next[wordId];
      note = "Səhv etdiklərim siyahısından çıxarıldı!";
    } else {
      next[wordId] = n;
      note = `Siyahıdan çıxmaq üçün ardıcıl ${CLEAR_STREAK_TARGET - n} dəfə də doğru cavab verin`;
    }
  }
  return { streaks: next, note };
}
