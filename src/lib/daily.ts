// Gündəlik hədəf: hər 50 cavab bir dövrədir, sonda nəticə göstərilir
export const DAILY_GOAL = 50;
export const DAILY_KEY = "vocab_daily";

// total: bu gün bütün məşqlərdəki cavab; seen: bu dövrədə testdə verilən cavab
export type Daily = { day: string; total: number; right: number; wrong: number[]; seen?: number };

export const emptyDay = (day: string): Daily => ({ day, total: 0, right: 0, wrong: [] });

// Yaddaşdakı yazı başqa günə aiddirsə və ya xarabdırsa, sayğac sıfırdan başlayır
export function readDaily(raw: string | null, day: string): Daily {
  try {
    const d = JSON.parse(raw ?? "null") as Daily | null;
    if (d && d.day === day && Number.isInteger(d.total) && Array.isArray(d.wrong)) return d;
  } catch {
    // xarab yazı
  }
  return emptyDay(day);
}

export function addAnswer(daily: Daily, day: string, wordId: number, correct: boolean): Daily {
  const base = daily.day === day ? daily : emptyDay(day);
  // Yeni dövrə başlayanda doğru və səhv sayı sıfırlanır
  const fresh = base.total % DAILY_GOAL === 0;
  const right = fresh ? 0 : base.right;
  const wrong = fresh ? [] : base.wrong;
  return {
    day,
    total: base.total + 1,
    seen: (fresh ? 0 : base.seen ?? base.total % DAILY_GOAL) + 1,
    right: right + (correct ? 1 : 0),
    wrong: correct || wrong.includes(wordId) ? wrong : [...wrong, wordId],
  };
}

export const roundDone = (daily: Daily) => daily.total > 0 && daily.total % DAILY_GOAL === 0;
export const roundCount = (daily: Daily) => daily.total % DAILY_GOAL;
