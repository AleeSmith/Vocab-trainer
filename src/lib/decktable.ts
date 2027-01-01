// «Təkrar» cədvəli (Anki kimi): hər qrup və dəstə üçün Yeni / Təkrar / Vaxtı çatıb sözləri
import { TEACHER_WORD_ID } from "@/app/questions";
import { splitDeck, themeOf } from "@/lib/levels";
import { dueIds, upgrade, type Deck } from "@/lib/spaced";

export const NEW_PER_DAY = 20; // hər qrup üçün gündəlik yeni söz həddi
export const TEACHER_GROUP = "Müəllim";
// Cədvəldəki iki kateqoriya
export const SYSTEM_TITLE = "Hazır dəstələr";
export const TEACHER_TITLE = "Müəllim dəstələri";

export type Row = { name: string; words: number; fresh: number[]; again: number[]; due: number[] };
// parts: mövzunun hissələri (bir hissəlidirsə yoxdur)
export type Child = Row & { parts?: Row[] };
export type Group = Row & { children: Child[] };

type Item = { id: number; deck: string };

// "Verbs 51-100" -> qrup "Verbs", dəstə "51-100"; müəllimin dəstələri bir qrupdadır
function split({ id, deck }: Item): [string, string] {
  if (id >= TEACHER_WORD_ID) return [TEACHER_GROUP, deck];
  return splitDeck(deck);
}

// Bir mövzunun hissələri («Yemək və içki 1», «... 2») bir sətirdə toplanır
function byTheme(group: string, children: Map<string, number[]>): [string, [string, number[]][]][] {
  const themes = new Map<string, [string, number[]][]>();
  for (const entry of children) {
    const theme = themeOf(`${group} ${entry[0]}`) ?? entry[0];
    themes.set(theme, [...(themes.get(theme) ?? []), entry]);
  }
  return [...themes];
}

export function deckTable(words: Item[], deck: Deck, today: string): Group[] {
  const order = new Map(dueIds(deck, today).map((id, i) => [id, i]));
  const groups = new Map<string, Map<string, number[]>>();
  for (const word of words) {
    const [group, child] = split(word);
    const children = groups.get(group) ?? new Map<string, number[]>();
    groups.set(group, children.set(child, [...(children.get(child) ?? []), word.id]));
  }

  const isNew = (id: number) => !deck[id] || upgrade(deck[id]).s === undefined;
  return Array.from(groups, ([name, children]) => {
    const all = Array.from(children.values()).flat();
    const left = Math.max(0, NEW_PER_DAY - all.filter((id) => deck[id]?.n === today).length);
    const row = (title: string, ids: number[]): Row => {
      const waiting = ids.filter((id) => !isNew(id) && order.has(id)).sort((a, b) => order.get(a)! - order.get(b)!);
      return {
        name: title,
        words: ids.length,
        // Əvvəlcə ana səhifədə öyrənilmiş (kartı olan) sözlər, sonra qalanlar
        fresh: ids.filter(isNew).sort((a, b) => Number(!deck[a]) - Number(!deck[b])).slice(0, left),
        again: waiting.filter((id) => deck[id].f === 1),
        due: waiting.filter((id) => deck[id].f !== 1),
      };
    };
    return { ...row(name, all), children: byTheme(name, children).map(([child, parts]) => {
      const own = row(child, parts.flatMap(([, ids]) => ids));
      return parts.length > 1 ? { ...own, parts: parts.map(([part, ids]) => row(part, ids)) } : own;
    }) };
  });
}

// Cədvəlin rəngli sütunları
export const COLUMNS = [["fresh", "Yeni", "text-blue-600"], ["again", "Təkrar", "text-rose-600"], ["due", "Vaxtı çatıb", "text-emerald-600"]] as const;

// Ünvandan (?group=Verbs&deck=1-50 və ya ?all=1) açılacaq sessiya; tapılmasa null.
// column verilibsə (fresh / again / due), yalnız həmin sütunun sözləri
export function queueFromQuery(groups: Group[], search: string): number[] | null {
  const query = new URLSearchParams(search);
  const column = COLUMNS.find(([key]) => key === query.get("column"))?.[0];
  const pick = (...rows: Row[]) => (column ? rows.flatMap((r) => r[column]) : rowQueue(...rows));
  if (query.has("all")) return pick(...groups);
  const group = groups.find((g) => g.name === query.get("group"));
  const name = query.get("deck");
  const row = name === null ? group : group?.children.flatMap((c): Row[] => [c, ...(c.parts ?? [])]).find((c) => c.name === name);
  const queue = row ? pick(row) : [];
  return queue.length ? queue : null;
}

// Sessiyanın sırası: səhvlər, vaxtı çatanlar, yenilər
export const rowQueue = (...rows: Row[]) => [
  ...rows.flatMap((r) => r.again),
  ...rows.flatMap((r) => r.due),
  ...rows.flatMap((r) => r.fresh),
];
