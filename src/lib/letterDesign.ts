import qrcode from "qrcode-generator";
import type { Letterhead } from "@/lib/letters";

/** Sizes and colours shared by the PDF and the Word letter, in points on A4 paper. */
export const PAGE = { width: 595.28, height: 841.89, margin: 42 };
export const HEADER = { src: "/letter/header.png", height: 132 };
export const FOOTER = { height: 104, qr: 54 };
export const COLOURS = { blue: "#1023d5", flame: "#fab300", ink: "#0d1033", line: "#c9cfe6" };
export const TEXT_SIZES = [
  { key: "10", label: "Small" },
  { key: "11", label: "Normal" },
  { key: "12", label: "Large" },
] as const;
export type TextSize = (typeof TEXT_SIZES)[number]["key"];

/** A QR code as a PNG, white edge included, so phones can read it on any colour. */
export function qrPicture(url: string) {
  const qr = qrcode(0, "M");
  qr.addData(url);
  qr.make();
  const count = qr.getModuleCount(), edge = 2, dot = 10;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = (count + edge * 2) * dot;
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = COLOURS.ink;
  for (let row = 0; row < count; row += 1) {
    for (let column = 0; column < count; column += 1) if (qr.isDark(row, column)) context.fillRect((column + edge) * dot, (row + edge) * dot, dot, dot);
  }
  return canvas.toDataURL("image/png");
}

const shortLink = (url: string) => url.replace(/^https?:\/\/(?:www\.)?/, "").replace(/\/$/, "");

/** What the foot of the letter shows. Empty details, and their codes, are left out. */
export function footerOf(details: Letterhead) {
  const codes = [
    { label: "Website", url: details.website },
    { label: "Telegram", url: details.telegram },
    { label: "WhatsApp", url: details.whatsapp },
  ].filter((code) => code.url);
  return {
    contacts: [details.phone, details.email, details.address].filter(Boolean),
    links: [details.website, details.telegram].filter(Boolean).map((url) => ({ url, text: shortLink(url) })),
    codes: codes.map((code) => ({ ...code, picture: qrPicture(code.url) })),
  };
}
