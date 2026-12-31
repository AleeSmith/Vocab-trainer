// Gündəlik cavab sayı: test, Təkrar, Öyrən və Dinlə birlikdə. İrəliləyişlə hesaba yazılır
import { countDay, type Streak } from "@/app/quiz/logic";
import { dayString } from "@/lib/spaced";

export const DAYS_KEY = "vocab_days";
const STREAK_KEY = "vocab_streak"; // page.tsx ilə eyni açar
const KEEP = 200; // təqvim 180 gün göstərir

export type Days = Record<string, number>;

const trim = (days: Days): Days => Object.fromEntries(Object.entries(days).sort(([a], [b]) => a.localeCompare(b)).slice(-KEEP));

export const bumpDays = (days: Days, day: string): Days => trim({ ...days, [day]: (days[day] ?? 0) + 1 });

// İki cihazın nüsxəsi: hər gün üçün böyük say (toplansa, sinxronlaşmada ikiqat sayılardı)
export function mergeDays(a: Days = {}, b: Days = {}): Days {
  const out = { ...a };
  for (const [day, n] of Object.entries(b)) out[day] = Math.max(out[day] ?? 0, n);
  return trim(out);
}

export function readDays(): Days {
  try {
    return (JSON.parse(localStorage.getItem(DAYS_KEY) || "null") as Days) ?? {};
  } catch {
    return {};
  }
}

// Ana səhifədən kənar məşqlərdə (Öyrən, Dinlə) bir cavabı sayır
export function recordAnswer() {
  try {
    localStorage.setItem(DAYS_KEY, JSON.stringify(bumpDays(readDays(), dayString())));
    const streak = JSON.parse(localStorage.getItem(STREAK_KEY) || "null") as Streak | null;
    localStorage.setItem(STREAK_KEY, JSON.stringify(countDay(streak ?? { day: "", count: 0 })));
  } catch {
    // Yaddaş doludursa, say itə bilər, məşq davam edir
  }
}
