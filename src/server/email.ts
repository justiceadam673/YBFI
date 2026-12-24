import "server-only";
import { createTransport } from "nodemailer";
import type { Decision } from "@/lib/habits";
import { formatDayRange } from "@/lib/dates";
import { MINISTRY_LOGO, MINISTRY_NAME, ministryLinks } from "@/lib/ministry";
import { personalise } from "@/lib/outreach";
import { FLAME, INK, WHITE } from "@/lib/tagArt";
import { tagArtFor } from "@/lib/tagDesigns";

const esc = (value: unknown) =>
  String(value ?? "").replace(/[<>&"']/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&#39;" })[c]!);

export const siteUrl = () =>
  (process.env.SITE_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL && `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`) ||
    "http://localhost:3000").replace(/\/$/, "");

const absolute = (url?: string | null) => (url ? new URL(url, siteUrl()).toString() : null);

// Gmail comes first: Resend only reaches members once a domain is verified there.
const gmail = () => {
  const user = process.env.GMAIL_USER?.trim();
  // Google shows app passwords in groups of four with spaces.
  const pass = process.env.GMAIL_APP_PASSWORD?.replace(/\s/g, "");
  return user && pass ? { user, pass } : null;
};

export const emailConfigured = () => Boolean(gmail() || process.env.RESEND_API_KEY);

export const gmailConfigured = () => Boolean(gmail());

/** One open connection to Gmail for sending many emails in a row. Errors are passed on as Gmail gave them. */
export function openGmail() {
  const account = gmail();
  if (!account) throw new Error("Email is not set up yet.");
  const transport = createTransport({
    host: "smtp.gmail.com", port: 465, secure: true, auth: account, pool: true, maxConnections: 1,
    connectionTimeout: 10_000, socketTimeout: 20_000,
  });
  return {
    send: (to: string, message: { subject: string; html: string; text: string; headers?: Record<string, string> }) =>
      transport.sendMail({ from: { name: "YBFI", address: account.user }, to: { name: "", address: to }, ...message }),
    close: () => transport.close(),
  };
}

export async function sendEmail(to: string, message: { subject: string; html: string }) {
  const subject = message.subject.replace(/[\r\n]+/g, " ");
  const account = gmail();
  if (account) {
    try {
      await createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth: account, connectionTimeout: 10_000, socketTimeout: 20_000 })
        .sendMail({ from: { name: "YBFI", address: account.user }, to: { name: "", address: to }, subject, html: message.html });
      return;
    } catch (error) {
      console.error("Gmail refused an email", error);
      throw new Error("The email service refused this message.");
    }
  }
  if (!process.env.RESEND_API_KEY) throw new Error("Email is not set up yet.");
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: process.env.EMAIL_FROM || "YBFI <onboarding@resend.dev>", to: [to], subject, html: message.html }),
  });
  if (!response.ok) {
    console.error("Resend refused an email", response.status, await response.text());
    throw new Error("The email service refused this message.");
  }
}

const button = (href: string, label: string) =>
  `<p style="margin:24px 0;"><a href="${esc(href)}" style="display:inline-block;background:#2459d6;color:#fff;padding:14px 28px;border-radius:8px;text-decoration:none;font-weight:600;">${esc(label)}</a></p>`;

function layout(title: string, body: string, width = 600, footer = "") {
  return `<!DOCTYPE html><html><body style="margin:0;padding:32px 16px;background:#f1f5f9;font-family:'Segoe UI',Arial,sans-serif;color:#475569;line-height:1.6;">
<div style="max-width:${width}px;margin:0 auto;background:#fff;border-radius:16px;overflow:hidden;">
<div style="background:#0f172a;padding:28px 32px;"><div style="color:#fcd34d;font-size:12px;letter-spacing:3px;font-weight:700;">YBFI</div><h1 style="margin:8px 0 0;color:#fff;font-size:24px;">${esc(title)}</h1></div>
<div style="padding:32px;">${body}</div>
<div style="padding:20px 32px;background:#f8fafc;color:#94a3b8;font-size:12px;text-align:center;">Young Builders Foundation International${footer}</div>
</div></body></html>`;
}

export const welcomeEmail = (name: string) => ({
  subject: "Welcome to YBFI - Young Builders Foundation International!",
  html: layout("Welcome to YBFI!", `<p>Hello ${esc(name)},</p>
<p>We're thrilled to have you join our community of believers. At YBFI, we're committed to building believers through the Word of Faith and the Release of the Supernatural.</p>
<p>Explore messages, books, prayer requests and GospelBuddy to help you grow in faith.</p>${button(siteUrl(), "Visit YBFI")}`),
});

export const resetEmail = (name: string, token: string) => ({
  subject: "Set a new YBFI password",
  html: layout("Set a new password", `<p>Hello ${esc(name)},</p><p>Use this button to choose a new password. It works once and expires in one hour.</p>
${button(`${siteUrl()}/reset-password?token=${token}`, "Choose a new password")}<p>If you didn't ask for this, you can ignore this email.</p>`),
});

export const removalEmail = (name: string, program: string, code: string) => ({
  subject: `Your ${program} registration was removed`,
  html: layout("Registration removed", `<p>Hello ${esc(name)},</p><p>Your registration for ${esc(program)} (tag ${esc(code)}) has been removed by an admin, and your tag is no longer available. You are welcome to register again on the platform.</p>${button(`${siteUrl()}/registration`, "See programs")}`),
});

export const reminderEmail = (name: string, program: { title: string; start_date: string; location?: string | null }) => ({
  subject: `Reminder: ${program.title} is coming up!`,
  html: layout("Program reminder", `<p>Hello ${esc(name)},</p><p>You are registered for an upcoming program:</p>
<div style="background:#f1f5f9;border-left:4px solid #2459d6;padding:16px;"><strong style="color:#0f172a;">${esc(program.title)}</strong><br>
Starts ${esc(new Date(`${program.start_date}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric", timeZone: "UTC" }))}${program.location ? `<br>${esc(program.location)}` : ""}</div>
<p>We look forward to seeing you there!</p>`),
});

export function registrationReportEmail(title: string, rows: any[]) {
  const cell = 'style="border:1px solid #e2e8f0;padding:8px;text-align:left;"';
  const head = ["Name", "Email", "Phone", "Gender", "Denomination", "Special request", "Date"];
  const body = rows.map((r) => `<tr>${[r.name, r.email, r.phone, r.gender, r.denomination || "-", r.special_request || "-", String(r.created_at).slice(0, 10)]
    .map((value) => `<td ${cell}>${esc(value)}</td>`).join("")}</tr>`).join("");
  return {
    subject: `Registration report: ${title}`,
    html: layout(`${title}: ${rows.length} registered`, `<table style="width:100%;border-collapse:collapse;font-size:13px;"><thead><tr>${head.map((h) => `<th ${cell}>${h}</th>`).join("")}</tr></thead><tbody>${body || `<tr><td colspan="7" ${cell}>No registrations yet.</td></tr>`}</tbody></table>`, 840),
  };
}

/** Text typed by an admin as safe HTML: blank lines make paragraphs and web addresses become links. */
const paragraphs = (text: string) =>
  text.trim().split(/\n\s*\n/).map((part) => {
    const html = part.split(/(https?:\/\/[^\s<>"]*[^\s<>".,;:!?)])/)
      .map((piece, index) => (index % 2 ? `<a href="${esc(piece)}" style="color:#1023d5;">${esc(piece)}</a>` : esc(piece)))
      .join("");
    return `<p style="margin:0 0 16px;overflow-wrap:anywhere;">${html.replace(/\n/g, "<br>")}</p>`;
  }).join("");

/** Tells the ministry that something is waiting on an admin page. */
export const alertEmail = ({ title, lines, path }: { title: string; lines: string[]; path: string }) => ({
  subject: `YBFI: ${title}`,
  html: layout(title, `${lines.filter(Boolean).map(paragraphs).join("")}${button(`${siteUrl()}${path}`, "Open it on YBFI")}`),
});

export const answerEmail = (name: string, question: string, answer: string) => ({
  subject: "Your question to YBFI has an answer",
  html: layout("Your question has an answer", `<p>Hello ${esc(name)},</p><p>You asked:</p>
<div style="background:#f1f5f9;border-left:4px solid #2459d6;padding:16px 16px 0;margin-bottom:24px;">${paragraphs(question)}</div>${paragraphs(answer)}`),
});

/** Everyone in the Corner is addressed as a billionaire. */
const greeting = (name: string) => `<p>Hello Billionaire ${esc(name)},</p>`;

export const cornerEmail = (name: string) => ({
  subject: "Welcome to Billionaire's Corner",
  html: layout("You are approved", `${greeting(name)}<p>Your YBFI leaders have approved you for Billionaire's Corner. Open it to read the rules and sign your commitment for the year.</p>${button(`${siteUrl()}/billionaires-corner`, "Open Billionaire's Corner")}`),
});

const DECIDED: Record<Decision, string> = {
  cleared: "Your missed day is restored. What you recorded that day is kept, and your streak goes on as it was.",
  restored: "Your streak is back as it was.",
  reset: "Your streak starts again from zero.",
};

export const dayOpenEmail = (name: string, decision: Decision) => ({
  subject: "Your day is open in Billionaire's Corner",
  html: layout("Your day is open", `${greeting(name)}<p>Your reason has been read. ${DECIDED[decision]} Your day is open now, and it closes at midnight.</p>${button(`${siteUrl()}/billionaires-corner`, "Start today")}`),
});

export const cornerMessageEmail = (name: string, from: string, body: string) => ({
  subject: `${from} wrote to you in Billionaire's Corner`,
  html: layout("A message for you", `${greeting(name)}${paragraphs(body)}<p>${esc(from)}</p>${button(`${siteUrl()}/billionaires-corner/from-your-leaders`, "Open it in the Corner")}`),
});

export const accountDeletedEmail = (name: string) => ({
  subject: "Your YBFI account was deleted",
  html: layout("Account deleted", `<p>Hello ${esc(name)},</p><p>Your YBFI account and what you wrote and recorded with it are deleted. This can't be undone. You are welcome to join again at any time.</p>`),
});

/** An email an admin wrote to many people. `personId` makes the link that stops these emails. */
export function mailingEmail(mailing: { subject: string; body: string }, name: string | null, personId: string | null) {
  const subject = personalise(mailing.subject, name).replace(/[\r\n]+/g, " ");
  const body = personalise(mailing.body, name);
  const stop = `${siteUrl()}/unsubscribe/${personId ?? "test"}`;
  const headers: Record<string, string> = personId
    ? { "List-Unsubscribe": `<${siteUrl()}/api/unsubscribe/${personId}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" }
    : {};
  return {
    subject,
    html: layout(subject, paragraphs(body), 600, `<br>Don't want these emails? <a href="${esc(stop)}" style="color:#475569;">Stop them here</a>.`),
    text: `${body.trim()}\n\nYoung Builders Foundation International\nStop these emails: ${stop}`,
    headers,
  };
}

export function tagEmail(r: any, program: any) {
  const photo = absolute(r.photo_url);
  // The colours of the tag on the site. Email programs can't draw its artwork.
  const { base, onBase, accent, onAccent } = r.is_coordinator
    ? { base: INK, onBase: WHITE, accent: FLAME, onAccent: INK }
    : tagArtFor(r.participant_code, r.tag_design).palette;
  const line = (value?: string | null) => (value ? `<div>${esc(value)}</div>` : "");
  return {
    subject: `Your ${program.title} tag: ${r.participant_code}`,
    html: `<!DOCTYPE html><html><body style="margin:0;padding:32px 16px;background:#eef2f9;font-family:Archivo,'Segoe UI',Arial,sans-serif;">
<div style="max-width:380px;margin:0 auto;border-radius:28px;overflow:hidden;background:${base};color:${onBase};">
<table role="presentation" style="border-collapse:collapse;color:${onBase};"><tr><td style="padding:24px 0 0 28px;"><img src="${esc(absolute(MINISTRY_LOGO))}" width="44" height="44" alt="" style="display:block;border-radius:12px;"></td><td style="padding:24px 28px 0 12px;font-size:14px;font-weight:800;line-height:1.25;">${MINISTRY_NAME}</td></tr></table>
${photo ? `<div style="padding:24px 28px 0;"><img src="${esc(photo)}" width="140" height="140" alt="" style="display:block;border-radius:32px;object-fit:cover;"></div>` : ""}
<div style="padding:24px 28px;"><h1 style="margin:0;font-size:34px;line-height:1.05;">${esc(r.name)}</h1><div style="margin-top:8px;font-size:16px;font-weight:700;">${esc(r.role || "Participant")}</div></div>
${r.is_coordinator ? `<div style="background:${accent};color:${onAccent};padding:14px 28px 0;font-size:30px;font-weight:900;">COORDINATOR</div>` : ""}
<div style="background:${accent};color:${onAccent};padding:18px 28px;font-size:14px;line-height:1.6;">
<strong style="font-size:21px;line-height:1.2;">${esc(program.title)}</strong>
${line(program.start_date && formatDayRange(program.start_date, program.end_date))}${line(program.location)}</div>
<div style="padding:22px 28px 28px;font-size:13px;line-height:1.7;">
<div style="margin-bottom:18px;background:#ffffff;color:#0a0d24;border-radius:16px;padding:14px 16px;"><div style="font-size:12px;">${r.is_coordinator ? "Coordinator" : "Participant"} ID</div><div style="font-size:24px;font-weight:800;letter-spacing:1px;">${esc(r.participant_code)}</div></div>
${ministryLinks.map((link) => `<div>${link.label}: <strong>${esc(link.handle)}</strong></div>`).join("")}
</div></div>
<p style="max-width:380px;margin:20px auto 0;text-align:center;color:#475569;font-size:14px;">Your tag is approved. See it with its full design, and download it, on <a href="${siteUrl()}/registration" style="color:#1023d5;">the YBFI site</a>.</p>
</body></html>`,
  };
}
