import {
  AlignmentType, BorderStyle, Document, ExternalHyperlink, Footer, Header, HeightRule, HorizontalPositionRelativeFrom, ImageRun, LineRuleType,
  Packer, PageNumber, Paragraph, Table, TableCell, TableLayoutType, TableRow, TabStopType, TextRun, TextWrappingType, VerticalAlign,
  VerticalPositionRelativeFrom, WidthType,
} from "docx";
import { COLOURS, FOOTER, footerOf, HEADER, PAGE, type TextSize } from "@/lib/letterDesign";
import { type Letter, type Letterhead, readBlocks, readBold } from "@/lib/letters";

const hex = (colour: string) => colour.slice(1);
const twips = (points: number) => Math.round(points * 20);
/** docx measures pictures in pixels and their position in EMU. */
const pixels = (points: number) => (points * 96) / 72;
const emu = (points: number) => Math.round(points * 12_700);
const bytes = async (url: string) => new Uint8Array(await (await fetch(url)).arrayBuffer());

const NONE = { style: BorderStyle.NONE, size: 0, color: "auto" };
const NO_BORDERS = { top: NONE, bottom: NONE, left: NONE, right: NONE, insideHorizontal: NONE, insideVertical: NONE };

function bandPicture() {
  const canvas = document.createElement("canvas");
  canvas.width = PAGE.width;
  canvas.height = FOOTER.height;
  const context = canvas.getContext("2d")!;
  context.fillStyle = COLOURS.blue;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = COLOURS.flame;
  context.fillRect(0, 0, canvas.width, 5);
  return canvas.toDataURL("image/png");
}

/** A picture across the whole page, behind the text. */
const fullWidth = (data: Uint8Array, height: number, top: number, name: string) =>
  new ImageRun({
    type: "png",
    data,
    transformation: { width: pixels(PAGE.width), height: pixels(height) },
    altText: { name, title: name, description: name },
    floating: {
      horizontalPosition: { relative: HorizontalPositionRelativeFrom.PAGE, offset: 0 },
      verticalPosition: { relative: VerticalPositionRelativeFrom.PAGE, offset: emu(top) },
      behindDocument: true,
      wrap: { type: TextWrappingType.NONE },
    },
  });

/** Text with its line breaks and **bold** words. */
const runs = (text: string, style: { bold?: boolean; color?: string; size?: number } = {}) =>
  readBold(text).flatMap((piece) => piece.text.split("\n").map((line, index) => new TextRun({ text: line, break: index ? 1 : 0, ...style, bold: style.bold || piece.bold })));

export async function makeWord(letter: Letter, details: Letterhead, textSize: TextSize): Promise<Blob> {
  const size = Number(textSize);
  const gap = twips(size * 0.85);
  const [header, band, font] = await Promise.all([bytes(HEADER.src), bytes(bandPicture()), bytes("/letter/Archivo-Regular.ttf")]);
  const { contacts, links, codes } = footerOf(details);
  const pictures = await Promise.all(codes.map((code) => bytes(code.picture)));
  const width = PAGE.width - PAGE.margin * 2;
  const paragraph = (text: string, after = gap) => new Paragraph({ children: runs(text), spacing: { after } });

  const content: (Paragraph | Table)[] = [];
  if (letter.date || letter.reference) {
    content.push(new Paragraph({
      children: [new TextRun(letter.date), ...(letter.reference ? [new TextRun(`\tRef: ${letter.reference}`)] : [])],
      tabStops: [{ type: TabStopType.RIGHT, position: twips(width) }],
      spacing: { after: gap },
    }));
  }
  if (letter.recipient) content.push(paragraph(letter.recipient));
  if (letter.salutation) content.push(paragraph(letter.salutation));
  if (letter.subject) content.push(new Paragraph({ children: runs(letter.subject, { bold: true, color: hex(COLOURS.blue), size: (size + 3) * 2 }), spacing: { after: gap }, keepNext: true }));

  for (const block of readBlocks(letter.body)) {
    if (block.kind === "paragraph") content.push(paragraph(block.text));
    else if (block.kind === "heading") content.push(new Paragraph({ children: runs(block.text, { bold: true, color: hex(COLOURS.blue) }), spacing: { after: gap / 2 }, keepNext: true }));
    else if (block.kind === "table") {
      const columns = Math.max(...block.rows.map((row) => row.length));
      const line = { style: BorderStyle.SINGLE, size: 6, color: hex(COLOURS.line) };
      content.push(new Table({
        width: { size: twips(width), type: WidthType.DXA },
        columnWidths: Array(columns).fill(Math.floor(twips(width) / columns)),
        borders: { ...NO_BORDERS, top: line, bottom: line, insideHorizontal: line },
        rows: block.rows.map((row) => new TableRow({
          cantSplit: true,
          children: Array.from({ length: columns }, (_, column) => new TableCell({ margins: { top: 80, bottom: 80, left: 0, right: 120 }, children: [new Paragraph({ children: runs(row[column] ?? "") })] })),
        })),
      }));
      content.push(new Paragraph({ children: [], spacing: { line: gap, lineRule: LineRuleType.EXACT } }));
    } else {
      block.items.forEach((item, index) => content.push(new Paragraph({
        children: [new TextRun({ text: item.mark, bold: true, color: hex(COLOURS.blue) }), new TextRun("\t"), ...runs(item.text)],
        indent: { left: twips(22), hanging: twips(22) },
        tabStops: [{ type: TabStopType.LEFT, position: twips(22) }],
        spacing: { after: index === block.items.length - 1 ? gap : gap / 3 },
      })));
    }
  }

  if (letter.closing || letter.signatory || letter.role) {
    // Room to sign by hand is the space after the closing.
    content.push(new Paragraph({ children: runs(letter.closing), spacing: { before: gap / 2, after: twips(40) }, keepNext: true }));
    if (letter.signatory) content.push(new Paragraph({ children: runs(letter.signatory, { bold: true }), keepNext: Boolean(letter.role) }));
    if (letter.role) content.push(new Paragraph({ children: runs(letter.role) }));
  }
  if (letter.copies) content.push(new Paragraph({ children: runs(letter.copies, { size: Math.round((size - 1.5) * 2) }), spacing: { before: gap } }));

  const small = { color: "FFFFFF", size: 17 };
  const codeWidth = FOOTER.qr + 12;
  const textWidth = width - codeWidth * codes.length;
  // Contacts on the left, links and the page number in a second column.
  const right = [
    ...links.map((link) => new ExternalHyperlink({ link: link.url, children: [new TextRun({ text: link.text, ...small })] })),
    new TextRun({ children: ["Page ", PageNumber.CURRENT, " of ", PageNumber.TOTAL_PAGES], ...small }),
  ];
  const footLines = Array.from({ length: Math.max(contacts.length, right.length) }, (_, index) => new Paragraph({
    children: [new TextRun({ text: `${contacts[index] ?? ""}\t`, ...small }), ...(right[index] ? [right[index]] : [])],
    tabStops: [{ type: TabStopType.LEFT, position: twips(150) }],
    spacing: { line: 252 },
  }));
  const cell = (points: number, children: Paragraph[]) =>
    new TableCell({ width: { size: twips(points), type: WidthType.DXA }, margins: { top: 0, bottom: 0, left: 0, right: 0 }, verticalAlign: VerticalAlign.CENTER, children });
  const footerTable = () => new Table({
    width: { size: twips(width), type: WidthType.DXA },
    columnWidths: [textWidth, ...codes.map(() => codeWidth)].map(twips),
    layout: TableLayoutType.FIXED,
    borders: NO_BORDERS,
    rows: [new TableRow({
      height: { value: twips(FOOTER.height - 12), rule: HeightRule.EXACT },
      children: [
        cell(textWidth, [
          ...(details.motto ? [new Paragraph({ children: runs(details.motto, { bold: true, color: hex(COLOURS.flame), size: 22 }), spacing: { after: 80 } })] : []),
          ...footLines,
        ]),
        ...codes.map((code, index) => cell(codeWidth, [
          new Paragraph({ alignment: AlignmentType.RIGHT, spacing: { line: 240, lineRule: LineRuleType.AUTO }, children: [new ImageRun({ type: "png", data: pictures[index], transformation: { width: pixels(FOOTER.qr), height: pixels(FOOTER.qr) }, altText: { name: code.label, title: code.label, description: `QR code: ${code.url}` } })] }),
          new Paragraph({ alignment: AlignmentType.CENTER, indent: { left: twips(12) }, spacing: { before: 40, line: 240 }, children: [new TextRun({ text: code.label, bold: true, color: "FFFFFF", size: 15 })] }),
        ])),
      ],
    })],
  });
  const footer = () => new Footer({
    children: [
      new Paragraph({ children: [fullWidth(band, FOOTER.height, PAGE.height - FOOTER.height, "Blue band")], spacing: { line: 20, lineRule: LineRuleType.EXACT } }),
      footerTable(),
      new Paragraph({ children: [], spacing: { line: 20, lineRule: LineRuleType.EXACT } }),
    ],
  });

  return Packer.toBlob(new Document({
    title: letter.subject || "Letter",
    creator: "Young Builders Foundation International",
    // The font travels in the file, because few computers have it. Google Docs has its own copy.
    fonts: [{ name: "Archivo", data: font as never }],
    styles: { default: { document: { run: { font: "Archivo", size: size * 2, color: hex(COLOURS.ink) }, paragraph: { spacing: { line: 312 } } } } },
    sections: [{
      properties: {
        titlePage: true,
        page: {
          size: { width: twips(PAGE.width), height: twips(PAGE.height) },
          margin: { top: twips(PAGE.margin), bottom: twips(FOOTER.height + 26), left: twips(PAGE.margin), right: twips(PAGE.margin), header: 0, footer: 0 },
        },
      },
      headers: {
        // The empty line below the picture pushes the letter down on the first page only.
        first: new Header({ children: [new Paragraph({ children: [fullWidth(header, HEADER.height, 0, "Young Builders Foundation International")], spacing: { line: twips(HEADER.height + 8), lineRule: LineRuleType.EXACT } })] }),
        default: new Header({ children: [new Paragraph({ children: [] })] }),
      },
      footers: { first: footer(), default: footer() },
      children: content,
    }],
  }));
}
