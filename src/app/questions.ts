// Sual tipləri, variantlar və cavabın yoxlanması (həm brauzer, həm server işlədir)
import sentencesData from "@/app/data/sentences.json";

// Müəllimin əlavə etdiyi sözlərin ID-ləri buradan başlayır
export const TEACHER_WORD_ID = 1_000_000;

export type Word = { id: number; deck: string; en: string; az: string };
export type Kind = "en2az" | "az2en" | "write" | "writeaz" | "cloze";

export const KIND_LABEL: Record<Kind, string> = {
  en2az: "Azərbaycanca qarşılığını seçin",
  az2en: "İngiliscə qarşılığını seçin",
  write: "İngiliscə yazın",
  writeaz: "Azərbaycanca yazın",
  cloze: "Boşluğa uyğun sözü seçin",
};
// Sürətli rejimdə cavab vaxtı: yazmaq və cümlə oxumaq daha uzun çəkir
export const KIND_TIME_MS: Record<Kind, number> = { en2az: 7000, az2en: 7000, write: 15000, writeaz: 15000, cloze: 12000 };

const sentences: Record<string, string> = sentencesData;
export const sentenceFor = (word: Word) => sentences[word.id] as string | undefined;

// İstifadəçinin seçdiyi bölmə
export type Format = "translate" | "cloze" | "write" | "mixed";
export const FORMATS: [Format, string][] = [
  ["translate", "Tərcümə"],
  ["write", "Yazı"],
];

// Sualın istiqaməti: göstərilən dil → cavab dili
export type Direction = "enaz" | "azen" | "mixed";
export const DIRECTIONS: [Direction, string][] = [
  ["enaz", "EN → AZ"],
  ["azen", "AZ → EN"],
  ["mixed", "Qarışıq"],
];

export function pickKind(word: Word, previous: Kind | null, format: Format, direction: Direction): Kind {
  if (format === "cloze") return format;
  const toAz = direction === "enaz" || (direction === "mixed" && Math.random() < 0.5);
  if (format === "write") return toAz ? "writeaz" : "write";
  if (format === "translate") return toAz ? "en2az" : "az2en";
  // Qarışıqda ardıcıl iki sual eyni tipdə olmur
  const kinds: Kind[] = ["en2az", "az2en", "write"];
  if (sentenceFor(word)) kinds.push("cloze");
  const rest = kinds.filter((k) => k !== previous);
  return rest[Math.floor(Math.random() * rest.length)];
}

// «A1 Yemək və içki 2» -> «A1 Yemək və içki»; «A2 51-100» -> «A2»
const category = (w: Word) => w.deck.replace(/ \d+-\d+$/, "").replace(/^((?:A1|A2|B1|B2|C1|C2|Extra) \D+) \d+$/, "$1");
const isVerb = (w: Word) => /(maq|mək)(?![a-zəğıöşüç])/i.test(w.az);
const meanings = (w: Word) => w.az.toLocaleLowerCase("az").split(/[,;]/).map((m) => m.trim());

function shuffle<T>(items: T[]) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

export function buildOptions(word: Word, all: Word[], kind: Kind) {
  if (kind === "write" || kind === "writeaz") return [];
  const side = kind === "en2az" ? "az" : "en";
  // Yanlış variantlar eyni bölmədən və eyni formadan (fel / fel olmayan) seçilir ki, asan seçilməsin
  const pool = shuffle(all.filter((w) => category(w) === category(word) && isVerb(w) === isVerb(word)));
  const used = new Set(meanings(word));
  const options = [word[side]];
  for (const candidate of [...pool, ...shuffle([...all])]) {
    if (options.length === 4) break;
    const list = meanings(candidate);
    // Sinonim ikinci «doğru cavab» kimi görünməsin
    if (list.some((m) => used.has(m)) || options.includes(candidate[side])) continue;
    list.forEach((m) => used.add(m));
    options.push(candidate[side]);
  }
  return shuffle(options);
}

const clean = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim().replace(/^to /, "");

// Mötərizədəki izah yazılmasa da olar
const cleanAz = (s: string) => s.replace(/\([^)]*\)/g, "").toLocaleLowerCase("az").replace(/\s+/g, " ").trim();

// «depend (on)» → depend, depend on;  «broaden/expand» → broaden, expand
function variants(en: string) {
  return [en, ...en.split(/[/;]/)].flatMap((part) =>
    [part, part.replace(/\([^)]*\)/g, ""), part.replace(/[()]/g, "")].map(clean)
  );
}

export function isCorrect(kind: Kind, word: Word, answer: string, all: Word[]) {
  if (kind === "en2az") return answer === word.az;
  if (kind === "writeaz") {
    const typed = cleanAz(answer);
    // Mənalardan biri kifayətdir; eyni yazılışlı başqa sözün mənası da qəbul edilir
    return !!typed && all.some(
      (w) => (w.id === word.id || clean(w.en) === clean(word.en)) && [w.az, ...w.az.split(/[,;/]/)].some((m) => cleanAz(m) === typed)
    );
  }
  if (kind !== "write") return answer === word.en;
  const typed = clean(answer);
  if (!typed) return false;
  // Yazıda eyni mənalı başqa söz də qəbul edilir (məs. «gözəl»: nice, beautiful)
  const own = new Set(meanings(word));
  return all.some((w) => (w.id === word.id || meanings(w).some((m) => own.has(m))) && variants(w.en).includes(typed));
}
