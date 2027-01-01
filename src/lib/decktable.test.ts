import { describe, expect, it } from "vitest";
import { deckTable, NEW_PER_DAY, queueFromQuery, rowQueue, TEACHER_GROUP } from "./decktable";
import { parseDeck, Rating, schedule, type Deck } from "./spaced";

const today = "2026-12-31";
const words = [
  ...Array.from({ length: 30 }, (_, i) => ({ id: i + 1, deck: "Verbs 1-50" })),
  ...Array.from({ length: 30 }, (_, i) => ({ id: i + 31, deck: "Verbs 51-100" })),
  { id: 1_000_001, deck: "Unit 1" },
];
const reviewed = { box: 2, due: today, s: 2, d: 5, l: "2026-12-29" };

describe("Təkrar cədvəli", () => {
  it("qrup və dəstələrə bölür, yeni sözləri gündə 20 ilə məhdudlaşdırır", () => {
    const [verbs, teacher] = deckTable(words, {}, today);
    expect([verbs.name, verbs.words, verbs.fresh.length]).toEqual(["Verbs", 60, NEW_PER_DAY]);
    expect(verbs.children.map((c) => [c.name, c.fresh.length])).toEqual([["1-50", 20], ["51-100", 20]]);
    expect([teacher.name, teacher.children[0].name]).toEqual([TEACHER_GROUP, "Unit 1"]);
  });
  it("səhv və vaxtı çatmış sözləri ayırır, sıra: səhv, vaxtı çatan, yeni", () => {
    const deck: Deck = { 1: reviewed, 2: { ...reviewed, f: 1 }, 3: { ...reviewed, due: "2027-01-05" }, 4: { box: 1, due: today } };
    const [verbs] = deckTable(words, deck, today);
    expect([verbs.again, verbs.due]).toEqual([[2], [1]]);
    expect(verbs.fresh[0]).toBe(4);
    expect(verbs.fresh).not.toContain(3);
    expect(rowQueue(verbs).slice(0, 3)).toEqual([2, 1, 4]);
  });
  it("bu gün başlanmış sözlər gündəlik həddən çıxılır", () => {
    const deck: Deck = { 1: schedule({ box: 1, due: today }, Rating.Good, today).card };
    expect(deckTable(words, deck, today)[0].fresh).toHaveLength(NEW_PER_DAY - 1);
  });
  it("səhv işarəsi növbəti düzgün cavabda silinir və yaddaşda qalır", () => {
    const wrong = schedule(reviewed, Rating.Again, today).card;
    expect(wrong.f).toBe(1);
    expect(wrong.n).toBeUndefined();
    expect(parseDeck(JSON.stringify({ 1: wrong }))[1]).toEqual(wrong);
    expect(schedule(wrong, Rating.Good, wrong.due).card.f).toBeUndefined();
  });
  it("ünvandan dəstənin sessiyasını tapır", () => {
    const groups = deckTable(words, {}, today);
    expect(queueFromQuery(groups, "?group=Verbs&deck=51-100")?.[0]).toBe(31);
    expect(queueFromQuery(groups, "?group=Verbs")).toHaveLength(NEW_PER_DAY);
    expect(queueFromQuery(groups, "?all=1")).toHaveLength(NEW_PER_DAY + 1);
    expect(queueFromQuery(groups, "?group=yox")).toBeNull();
    expect(queueFromQuery(groups, "")).toBeNull();
    const mixed = deckTable(words, { 1: reviewed, 2: { ...reviewed, f: 1 } }, today);
    expect(queueFromQuery(mixed, "?group=Verbs&column=due")).toEqual([1]);
    expect(queueFromQuery(mixed, "?group=Verbs&deck=1-50&column=again")).toEqual([2]);
    expect(queueFromQuery(mixed, "?all=1&column=fresh")).toHaveLength(NEW_PER_DAY + 1);
  });

  it("mövzunun hissələri bir sətirdə toplanır, həm mövzu, həm hissə açılır", () => {
    const food = Array.from({ length: 50 }, (_, i) => ({ id: i + 1, deck: `A1 Yemək və içki ${i < 25 ? 1 : 2}` }));
    const groups = deckTable([...food, { id: 51, deck: "A1 Heyvanlar" }], {}, today);
    expect(groups[0].children.map((c) => [c.name, c.words, c.parts?.length])).toEqual([["Yemək və içki", 50, 2], ["Heyvanlar", 1, undefined]]);
    expect(queueFromQuery(groups, `?group=A1&deck=${encodeURIComponent("Yemək və içki 2")}`)?.[0]).toBe(26);
    expect(queueFromQuery(groups, `?group=A1&deck=${encodeURIComponent("Yemək və içki")}`)).toHaveLength(20);
  });
});
