import { serve } from "https://deno.land/std@0.190.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface TagEmailRequest {
  to: string;
  name: string;
  role: string;
  participantCode: string;
  programTitle: string;
  programImageUrl?: string | null;
  photoUrl?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  location?: string | null;
  email?: string;
  phone?: string;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
    if (!RESEND_API_KEY) throw new Error("RESEND_API_KEY is not configured");

    const body: TagEmailRequest = await req.json();
    const required = ["to", "name", "participantCode", "programTitle"] as const;
    for (const key of required) {
      if (!body[key] || typeof body[key] !== "string") {
        return new Response(JSON.stringify({ error: `Missing field: ${key}` }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    const esc = (s?: string | null) =>
      (s ?? "").replace(/[<>&"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" }[c] as string));

    const role = esc(body.role || "Participant");
    const dates = body.startDate
      ? `${esc(body.startDate)}${body.endDate ? ` – ${esc(body.endDate)}` : ""}`
      : "";

    const html = `<!DOCTYPE html><html><body style="margin:0;padding:32px 16px;background:#f1f5f9;font-family:Segoe UI,Arial,sans-serif;">
  <div style="max-width:420px;margin:0 auto;border-radius:24px;overflow:hidden;background:#020617;color:#fff;box-shadow:0 20px 45px rgba(2,6,23,.35);">
    ${body.programImageUrl ? `<div style="background-image:linear-gradient(rgba(2,6,23,.82),rgba(2,6,23,.94)),url('${esc(body.programImageUrl)}');background-size:cover;background-position:center;padding:28px 24px;">` : `<div style="background:#020617;padding:28px 24px;">`}
      <div style="display:flex;justify-content:space-between;">
        <span style="font-size:11px;letter-spacing:4px;color:#fcd34d;font-weight:700;">YBFI</span>
      </div>
      <p style="margin:8px 0 0;text-align:center;font-size:13px;letter-spacing:2px;text-transform:uppercase;color:rgba(255,255,255,.8);">${esc(body.programTitle)}</p>
      <p style="margin:12px 0 0;text-align:center;">
        <span style="display:inline-block;border:1px solid rgba(252,211,77,.5);background:rgba(252,211,77,.15);color:#fde68a;border-radius:999px;padding:6px 14px;font-size:10px;letter-spacing:2px;text-transform:uppercase;font-weight:700;">${role}</span>
      </p>
      ${body.photoUrl ? `<p style="text-align:center;margin:18px 0 0;"><img src="${esc(body.photoUrl)}" width="120" height="120" style="border-radius:50%;object-fit:cover;border:3px solid #fcd34d;" /></p>` : ""}
      <h1 style="margin:16px 0 0;text-align:center;font-size:26px;">${esc(body.name)}</h1>
      <div style="margin:18px 0 0;font-size:13px;color:rgba(255,255,255,.85);line-height:1.8;">
        ${body.email ? `<div>✉️ ${esc(body.email)}</div>` : ""}
        ${body.phone ? `<div>📞 ${esc(body.phone)}</div>` : ""}
        ${dates ? `<div>📅 ${dates}</div>` : ""}
        ${body.location ? `<div>📍 ${esc(body.location)}</div>` : ""}
      </div>
      <div style="margin:22px 0 0;border:1px solid rgba(255,255,255,.15);background:rgba(255,255,255,.1);border-radius:16px;padding:14px;text-align:center;">
        <div style="font-size:9px;letter-spacing:3px;color:#fcd34d;text-transform:uppercase;font-weight:700;">Participant ID</div>
        <div style="margin-top:6px;font-family:monospace;font-size:20px;letter-spacing:3px;font-weight:700;">${esc(body.participantCode)}</div>
      </div>
    </div>
    <div style="background:linear-gradient(90deg,#fbbf24,#7dd3fc);padding:10px;text-align:center;font-size:9px;letter-spacing:2px;text-transform:uppercase;color:#0f172a;font-weight:700;">Young Builders Foundation Intl.</div>
  </div>
  <p style="max-width:420px;margin:20px auto 0;text-align:center;color:#475569;font-size:13px;">Your tag has been approved. You can also view and download it from your dashboard on the platform.</p>
</body></html>`;

    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: "YBFI <onboarding@resend.dev>",
        to: [body.to],
        subject: `Your ${body.programTitle} tag — ${body.participantCode}`,
        html,
      }),
    });

    const result = await response.text();
    if (!response.ok) {
      console.error("Resend error:", response.status, result);
      return new Response(JSON.stringify({ error: "Email send failed", details: result }), {
        status: response.status,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ success: true }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("send-participant-tag error:", error);
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
