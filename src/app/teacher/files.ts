// Söz dəstəsini Excel və ya CSV faylı kimi endirmək (brauzerdə)
export type Word = { en: string; az: string };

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
