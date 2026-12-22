/** Finds email addresses and phone numbers in whatever an admin pastes or uploads. */
export type Channel = "email" | "whatsapp";

export interface Contact {
  name: string | null;
  /** A lower-case email address, or a phone number as digits with the country code. */
  to: string;
}

export interface Found {
  contacts: Contact[];
  /** Lines that hold no address or number we could use. */
  unread: string[];
}

const EMAIL = /[a-z0-9._%+'-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}/gi;
// Nigerian numbers first, in any of the ways people write them, then numbers of other countries.
const PHONE = /(?<![\d+])(?:(?:\+|00)?234[\s-]*(?:\(?0\)?)?[\s-]*|0)?[789][01](?:[\s.-]?\d){8}(?!\d)|(?<!\d)\+\d(?:[\s().-]*\d){7,14}(?!\d)|(?<![\d+])\d{11,15}(?!\d)/g;

const NAME_COLUMN = /^(full ?names?|names?|display name|contact name|fn)$/i;
const FIRST_NAME = /^(first|given) ?name$/i;
const LAST_NAME = /^(last|family) ?name$|^surname$/i;
const PHONE_COLUMN = /phone|mobile|whats ?app|telephone|^tel\b|^gsm/i;

/** A phone number as WhatsApp wants it: digits with the country code. Numbers without one are read as Nigerian. */
export function toPhone(value: string): string | null {
  const plus = value.trim().startsWith("+");
  let digits = value.replace(/\D/g, "").replace(/^00/, "");
  if (!plus && /^0?[789][01]\d{8}$/.test(digits)) digits = `234${digits.replace(/^0/, "")}`;
  digits = digits.replace(/^2340(?=\d{10}$)/, "234");
  if (digits.startsWith("234")) return /^234[789][01]\d{8}$/.test(digits) ? digits : null;
  return /^[1-9]\d{7,14}$/.test(digits) && (plus || digits.length >= 11) ? digits : null;
}

export const toEmail = (value?: string | null) => {
  const email = value?.trim().toLowerCase() ?? "";
  return email.length <= 200 && /^[a-z0-9._%+'-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(email) && !email.endsWith("@walkin.ybfi") ? email : null;
};

export const toAddress = (channel: Channel, value?: string | null) => (channel === "email" ? toEmail(value) : toPhone(value ?? ""));

/** A stored number as people read it. */
export const showAddress = (channel: Channel, to: string) =>
  channel === "email" ? to : to.startsWith("234") ? `+234 ${to.slice(3, 6)} ${to.slice(6, 9)} ${to.slice(9)}` : `+${to}`;

/** Keeps the first of each address, and a name when any copy has one. */
export function withoutRepeats(contacts: Contact[]): Contact[] {
  const byAddress = new Map<string, Contact>();
  for (const contact of contacts) {
    const known = byAddress.get(contact.to);
    if (!known) byAddress.set(contact.to, contact);
    else if (!known.name && contact.name) byAddress.set(contact.to, { ...known, name: contact.name });
  }
  return [...byAddress.values()];
}

const cleanName = (value: string) => {
  const name = value.replace(/[<>()"\[\]:;|,]+/g, " ").replace(/^[\s\d.*•-]+|[\s-]+$/g, "").replace(/\s+/g, " ").trim();
  return /\p{L}/u.test(name) ? name.slice(0, 100) : null;
};

/** Splits pasted text or a CSV file into rows of cells, leaving commas inside quotes alone. */
export function toRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const endCell = () => {
    row.push(cell.trim());
    cell = "";
  };
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (text[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else quoted = false;
    } else if (c === '"' && !cell.trim()) quoted = true;
    else if (c === "," || c === ";" || c === "\t") endCell();
    else if (c === "\n" || c === "\r") {
      endCell();
      rows.push(row);
      row = [];
    } else cell += c;
  }
  // A stray quote mark would otherwise swallow the rest of the list.
  if (quoted && text.includes("\n")) return toRows(text.replace(/"/g, ""));
  endCell();
  rows.push(row);
  return rows.filter((cells) => cells.some(Boolean));
}

export function readContacts(rows: string[][], channel: Channel): Found {
  const pattern = channel === "email" ? EMAIL : PHONE;
  const find = (cell: string) => [...cell.matchAll(pattern)].map((match) => toAddress(channel, match[0])).filter((to): to is string => to !== null);

  const heads = rows[0] ?? [];
  const column = (test: RegExp) => heads.findIndex((cell) => test.test(cell));
  const full = column(NAME_COLUMN);
  const first = column(FIRST_NAME);
  const last = column(LAST_NAME);
  const phones = heads.flatMap((cell, index) => (PHONE_COLUMN.test(cell) ? [index] : []));
  const hasHeads = !heads.some((cell) => /\d{5}|@/.test(cell)) && (full >= 0 || first >= 0 || phones.length > 0 || heads.some((cell) => /e-?mail/i.test(cell)));

  const contacts: Contact[] = [];
  const unread: string[] = [];
  for (const row of hasHeads ? rows.slice(1) : rows) {
    // With a phone column, other long numbers such as an ID are left alone.
    const cells = hasHeads && channel === "whatsapp" && phones.length ? phones.map((index) => row[index] ?? "") : row;
    const found = [...new Set(cells.flatMap(find))];
    if (!found.length) {
      unread.push(row.filter(Boolean).join(", ").slice(0, 200));
      continue;
    }
    let name: string | null = null;
    if (hasHeads && (full >= 0 || first >= 0)) {
      name = cleanName(row[full] ?? "") ?? cleanName([row[first], row[last]].filter(Boolean).join(" "));
    } else if (found.length === 1) {
      for (const cell of row) name ??= cleanName(cell.replace(EMAIL, " ").replace(PHONE, " "));
    }
    contacts.push(...found.map((to) => ({ name, to })));
  }
  return { contacts: withoutRepeats(contacts), unread };
}

/** Contacts exported from a phone (.vcf) as rows of name, numbers and emails. */
export function vcardRows(text: string): string[][] {
  const lines = text.replace(/\r?\n[ \t]/g, "").split(/\r?\n/);
  const rows: string[][] = [];
  let row: string[] = [];
  for (const line of lines) {
    const colon = line.indexOf(":");
    if (colon < 0) continue;
    const key = line.slice(0, colon).split(";")[0].split(".").pop()!.toUpperCase();
    const value = line.slice(colon + 1).trim();
    if (key === "BEGIN") row = [""];
    else if (key === "FN") row[0] = value.replace(/\\,/g, ",");
    else if (key === "TEL" || key === "EMAIL") row.push(value.replace(/^tel:/i, ""));
    else if (key === "END" && row.length > 1) rows.push(row);
  }
  return rows.length ? [["Name", ...Array.from({ length: Math.max(...rows.map((r) => r.length)) - 1 }, () => "Phone or email")], ...rows] : [];
}
