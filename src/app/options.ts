// Cavab variantları hər dəfə təsadüfi qurulur (CSV-dən gələn sabit variantlar işlədilmir)
type Word = { id: number; deck: string; az: string };

const category = (w: Word) => w.deck.replace(/ \d+-\d+$/, "");
const isVerb = (w: Word) => /(maq|mək)(?![a-zəğıöşüç])/i.test(w.az);
const meanings = (w: Word) => w.az.toLocaleLowerCase("az").split(/[,;]/).map((m) => m.trim());

function shuffle<T>(items: T[]) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

export function buildOptions(word: Word, all: Word[]) {
  // Yanlış variantlar eyni bölmədən və eyni formadan (fel / fel olmayan) seçilir ki, asan seçilməsin
  const pool = shuffle(
    all.filter((w) => category(w) === category(word) && isVerb(w) === isVerb(word))
  );
  const used = new Set(meanings(word));
  const options = [word.az];
  // Uyğun söz çatmasa (kiçik qrup), qalan sözlərdən tamamlanır
  for (const candidate of [...pool, ...shuffle([...all])]) {
    if (options.length === 4) break;
    const list = meanings(candidate);
    // Sinonim ikinci «doğru cavab» kimi görünməsin
    if (list.some((m) => used.has(m))) continue;
    list.forEach((m) => used.add(m));
    options.push(candidate.az);
  }
  return shuffle(options);
}
