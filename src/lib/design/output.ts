import { drawDesign, type Pictures } from "./render";
import { formatOf, type Design } from "./types";

export type FileKind = "png" | "jpg" | "pdf";

/** Phones refuse canvases much larger than this. */
const MOST_PIXELS = 16_000_000;

/** A PDF of one page that is exactly the size of the paper, with the design as its picture. */
function pdf(jpeg: Uint8Array<ArrayBuffer>, width: number, height: number, [mmWide, mmHigh]: [number, number]) {
  const [w, h] = [mmWide, mmHigh].map((mm) => ((mm / 25.4) * 72).toFixed(2));
  const encoder = new TextEncoder();
  const parts: Uint8Array<ArrayBuffer>[] = [];
  const places: number[] = [];
  let length = 0;
  const add = (part: string | Uint8Array<ArrayBuffer>) => {
    const bytes = typeof part === "string" ? encoder.encode(part) : part;
    parts.push(bytes);
    length += bytes.length;
  };
  const object = (body: string, stream?: Uint8Array<ArrayBuffer>) => {
    places.push(length);
    add(`${places.length} 0 obj\n${body}\n`);
    if (stream) {
      add("stream\n");
      add(stream);
      add("\nendstream\n");
    }
    add("endobj\n");
  };
  const draw = encoder.encode(`q ${w} 0 0 ${h} 0 0 cm /Design Do Q`);
  add("%PDF-1.4\n");
  object("<< /Type /Catalog /Pages 2 0 R >>");
  object("<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
  object(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /XObject << /Design 4 0 R >> >> /Contents 5 0 R >>`);
  object(`<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>`, jpeg);
  object(`<< /Length ${draw.length} >>`, draw);
  const start = length;
  add(`xref\n0 6\n0000000000 65535 f \n${places.map((place) => `${String(place).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${start}\n%%EOF`);
  return new Blob(parts, { type: "application/pdf" });
}

/** The finished file. `large` doubles the size, as far as a phone can manage. */
export async function makeFile(design: Design, pictures: Pictures, kind: FileKind, large: boolean, name: string): Promise<File> {
  const { width, height, print } = formatOf(design.format);
  const scale = Math.min(large ? 2 : 1, Math.sqrt(MOST_PIXELS / (width * height)));
  const canvas = document.createElement("canvas");
  drawDesign(canvas, design, pictures, width * scale);
  const type = kind === "png" ? "image/png" : "image/jpeg";
  let blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((made) => (made ? resolve(made) : reject(new Error("The design could not be saved. Please try the normal size."))), type, 0.94));
  // Sizes for screens get a page of the same shape, 10 inches wide.
  if (kind === "pdf") blob = pdf(new Uint8Array(await blob.arrayBuffer()), canvas.width, canvas.height, print ?? [254, (254 * height) / width]);
  return new File([blob], `${name}.${kind}`, { type: blob.type });
}
