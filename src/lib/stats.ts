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

// SVG üçün nöqtələr: dəyərləri 0..w və 0..h aralığına salır, null nöqtələrdə xətt kəsilir
export function linePaths(values: (number | null)[], w: number, h: number, max: number): string[] {
  const paths: string[] = [];
  let cur: string[] = [];
  const step = values.length > 1 ? w / (values.length - 1) : 0;
  values.forEach((v, i) => {
    if (v === null) {
      if (cur.length) paths.push(cur.join(" "));
      cur = [];
      return;
    }
    const y = h - (Math.min(v, max) / (max || 1)) * h;
    cur.push(`${cur.length ? "L" : "M"}${(i * step).toFixed(1)} ${y.toFixed(1)}`);
  });
  if (cur.length) paths.push(cur.join(" "));
  return paths;
}
