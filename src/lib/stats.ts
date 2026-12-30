// Statistika qrafikləri üçün təmiz funksiyalar
export type DayStat = { day: string; answers: number; correct: number; learned: number };

// Dəqiqlik (%) yalnız cavab verilən günlər üçün; boş günlər null olur (qrafikdə xətt kəsilir)
export function accuracySeries(days: DayStat[]): (number | null)[] {
  return days.map((d) => (d.answers > 0 ? Math.round((d.correct / d.answers) * 100) : null));
}

export function summary(days: DayStat[]) {
  const answers = days.reduce((s, d) => s + d.answers, 0);
  const correct = days.reduce((s, d) => s + d.correct, 0);
  return {
    answers,
    correct,
    accuracy: answers ? Math.round((correct / answers) * 100) : null,
    activeDays: days.filter((d) => d.answers > 0).length,
    learnedNow: days.at(-1)?.learned ?? 0,
    learnedGain: days.length ? days.at(-1)!.learned - days[0].learned : 0,
  };
}

// «2026-12-30» → «30.12»
export const shortDay = (iso: string) => `${iso.slice(8, 10)}.${iso.slice(5, 7)}`;
