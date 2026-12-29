// «Cüt tap» oyunu: ingiliscə sözləri Azərbaycan qarşılığı ilə əlaşdırmaq
export type Pair = { id: number; en: string; az: string };
export type Tile = { id: number; text: string };

const shuffled = <T,>(items: T[], rand: () => number) => {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

// Eyni tərcümənin təkrarı qarışıqlıq yaratmasın deyə təkrar olunan az/en atılır
export function makeRound(words: Pair[], size = 6, rand: () => number = Math.random) {
  const seenEn = new Set<string>();
  const seenAz = new Set<string>();
  const pairs: Pair[] = [];
  for (const w of shuffled(words, rand)) {
    const en = w.en.trim().toLowerCase();
    const az = w.az.trim().toLowerCase();
    if (seenEn.has(en) || seenAz.has(az)) continue;
    seenEn.add(en);
    seenAz.add(az);
    pairs.push(w);
    if (pairs.length === size) break;
  }
  return {
    pairs,
    left: shuffled(pairs.map((p): Tile => ({ id: p.id, text: p.en })), rand),
    right: shuffled(pairs.map((p): Tile => ({ id: p.id, text: p.az })), rand),
  };
}

export const isMatch = (left: Tile, right: Tile) => left.id === right.id;
