import { toRows, vcardRows } from "@/lib/contacts";

export const CONTACT_FILES = ".csv,.txt,.vcf,.xlsx";
const MAX_BYTES = 10 * 1024 * 1024;

/** The first sheet of an Excel file as rows of text. */
async function excelRows(file: File): Promise<string[][]> {
  const { strFromU8, unzipSync } = await import("fflate");
  const wanted = /^xl\/(sharedStrings\.xml|workbook\.xml|_rels\/workbook\.xml\.rels|worksheets\/[^/]+\.xml)$/;
  const parts = unzipSync(new Uint8Array(await file.arrayBuffer()), {
    filter: (part) => wanted.test(part.name) && part.originalSize < 60 * 1024 * 1024,
  });
  const xml = (name: string) => (parts[name] ? new DOMParser().parseFromString(strFromU8(parts[name]), "application/xml") : null);
  const all = (from: Document | Element | null, tag: string) => [...(from?.getElementsByTagNameNS("*", tag) ?? [])];
  const text = (element: Element) => all(element, "t").filter((t) => t.parentElement?.localName !== "rPh").map((t) => t.textContent ?? "").join("");

  const shared = all(xml("xl/sharedStrings.xml"), "si").map(text);
  const id = all(xml("xl/workbook.xml"), "sheet")[0]?.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id");
  const target = all(xml("xl/_rels/workbook.xml.rels"), "Relationship").find((rel) => rel.getAttribute("Id") === id)?.getAttribute("Target");
  const sheet = xml(target ? (target.startsWith("/") ? target.slice(1) : `xl/${target}`) : "xl/worksheets/sheet1.xml");
  if (!sheet) throw new Error("No sheet");

  return all(sheet, "row").map((row) => {
    const cells: string[] = [];
    for (const cell of all(row, "c")) {
      const letters = cell.getAttribute("r")?.match(/^[A-Z]+/)?.[0];
      const index = letters ? [...letters].reduce((sum, letter) => sum * 26 + letter.charCodeAt(0) - 64, 0) - 1 : cells.length;
      while (cells.length < index) cells.push("");
      const type = cell.getAttribute("t");
      const value = all(cell, "v")[0]?.textContent ?? "";
      if (type === "s") cells.push(shared[Number(value)] ?? "");
      else if (type === "inlineStr") cells.push(text(cell));
      // Excel may store a phone number as 2.348031234567E12.
      else cells.push(/^\d(\.\d+)?E\+?\d+$/i.test(value) ? Number(value).toFixed(0) : value);
    }
    return cells;
  }).filter((cells) => cells.some(Boolean));
}

/** Reads a list of people from a CSV, text, Excel or phone contacts file. */
export async function fileRows(file: File): Promise<string[][]> {
  if (file.size > MAX_BYTES) throw new Error("This file is too big. Please use one under 10 MB.");
  const name = file.name.toLowerCase();
  try {
    if (name.endsWith(".xlsx")) return await excelRows(file);
    if (name.endsWith(".vcf")) return vcardRows(await file.text());
    if (/\.(csv|txt|tsv)$/.test(name)) return toRows((await file.text()).replace(/^\uFEFF/, ""));
  } catch {
    throw new Error(`We could not read ${file.name}. Try saving it as a CSV file.`);
  }
  throw new Error("Please choose an Excel (.xlsx), CSV, text or contacts (.vcf) file.");
}
