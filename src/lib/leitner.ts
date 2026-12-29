// Aralıqlı təkrar (Leitner qutuları): düzgün cavab sözü növbəti qutuya keçirir, səhv cavab 1-ci qutuya qaytarır
export type Card = { box: number; due: string }; // due: YYYY-MM-DD (cihazın yerli günü)
export type Deck = Record<number, Card>; // söz ID -> kart

export const MAX_BOX = 5;
export const INTERVAL_DAYS: Record<number, number> = { 1: 1, 2: 2, 3: 4, 4: 8, 5: 16 };
export const LEITNER_KEY = "vocab_leitner";

export const dayString = (offset = 0, now = Date.now()) => new Date(now + offset * 86_400_000).toLocaleDateString("en-CA");

export function addDays(day: string, days: number) {
  const d = new Date(`${day}T12:00:00`);
  d.setDate(d.getDate() + days);
  return d.toLocaleDateString("en-CA");
}

// Öyrənilmiş, amma hələ qutuda olmayan sözləri bu günə 1-ci qutuya əlavə edir
export function seed(deck: Deck, learned: number[], today: string): Deck {
  const next = { ...deck };
  for (const id of learned) if (!next[id]) next[id] = { box: 1, due: today };
  return next;
}

export function review(card: Card, correct: boolean, today: string): Card {
  if (!correct) return { box: 1, due: today };
  const box = Math.min(MAX_BOX, card.box + 1);
  return { box, due: addDays(today, INTERVAL_DAYS[box]) };
}

// Vaxtı çatmış sözlər: əvvəl aşağı qutular, sonra daha köhnə tarix
export function dueIds(deck: Deck, today: string): number[] {
  return Object.entries(deck)
    .filter(([, c]) => c.due <= today)
    .sort(([a, x], [b, y]) => x.box - y.box || x.due.localeCompare(y.due) || Number(a) - Number(b))
    .map(([id]) => Number(id));
}

export function boxCounts(deck: Deck): number[] {
  const counts = new Array(MAX_BOX).fill(0);
  for (const c of Object.values(deck)) counts[c.box - 1]++;
  return counts;
}

// localStorage-dən gələn məlumatı təmizləyir
export function parseDeck(raw: string | null): Deck {
  try {
    const data = JSON.parse(raw || "{}");
    const deck: Deck = {};
    for (const [id, c] of Object.entries(data ?? {})) {
      const card = c as Card;
      if (Number.isInteger(Number(id)) && card && card.box >= 1 && card.box <= MAX_BOX && /^\d{4}-\d{2}-\d{2}$/.test(card.due)) {
        deck[Number(id)] = { box: Math.floor(card.box), due: card.due };
      }
    }
    return deck;
  } catch {
    return {};
  }
}
