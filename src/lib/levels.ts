// Səviyyə dəstələri («A1 1-50»...). Əsas sözlər words.json-da, sonradan əlavə edilənlər bazadadır:
// ikisi birləşəndə hər səviyyə yenidən 50-lik dəstələrə bölünür. Başqa adlı dəstələrə toxunulmur
const LEVEL_DECK = /^(A1|A2|B1|B2|C1|C2|Extra) \d+-\d+$/;

export function relevel<T extends { deck: string }>(words: T[]): T[] {
  const seen = new Map<string, number>();
  return words.map((word) => {
    const level = word.deck.match(LEVEL_DECK)?.[1];
    if (!level) return word;
    const index = seen.get(level) ?? 0;
    seen.set(level, index + 1);
    const start = index - (index % 50) + 1;
    const deck = `${level} ${start}-${start + 49}`;
    return deck === word.deck ? word : { ...word, deck };
  });
}
