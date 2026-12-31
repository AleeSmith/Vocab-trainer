// Aralıqlı təkrar (FSRS): hər sözün növbəti tarixi onun nə qədər yaxşı yadda qaldığına görə hesablanır
import { createEmptyCard, fsrs, Rating, State, type Card as FsrsCard, type Grade } from "ts-fsrs";

export { Rating, type Grade };

// Yığcam saxlanılır: hesabdakı irəliləyiş 300 000 simvoldan böyük ola bilməz.
// due və l: YYYY-MM-DD (cihazın yerli günü); s: yadda qalma müddəti (gün); d: çətinlik; l: sonuncu cavab günü.
// s olmayan kart yeni sözdür. f: sonuncu cavab səhvdir; n: ilk dəfə soruşulduğu gün (gündəlik hədd üçün).
// box (1-5) köhnə versiyası açıq qalan cihazlar kartı atmasın deyə yazılır.
export type Card = { box: number; due: string; s?: number; d?: number; l?: string; f?: 1; n?: string };
export type Deck = Record<number, Card>; // söz ID -> kart

export const LEITNER_KEY = "vocab_leitner"; // köhnə ad qalır ki, irəliləyiş itməsin
export const MAX_DAYS = 365;
// Köhnə Leitner qutularının aralıqları (gün); box dəyəri də bunlara görə seçilir
const BOX_DAYS = [1, 2, 4, 8, 16];

const scheduler = fsrs({ enable_short_term: false, request_retention: 0.9, maximum_interval: MAX_DAYS, enable_fuzz: false });

export const dayString = (offset = 0, now = Date.now()) => new Date(now + offset * 86_400_000).toLocaleDateString("en-CA");

export function addDays(day: string, days: number) {
  const d = new Date(`${day}T12:00:00`);
  d.setDate(d.getDate() + days);
  return d.toLocaleDateString("en-CA");
}

// Kitabxana gün fərqini UTC ilə sayır, ona görə hər gün UTC günortasına çevrilir
const noon = (day: string) => new Date(`${day}T12:00:00Z`);
const round = (n: number) => Math.round(n * 100) / 100;
const boxFor = (days: number) => Math.max(1, BOX_DAYS.filter((b) => days >= b).length);

// Köhnə {box, due} kartı: qutunun aralığı başlanğıc yadda qalma müddəti sayılır. 1-ci qutu yeni sözdür
export function upgrade(card: Card): Card {
  if (card.s !== undefined || card.box <= 1) return card;
  const days = BOX_DAYS[card.box - 1];
  const good = scheduler.next(createEmptyCard(noon(card.due)), noon(card.due), Rating.Good).card;
  return { ...card, s: days, d: round(good.difficulty), l: addDays(card.due, -days) };
}

function toFsrs(card: Card, today: string): FsrsCard {
  const { s, d, l, due } = upgrade(card);
  const empty = createEmptyCard(noon(today));
  if (s === undefined || d === undefined || l === undefined) return empty;
  return { ...empty, state: State.Review, stability: s, difficulty: d, last_review: noon(l), due: noon(due), reps: 1 };
}

// Cavabdan sonrakı kart və sözün neçə gün sonra qayıdacağı
export function schedule(card: Card, grade: Grade, today: string): { card: Card; days: number } {
  const before = toFsrs(card, today);
  const next = scheduler.next(before, noon(today), grade).card;
  // Kitabxana həddi bir-iki gün keçə bilər (məs. 366), ona görə ayrıca məhdudlaşdırılır
  const days = Math.min(MAX_DAYS, Math.max(1, next.scheduled_days));
  const result: Card = { box: boxFor(days), due: addDays(today, days), s: round(next.stability), d: round(next.difficulty), l: today };
  if (grade === Rating.Again) result.f = 1;
  if (before.state === State.New) result.n = today;
  return { card: result, days };
}

// Öyrənilmiş, amma hələ təkrarda olmayan sözləri bu günə yeni kart kimi əlavə edir
export function seed(deck: Deck, learned: number[], today: string): Deck {
  const next = { ...deck };
  for (const id of learned) if (!next[id]) next[id] = { box: 1, due: today };
  return next;
}

// Vaxtı çatmış sözlər: əvvəl zəif yadda qalanlar, sonra daha köhnə tarix
export function dueIds(deck: Deck, today: string): number[] {
  return Object.entries(deck)
    .filter(([, c]) => c.due <= today)
    .sort(([a, x], [b, y]) => x.box - y.box || x.due.localeCompare(y.due) || Number(a) - Number(b))
    .map(([id]) => Number(id));
}

// Sözlərin sayı yadda qalma müddətinə görə: [yeni, 1 həftəyədək, 1 ayadək, 1 aydan çox]
export function memoryCounts(deck: Deck): [number, number, number, number] {
  const counts: [number, number, number, number] = [0, 0, 0, 0];
  for (const card of Object.values(deck)) {
    const { s } = upgrade(card);
    counts[s === undefined ? 0 : s <= 7 ? 1 : s <= 30 ? 2 : 3]++;
  }
  return counts;
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;

// localStorage və bazadan gələn məlumatı təmizləyir
export function parseDeck(raw: string | null): Deck {
  try {
    const data = JSON.parse(raw || "{}");
    const deck: Deck = {};
    for (const [id, c] of Object.entries(data ?? {})) {
      const card = c as Card;
      if (!Number.isInteger(Number(id)) || !card || !(card.box >= 1 && card.box <= 5) || !DAY.test(card.due)) continue;
      const clean: Card = { box: Math.floor(card.box), due: card.due };
      const { s, d, l } = card;
      // FSRS sahələri yarımçıq və ya yanlışdırsa, kart köhnə formatda sayılır
      if (typeof s === "number" && s > 0 && typeof d === "number" && d >= 1 && d <= 10 && typeof l === "string" && DAY.test(l)) {
        Object.assign(clean, { s, d, l });
      }
      if (card.f === 1) clean.f = 1;
      if (typeof card.n === "string" && DAY.test(card.n)) clean.n = card.n;
      deck[Number(id)] = clean;
    }
    return deck;
  } catch {
    return {};
  }
}
