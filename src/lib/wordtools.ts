// Söz axtarışı, günün sözü və seriya təqvimi üçün təmiz funksiyalar
type Pair = { en: string; az: string };

// «ə, ı, ö...» hərflərini yaza bilməyən klaviaturadan da tapılsın
const PLAIN: Record<string, string> = { ə: "e", ı: "i", ö: "o", ü: "u", ş: "s", ç: "c", ğ: "g" };
const fold = (s: string) => s.toLocaleLowerCase("az").replace(/[əıöüşçğ]/g, (c) => PLAIN[c]).trim();
const foldEn = (s: string) => s.toLowerCase().trim();

export function searchWords<T extends Pair>(words: T[], query: string, limit = 30): T[] {
  const en = foldEn(query);
  const az = fold(query);
  if (!az) return [];
  // 0: tam uyğun, 1: əvvəldən, 2: içində
  const rank = (text: string, q: string) => (text === q ? 0 : text.startsWith(q) ? 1 : text.includes(q) ? 2 : 3);
  return words
    .map((w) => ({
      w,
      // Eyni dərəcədə ingiliscə uyğunluq Azərbaycancadan qabaq gəlir
      r: Math.min(rank(foldEn(w.en), en), ...w.az.split(/[,;]/).map((part) => rank(fold(part), az) + 0.5)),
    }))
    .filter((x) => x.r < 3)
    .sort((a, b) => a.r - b.r || a.w.en.localeCompare(b.w.en, "en"))
    .slice(0, limit)
    .map((x) => x.w);
}

// Eyni gündə hamıya eyni söz düşür
export function wordOfDay<T>(words: T[], day: string): T {
  let hash = 0;
  for (const c of day) hash = (hash * 31 + c.charCodeAt(0)) >>> 0;
  return words[hash % words.length];
}

export type DayCount = { day: string; answers: number };

// days: köhnədən yeniyə, sonuncusu bu gündür
export function streaks(days: DayCount[]) {
  let best = 0;
  let run = 0;
  for (const d of days) {
    run = d.answers > 0 ? run + 1 : 0;
    best = Math.max(best, run);
  }
  // Bu gün hələ cavab yoxdursa, dünənə qədərki seriya qalır
  const past = days.length && days[days.length - 1].answers === 0 ? days.slice(0, -1) : days;
  let current = 0;
  while (current < past.length && past[past.length - 1 - current].answers > 0) current++;
  return { current, best, active: days.filter((d) => d.answers > 0).length };
}

// «2026-12» ayının xanaları: əvvəldəki boşluqlar (həftə bazar ertəsindən başlayır) və günlər
export function monthCells(month: string): (string | null)[] {
  const [y, m] = month.split("-").map(Number);
  const lead = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
  const length = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return [
    ...Array<null>(lead).fill(null),
    ...Array.from({ length }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`),
  ];
}

export function shiftMonth(month: string, by: number) {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + by, 1)).toISOString().slice(0, 7);
}
