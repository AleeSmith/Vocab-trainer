// «english - tərcümə» sətirləri; ayırıcı « - », «=», «:» və ya tab ola bilər
export function parseLines(text: string) {
  const words: { en: string; az: string }[] = [];
  const bad: string[] = [];
  for (const line of text.split("\n").map((l) => l.trim()).filter(Boolean)) {
    const match = line.match(/^(.+?)(?:\s+[-–—]\s+|\s*[=:\t]\s*)(.+)$/);
    if (match) words.push({ en: match[1].trim(), az: match[2].trim() });
    else bad.push(line);
  }
  return { words, bad };
}
