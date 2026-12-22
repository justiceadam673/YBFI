import "server-only";
import { createTransport } from "nodemailer";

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

function layout(title: string, body: string, width = 600) {
  return `<!DOCTYPE html><html><body style="margin:0;padding:32px 16px;background:#f1f5f9;font-family:'Segoe UI',Arial,sans-serif;color:#475569;line-height:1.6;">
<div style="max-width:${width}px;margin:0 auto;background:#fff;border-radius:16px;overflow:hidden;">
<div style="background:#0f172a;padding:28px 32px;"><div style="color:#fcd34d;font-size:12px;letter-spacing:3px;font-weight:700;">YBFI</div><h1 style="margin:8px 0 0;color:#fff;font-size:24px;">${esc(title)}</h1></div>
<div style="padding:32px;">${body}</div>
<div style="padding:20px 32px;background:#f8fafc;color:#94a3b8;font-size:12px;text-align:center;">Young Builders Foundation International</div>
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

export function tagEmail(r: any, program: any) {
  const photo = absolute(r.photo_url);
  const line = (value?: string | null) => (value ? `<div>${esc(value)}</div>` : "");
  return {
    subject: `Your ${program.title} tag: ${r.participant_code}`,
    html: `<!DOCTYPE html><html><body style="margin:0;padding:32px 16px;background:#f1f5f9;font-family:'Segoe UI',Arial,sans-serif;">
<div style="max-width:420px;margin:0 auto;border-radius:24px;overflow:hidden;background:#020617;color:#fff;">
<div style="padding:28px 24px;text-align:center;">
<div style="font-size:11px;letter-spacing:4px;color:#fcd34d;font-weight:700;">YBFI</div>
<p style="margin:8px 0 0;font-size:13px;letter-spacing:2px;text-transform:uppercase;color:#cbd5e1;">${esc(program.title)}</p>
<p style="margin:12px 0 0;"><span style="display:inline-block;border:1px solid #fcd34d;color:#fde68a;border-radius:999px;padding:6px 14px;font-size:11px;letter-spacing:2px;text-transform:uppercase;font-weight:700;">${esc(r.role || "Participant")}</span></p>
${photo ? `<p style="margin:18px 0 0;"><img src="${esc(photo)}" width="120" height="120" alt="" style="border-radius:50%;object-fit:cover;border:3px solid #fcd34d;"></p>` : ""}
<h1 style="margin:16px 0 0;font-size:26px;">${esc(r.name)}</h1>
<div style="margin:18px 0 0;font-size:13px;color:#e2e8f0;line-height:1.8;">${line(r.email)}${line(r.phone)}${line([program.start_date, program.end_date].filter(Boolean).join(" to "))}${line(program.location)}</div>
<div style="margin:22px 0 0;border:1px solid #334155;background:#0f172a;border-radius:16px;padding:14px;"><div style="font-size:10px;letter-spacing:3px;color:#fcd34d;text-transform:uppercase;font-weight:700;">Participant ID</div><div style="margin-top:6px;font-family:monospace;font-size:20px;letter-spacing:3px;font-weight:700;">${esc(r.participant_code)}</div></div>
</div></div>
<p style="max-width:420px;margin:20px auto 0;text-align:center;color:#475569;font-size:13px;">Your tag has been approved. You can also view and download it on <a href="${siteUrl()}/registration">the platform</a>.</p>
</body></html>`,
  };
}
