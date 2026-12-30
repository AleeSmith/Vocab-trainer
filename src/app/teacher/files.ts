// Söz dəstəsini Excel/CSV faylından oxumaq və fayla yazmaq (hamısı brauzerdə)
export type Word = { en: string; az: string };

// Dırnaqlı xanalar nəzərə alınır; ayırıcı ilk sətirdən təyin edilir
function parseCsv(text: string) {
  const first = text.split("\n").find((l) => l.trim() && !l.startsWith("#")) ?? "";
  const sep = ["\t", ";", ","].find((s) => first.includes(s)) ?? ",";
  const rows: string[][] = [[""]];
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    const row = rows[rows.length - 1];
    const last = row.length - 1;
    if (quoted) {
      if (c !== '"') row[last] += c;
      else if (text[i + 1] === '"') row[last] += text[++i];
      else quoted = false;
    } else if (c === '"' && row[last] === "") quoted = true;
    else if (c === sep) row.push("");
    else if (c === "\n") rows.push([""]);
    else if (c !== "\r") row[last] += c;
  }
  // «#» ilə başlayan sətirlər Anki ayarlarıdır
  return rows.filter((r) => !r[0].startsWith("#"));
}

const HEADERS = ["en", "azerbaijani", "english", "ingilis", "ingiliscə", "word", "front"];

// 1-ci sütun ingiliscə, 2-ci sütun tərcümə. Başlıq sətri və yarımçıq sətirlər keçilir
export async function readWords(file: File): Promise<{ words: Word[]; skipped: number }> {
  let rows: unknown[][];
  if (/\.xlsx$/i.test(file.name)) {
    const { readSheet } = await import("read-excel-file/browser");
    rows = await readSheet(file);
  } else {
    // UTF-8 deyilsə xəta verir: əks halda «ə», «ş» hərfləri pozulardı
    rows = parseCsv(new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer()));
  }
  const filled = rows
    .map((r) => [String(r[0] ?? "").trim(), String(r[1] ?? "").trim()])
    .filter(([en, az]) => en || az);
  if (filled.length && HEADERS.includes(filled[0][0].toLowerCase())) filled.shift();
  const words = filled.filter(([en, az]) => en && az).map(([en, az]) => ({ en, az }));
  return { words, skipped: filled.length - words.length };
}

// Müəllimin dolduracağı boş nümunə: A sütunu ingiliscə, B sütunu tərcümə
export async function downloadTemplate() {
  const { default: writeXlsxFile } = await import("write-excel-file/browser");
  const cell = (value: string) => ({ value, type: String });
  const rows = [
    ["English", "Azərbaycanca"].map((v) => ({ ...cell(v), fontWeight: "bold" as const })),
    ...[["apple", "alma"], ["give up", "imtina etmək"], ["brave", "cəsur, igid"]].map((r) => r.map(cell)),
  ];
  await writeXlsxFile(rows, { columns: [{ width: 30 }, { width: 40 }] }).toFile("sozler-numune.xlsx");
}

export async function downloadWords(name: string, words: Word[], type: "xlsx" | "csv") {
  const rows = [["en", "az"], ...words.map((w) => [w.en, w.az])];
  const fileName = `${name.replace(/[\\/:*?"<>|]/g, "_")}.${type}`;
  if (type === "xlsx") {
    const { default: writeXlsxFile } = await import("write-excel-file/browser");
    await writeXlsxFile(rows.map((r) => r.map((value) => ({ value, type: String })))).toFile(fileName);
    return;
  }
  const csv = rows.map((r) => r.map((v) => `"${v.replace(/"/g, '""')}"`).join(",")).join("\r\n");
  const link = document.createElement("a");
  // BOM: Excel Azərbaycan hərflərini düzgün açsın
  link.href = URL.createObjectURL(new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" }));
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(link.href);
}
