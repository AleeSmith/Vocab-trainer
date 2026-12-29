// Test sualları üçün sadə məntiq (brauzer və testlər üçün)
export type TestWord = { id: number; en: string; az: string };

const norm = (s: string) => s.trim().toLowerCase();

// Mənbə sözlərdən tərcümə (en→az) variantları: doğru cavab + 3-ə qədər başqa söz
export function testOptions(words: TestWord[], word: TestWord, rand: () => number = Math.random, filler: string[] = []): string[] {
  const others = Array.from(new Set(words.filter((w) => w.id !== word.id && norm(w.az) !== norm(word.az)).map((w) => w.az)));
  const picked = others.sort(() => rand() - 0.5).slice(0, 3);
  // Testdə 4-dən az fərqli söz varsa, variantlar ümumi sözlərdən tamamlanır
  const spare = filler.filter((az) => norm(az) !== norm(word.az) && !picked.includes(az));
  while (picked.length < 3 && spare.length) picked.push(spare.splice(Math.floor(rand() * spare.length), 1)[0]);
  return [word.az, ...picked].sort(() => rand() - 0.5);
}

// Serverdəki hesablamanın eynisi (nəticəni göstərmək və yoxlamaq üçün)
export function scoreTest(words: TestWord[], answers: Record<number, string>) {
  const correct = words.filter((w) => norm(answers[w.id] ?? "") === norm(w.az)).length;
  return { score: correct, total: words.length };
}

export const toPercent = (score: number, total: number) => (total ? Math.round((score / total) * 100) : 0);
