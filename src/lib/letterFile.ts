import { api } from "@/lib/api";
import { unwrap } from "@/lib/community";

/** Reads the text out of an uploaded letter. The file itself stays in the browser; only pictures of pages go to the AI helper. */

export const LETTER_FILES = ".docx,.pdf,.txt,image/jpeg,image/png,image/webp";
const MAX_PAGES = 10;

export async function readLetterFile(file: File, onStep: (step: string) => void): Promise<string> {
  const name = file.name.toLowerCase();
  if (file.size > 25 * 1024 * 1024) throw new Error("This file is larger than 25 MB. Please choose a smaller one.");
  if (name.endsWith(".docx")) return readWord(file);
  if (name.endsWith(".pdf") || file.type === "application/pdf") return readPdf(file, onStep);
  if (file.type.startsWith("image/")) {
    onStep("Reading the photo...");
    return readPicture(await createImageBitmap(file).catch(() => Promise.reject(new Error("This photo could not be opened. Please use a JPG or PNG."))));
  }
  if (name.endsWith(".txt") || file.type === "text/plain") return file.text();
  if (name.endsWith(".doc")) throw new Error("This is an older Word file. Open it in Word, save it as .docx or PDF, and upload that.");
  throw new Error("Please upload a Word file (.docx), a PDF, a text file or a photo.");
}

async function readWord(file: File) {
  const mammoth = await import("mammoth");
  const { value } = await mammoth
    .convertToHtml({ arrayBuffer: await file.arrayBuffer() }, { convertImage: mammoth.images.imgElement(async () => ({ src: "" })) })
    .catch(() => Promise.reject(new Error("This Word file could not be opened. Please save it again or upload a PDF.")));
  const page = new DOMParser().parseFromString(value, "text/html");

  const inline = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE) return (node.textContent ?? "").replace(/\s+/g, " ");
    const inside = [...node.childNodes].map(inline).join("");
    if (node.nodeName === "BR") return "\n";
    if (node.nodeName !== "STRONG" || !inside.trim()) return inside;
    // The marks sit tight around the words, with the spaces outside.
    return inside.replace(/^(\s*)([\s\S]*?)(\s*)$/, "$1**$2**$3");
  };
  const block = (element: Element): string => {
    if (element.nodeName === "UL" || element.nodeName === "OL") {
      return [...element.children].map((item, index) => `${element.nodeName === "OL" ? `${index + 1}.` : "-"} ${inline(item).trim()}`).join("\n");
    }
    if (element.nodeName === "TABLE") {
      return [...element.querySelectorAll("tr")].map((row) => [...row.children].map((cell) => [...cell.childNodes].map(inline).join(" ").trim()).join(" | ")).join("\n");
    }
    return inline(element).trim();
  };
  return [...page.body.children].map(block).filter(Boolean).join("\n\n");
}

async function readPdf(file: File, onStep: (step: string) => void) {
  const { pdfjs } = await import("@/components/letters/pdfjs");
  const task = pdfjs.getDocument({ data: await file.arrayBuffer() });
  try {
    const pdf = await task.promise.catch(() => Promise.reject(new Error("This PDF could not be opened. It may be damaged or locked with a password.")));
    if (pdf.numPages > MAX_PAGES) throw new Error(`This PDF has ${pdf.numPages} pages. Please upload a letter of ${MAX_PAGES} pages or fewer.`);
    const pages: string[] = [];
    for (let number = 1; number <= pdf.numPages; number += 1) {
      const page = await pdf.getPage(number);
      const text = joinLines((await page.getTextContent()).items.filter((item) => "str" in item));
      if (text.replace(/\s/g, "").length > 40) {
        pages.push(text);
        continue;
      }
      // A scan has no text in it, so the page is read as a picture.
      onStep(pdf.numPages > 1 ? `Reading page ${number} of ${pdf.numPages}...` : "Reading the scan...");
      const canvas = document.createElement("canvas");
      const viewport = page.getViewport({ scale: 1600 / Math.max(page.view[2] - page.view[0], page.view[3] - page.view[1]) });
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      await page.render({ canvas, viewport }).promise;
      pages.push(await readPicture(canvas));
    }
    return pages.filter(Boolean).join("\n\n");
  } finally {
    void task.destroy();
  }
}

interface PdfText {
  str: string;
  transform: number[];
  width: number;
  height: number;
}

/** Puts the pieces of a PDF page back into lines, and the lines into paragraphs. */
function joinLines(items: PdfText[]) {
  const lines: { y: number; end: number; text: string; height: number }[] = [];
  for (const { str, transform, width, height } of items) {
    if (!str) continue;
    const x = transform[4], y = transform[5];
    const last = lines[lines.length - 1];
    // Raised letters, such as the "rd" of "3rd", belong to the same line.
    if (last && Math.abs(last.y - y) < Math.max(last.height, height, 6) * 0.75) {
      last.text += x - last.end > 1 && !/\s$/.test(last.text) && !/^\s/.test(str) ? ` ${str}` : str;
      last.end = x + width;
      last.height = Math.max(last.height, height);
    } else if (str.trim()) lines.push({ y, end: x + width, text: str, height });
  }
  if (!lines.length) return "";
  const gaps = lines.slice(1).map((line, i) => lines[i].y - line.y).filter((gap) => gap > 0).sort((a, b) => a - b);
  // The smaller gaps are those between lines of one paragraph.
  const usual = gaps[Math.floor(gaps.length * 0.3)] ?? 0;
  const right = Math.max(...lines.map((line) => line.end));
  return lines.map((line, i) => {
    const next = lines[i + 1];
    if (!next) return line.text.trim();
    const gap = line.y - next.y;
    if (gap < 0 || gap > usual * 1.35) return `${line.text.trim()}\n\n`;
    const isList = /^(?:[-•*]|\d{1,3}[.)])\s/.test(next.text.trim());
    // A line that reaches the right edge goes on in the next one.
    return `${line.text.trim()}${line.end > right * 0.85 && !isList ? " " : "\n"}`;
  }).join("");
}

async function readPicture(picture: ImageBitmap | HTMLCanvasElement) {
  const scale = Math.min(1, 2000 / Math.max(picture.width, picture.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(picture.width * scale);
  canvas.height = Math.round(picture.height * scale);
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(picture, 0, 0, canvas.width, canvas.height);
  const image = canvas.toDataURL("image/jpeg", 0.8).split(",")[1];
  return (await unwrap(api.post<{ text: string }>("letters/read", { image }))).text;
}
