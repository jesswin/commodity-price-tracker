import "server-only";

/**
 * Sends email through Resend's HTTP API (https://resend.com/docs/api-reference/emails/send-email).
 * Needs RESEND_API_KEY and ALERTS_FROM_EMAIL (a sender on a domain verified in Resend), both server-only.
 * Without them, development logs the email to the console (so the flow can be tried locally)
 * and production reports email as switched off.
 */

export type Mail = { to: string; subject: string; html: string; text: string; unsubscribeUrl?: string };
export type SendResult = { ok: true; id: string | null; logged?: boolean } | { ok: false; error: string };

export const emailConfigured = () => !!process.env.RESEND_API_KEY && !!process.env.ALERTS_FROM_EMAIL;
/** Whether the alert form should be offered at all. */
export const alertsAvailable = () => emailConfigured() || process.env.NODE_ENV !== "production";

export async function sendEmail(mail: Mail): Promise<SendResult> {
  if (!emailConfigured()) {
    if (process.env.NODE_ENV === "production") return { ok: false, error: "Email is not configured" };
    console.info(`\n[email:dev] to=${mail.to}\nsubject: ${mail.subject}\n${mail.text}\n`);
    return { ok: true, id: null, logged: true };
  }
  const headers: Record<string, string> = {};
  if (mail.unsubscribeUrl) {
    // RFC 8058 one-click unsubscribe: mail clients POST to this URL.
    headers["List-Unsubscribe"] = `<${mail.unsubscribeUrl}>`;
    headers["List-Unsubscribe-Post"] = "List-Unsubscribe=One-Click";
  }
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from: process.env.ALERTS_FROM_EMAIL, to: [mail.to], subject: mail.subject, html: mail.html, text: mail.text, headers }),
        signal: AbortSignal.timeout(15_000),
      });
      if (res.ok) return { ok: true, id: ((await res.json()) as { id?: string }).id ?? null };
      // 4xx other than rate limiting won't get better on retry.
      if (res.status !== 429 && res.status < 500) return { ok: false, error: `Resend ${res.status}: ${(await res.text()).slice(0, 200)}` };
    } catch (err) {
      if (attempt === 3) return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
    await new Promise((r) => setTimeout(r, 1000 * 2 ** attempt));
  }
  return { ok: false, error: "Resend: gave up after retries" };
}

const ESC: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ESC[c]);

/** A plain, readable email: heading, paragraphs, an optional button and a footer link. */
export function renderMail({ title, paragraphs, items, button, footer }: {
  title: string; paragraphs: string[]; items?: { text: string; href: string }[];
  button?: { label: string; href: string }; footer?: { label: string; href: string };
}): { html: string; text: string } {
  const p = (s: string) => `<p style="margin:0 0 12px;font-size:15px;line-height:1.5;color:#1c1917">${escapeHtml(s)}</p>`;
  const html = `<!doctype html><html><body style="margin:0;padding:24px;background:#f7f5f2;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif">
<div style="max-width:520px;margin:0 auto;background:#fff;border:1px solid #e7e5e4;border-radius:12px;padding:24px">
<h1 style="margin:0 0 16px;font-size:20px;color:#1c1917">${escapeHtml(title)}</h1>
${paragraphs.map(p).join("")}
${items?.length ? `<ul style="padding-left:18px;margin:0 0 16px">${items.map((i) => `<li style="margin:0 0 8px;font-size:15px;line-height:1.5"><a href="${escapeHtml(i.href)}" style="color:#c2410c">${escapeHtml(i.text)}</a></li>`).join("")}</ul>` : ""}
${button ? `<p style="margin:20px 0"><a href="${escapeHtml(button.href)}" style="display:inline-block;background:#1c1917;color:#fff;text-decoration:none;padding:10px 16px;border-radius:8px;font-weight:600">${escapeHtml(button.label)}</a></p>` : ""}
${footer ? `<p style="margin:24px 0 0;font-size:12px;color:#78716c"><a href="${escapeHtml(footer.href)}" style="color:#78716c">${escapeHtml(footer.label)}</a></p>` : ""}
</div></body></html>`;
  const text = [title, "", ...paragraphs, ...(items ?? []).flatMap((i) => [`- ${i.text}`, `  ${i.href}`]), ...(button ? ["", `${button.label}: ${button.href}`] : []), ...(footer ? ["", `${footer.label}: ${footer.href}`] : [])].join("\n");
  return { html, text };
}
