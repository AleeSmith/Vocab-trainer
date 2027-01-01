// Dəstə adları: «A1 Heyvanlar», «A1 Yemək və içki 2» (mövzu və hissə) və ya «B1 51-100» (hələ mövzusuz).
// Əsas sözlər words.json-da, sonradan əlavə edilənlər bazadadır; dəstə adı hər ikisində eyni qaydadadır

const CATEGORY_LABELS: Record<string, string> = {
  A1: "A1 səviyyəsi",
  A2: "A2 səviyyəsi",
  B1: "B1 səviyyəsi",
  B2: "B2 səviyyəsi",
  C1: "C1 səviyyəsi",
  C2: "C2 səviyyəsi",
  Extra: "Əlavə sözlər",
  Adjectives: "Sifətlər",
  Verbs: "Fellər",
  "Essential Words": "Əsas sözlər",
  Nouns: "İsimlər",
  Adverbs: "Zərflər",
  Phrases: "İfadələr",
  "Müəllim": "Müəllim sözləri",
};

export const categoryLabel = (category: string) =>
  CATEGORY_LABELS[category] ?? category;

const LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2", "Extra"];
// Cədvəldə mövzuların sırası
export const THEMES = [
  "Salamlaşma və ifadələr", "Əvəzliklər və suallar", "Köməkçi sözlər və yer", "Bağlayıcı və köməkçi sözlər",
  "Zərflər", "Rəqəmlər və miqdar", "Vaxt və təqvim", "Ailə və insanlar", "Bədən və sağlamlıq", "Hisslər və xasiyyət",
  "Hisslər", "Xasiyyət", "Fikir və ünsiyyət", "Düşüncə və məqsəd", "Gündəlik fellər", "Birləşmələr və frazal fellər",
  "Yemək və içki", "Ev və əşyalar", "Geyim və alış-veriş", "Məktəb və dil", "İş və peşələr", "Şəhər və səyahət",
  "Ölkə və millət", "Ölkə və cəmiyyət", "Heyvanlar", "Təbiət və hava", "Asudə vaxt və bayram", "Asudə vaxt və idman",
  "İncəsənət və media", "Texnologiya və media", "Texnologiya və internet", "Rənglər və təsvir", "Təsvir",
  "Forma və material",
];
const RANGE = /^(.*) (\d+-\d+)$/;
const THEMED = new RegExp(`^(${LEVELS.join("|")}) (\\D+?)(?: (\\d+))?$`);

// Bölmə («A1») və onun içindəki dəstə («51-100», «Yemək və içki 2»)
export function splitDeck(deck: string): [string, string] {
  const match = RANGE.exec(deck) ?? THEMED.exec(deck);
  return match ? [match[1], deck.slice(match[1].length + 1)] : [deck, deck];
}

// Dəstənin mövzusu; mövzusuz dəstədə null
export const themeOf = (deck: string) => THEMED.exec(deck)?.[2] ?? null;

// İstifadəçiyə göstərilən ad
export function deckLabel(deck: string): string {
  const [category, name] = splitDeck(deck);
  if (category === name) return categoryLabel(deck);
  return themeOf(deck) ? `${category} · ${name}` : `${categoryLabel(category)} ${name}`;
}

// Cədvəldəki yeri: səviyyə, mövzu, hissə. Mövzusuzlar səviyyənin, başqa dəstələr siyahının sonundadır
function place(deck: string): number {
  const level = LEVELS.indexOf(splitDeck(deck)[0]);
  if (level < 0) return LEVELS.length * 10_000;
  const theme = THEMED.exec(deck);
  if (!theme) return level * 10_000 + 9_900;
  const index = THEMES.indexOf(theme[2]);
  return level * 10_000 + (index < 0 ? THEMES.length : index) * 100 + Number(theme[3] ?? 0);
}

// Mövzusuz səviyyə dəstələri birləşəndə yenidən 50-lik bölünür, sonra hamısı cədvəl sırasına düzülür
export function relevel<T extends { deck: string }>(words: T[]): T[] {
  const seen = new Map<string, number>();
  return words
    .map((word) => {
      const level = RANGE.exec(word.deck)?.[1];
      if (!level || !LEVELS.includes(level)) return word;
      const index = seen.get(level) ?? 0;
      seen.set(level, index + 1);
      const start = index - (index % 50) + 1;
      const deck = `${level} ${start}-${start + 49}`;
      return deck === word.deck ? word : { ...word, deck };
    })
    .map((word) => ({ word, at: place(word.deck) }))
    .sort((a, b) => a.at - b.at)
    .map(({ word }) => word);
}
