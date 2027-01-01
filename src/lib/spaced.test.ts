import { describe, expect, it } from "vitest";
import words from "@/app/data/words.json";
import { addDays, dueIds, MAX_DAYS, memoryCounts, parseDeck, Rating, schedule, seed, upgrade, type Card, type Deck } from "./spaced";

const today = "2026-12-30";
const fresh: Card = { box: 1, due: today };

// Kartı hər dəfə vaxtı çatanda eyni qiymətlə cavablayır
function repeat(times: number, grade: Rating.Hard | Rating.Good | Rating.Easy) {
  let card = fresh;
  let day = today;
  const intervals: number[] = [];
  for (let i = 0; i < times; i++) {
    const r = schedule(card, grade, day);
    intervals.push(r.days);
    card = r.card;
    day = r.card.due;
  }
  return { card, day, intervals };
}

describe("FSRS təkrarı", () => {
  it("düzgün cavablarda aralıq uzanır", () => {
    const { intervals } = repeat(5, Rating.Good);
    for (let i = 1; i < intervals.length; i++) expect(intervals[i]).toBeGreaterThan(intervals[i - 1]);
  });

  it("Çətin ≤ Yaxşı ≤ Asan", () => {
    const { card, day } = repeat(3, Rating.Good);
    const [hard, good, easy] = ([Rating.Hard, Rating.Good, Rating.Easy] as const).map((g) => schedule(card, g, day).days);
    expect(hard).toBeLessThanOrEqual(good);
    expect(good).toBeLessThan(easy);
  });

  it("unudulan söz tezliklə qayıdır və yadda qalma müddəti azalır", () => {
    const { card, day, intervals } = repeat(4, Rating.Good);
    const again = schedule(card, Rating.Again, day);
    expect(again.days).toBeLessThan(intervals.at(-1)!);
    expect(again.card.s!).toBeLessThan(card.s!);
    expect(again.card.due > day).toBe(true);
  });

  it("aralıq 365 gündən böyük olmur", () => {
    const { card, intervals } = repeat(12, Rating.Easy);
    expect(Math.max(...intervals)).toBe(MAX_DAYS);
    expect(card.due).toBe(addDays(card.l!, MAX_DAYS));
  });

  it("box həmişə 1-5 arasındadır", () => {
    for (const grade of [Rating.Again, Rating.Hard, Rating.Good, Rating.Easy] as const) {
      const { card } = schedule(fresh, grade, today);
      expect(card.box).toBeGreaterThanOrEqual(1);
      expect(card.box).toBeLessThanOrEqual(5);
    }
    expect(repeat(6, Rating.Good).card.box).toBe(5);
  });
});

describe("köhnə kartların keçidi", () => {
  it("qutunun aralığı başlanğıc yadda qalma müddəti olur, tarix dəyişmir", () => {
    for (const [box, days] of [[2, 2], [3, 4], [4, 8], [5, 16]]) {
      const card = upgrade({ box, due: "2027-01-10" });
      expect(card).toMatchObject({ box, due: "2027-01-10", s: days, l: addDays("2027-01-10", -days) });
    }
  });

  it("1-ci qutu yeni söz sayılır", () => {
    expect(upgrade(fresh)).toEqual(fresh);
    expect(schedule(fresh, Rating.Good, today)).toEqual(schedule({ box: 1, due: "2026-01-01" }, Rating.Good, today));
  });

  it("köçürülmüş kart yeni sözdən daha gec qayıdır", () => {
    const old = schedule({ box: 5, due: today }, Rating.Good, today);
    expect(old.days).toBeGreaterThan(16);
    expect(old.days).toBeGreaterThan(schedule(fresh, Rating.Good, today).days);
  });

  it("parseDeck köhnə və yeni kartları saxlayır, yanlışları atır", () => {
    const card = schedule(fresh, Rating.Good, today).card;
    const raw = JSON.stringify({ 1: card, 2: { box: 3, due: today }, 3: { box: 9, due: today }, 4: { box: 2, due: "bad" }, 5: { box: 2, due: today, s: -1, d: 3, l: today } });
    expect(parseDeck(raw)).toEqual({ 1: card, 2: { box: 3, due: today }, 5: { box: 2, due: today } });
    expect(parseDeck("not json")).toEqual({});
  });
});

describe("dəstə", () => {
  it("seed yalnız çatışmayan sözləri əlavə edir", () => {
    const d = seed({ 1: { box: 3, due: "2027-01-05" } }, [1, 2], today);
    expect(d[1].box).toBe(3);
    expect(d[2]).toEqual(fresh);
  });

  it("dueIds tarixə görə süzür", () => {
    const d: Deck = { 1: { box: 3, due: "2026-12-01" }, 2: fresh, 3: { box: 1, due: "2027-01-02" } };
    expect(dueIds(d, today)).toEqual([2, 1]);
  });

  it("memoryCounts yadda qalma müddətinə görə sayır", () => {
    const d: Deck = { 1: fresh, 2: { box: 3, due: today }, 3: { box: 5, due: today }, 4: { box: 5, due: today, s: 90, d: 3, l: today } };
    expect(memoryCounts(d)).toEqual([1, 1, 1, 1]);
  });
});

// jsonb mətni «:» və «,»-dən sonra boşluq qoyur; vocab_save_progress məhz bu uzunluğu yoxlayır
function jsonbLength(value: unknown): number {
  if (Array.isArray(value)) return 2 + value.reduce<number>((n, v) => n + jsonbLength(v), 0) + Math.max(0, value.length - 1) * 2;
  if (value && typeof value === "object") {
    const entries = Object.entries(value);
    return 2 + entries.reduce((n, [k, v]) => n + JSON.stringify(k).length + 2 + jsonbLength(v), 0) + Math.max(0, entries.length - 1) * 2;
  }
  return JSON.stringify(value).length;
}

describe("həcm həddi", () => {
  it("bazadakı 3134 sözün hamısı ilə irəliləyiş 1 000 000 simvola sığır", () => {
    // words.json + sonradan əlavə edilən 1603 söz (id 1780-dən)
    const ids = [...words.map((w) => w.id), ...Array.from({ length: 1603 }, (_, i) => 1780 + i)];
    // Ən uzun dəyərlər
    const card: Card = { box: 5, due: "2027-12-30", s: 36500.55, d: 10.55, l: "2026-12-30" };
    const progress = {
      learned: ids,
      by: { enaz: ids, azen: ids },
      mistakes: Object.fromEntries(ids.map((id) => [id, 3])),
      positions: Object.fromEntries(Array.from({ length: 200 }, (_, i) => [`Müəllim dəstəsi ${i}|enaz`, 1779])),
      streak: { day: today, count: 9999 },
      review: Object.fromEntries(ids.map((id) => [id, card])),
    };
    expect(jsonbLength(progress)).toBeLessThan(1_000_000);
  });
});
