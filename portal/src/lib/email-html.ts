/**
 * Turns a plain-text email (as HR writes the templates) into an HTML email in the portal's
 * own look: the DU logo on white, a white card with a thin border on the light grey page,
 * teal buttons for links, and "Label: value" lines as a small table. Colours are the THEME.md
 * tokens. Layout uses tables and inline styles, because that is what mail apps render.
 * The plain text goes out alongside it for mail apps that don't show HTML.
 */

const C = {
  teal: "#008080",
  tealDark: "#006666",
  tint: "#E6F2F2",
  ink: "#111827",
  muted: "#5B6472",
  line: "#E3E6EB",
  hairline: "#EEF0F3",
  off: "#F7F8FA",
};
const FONT = "Inter, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
const URL_RE = /https?:\/\/[^\s<>"]+[^\s<>".,;:!?)]/g;

function esc(text: string) {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** Escapes text and turns any address in it into a teal link. */
function inline(text: string) {
  let out = "";
  let last = 0;
  for (const m of text.matchAll(URL_RE)) {
    out += esc(text.slice(last, m.index));
    out += `<a href="${esc(m[0])}" style="color:${C.teal};text-decoration:underline;word-break:break-all">${esc(m[0])}</a>`;
    last = m.index + m[0].length;
  }
  return out + esc(text.slice(last));
}

/** The words on a button, from where the link goes. */
function buttonLabel(url: string) {
  if (/messages/.test(url)) return "Read and reply";
  if (/availability/.test(url)) return "Mark my availability";
  if (/meeting-time/.test(url)) return "Confirm the time";
  if (url.includes("/verify")) return "Verify my email";
  if (url.includes("/reset")) return "Choose a new password";
  if (url.includes("/x/")) return "Open my secure link";
  if (url.includes("/panel")) return "Open the panel";
  if (url.includes("/review")) return "Open my reviews";
  if (url.includes("/board")) return "Open the Board pack";
  if (url.includes("/me/apply")) return "Finish my application";
  if (/\/me\b/.test(url)) return "Open my dashboard";
  return "Open the portal";
}

function button(url: string) {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:4px 0 20px"><tr><td style="background:${C.teal};border-radius:4px">
<a href="${esc(url)}" style="display:inline-block;padding:11px 20px;font-family:${FONT};font-size:15px;font-weight:600;line-height:20px;color:#ffffff;text-decoration:none;border-radius:4px">${esc(buttonLabel(url))}</a>
</td></tr></table>`;
}

const P = `margin:0 0 16px;font-family:${FONT};font-size:15px;line-height:24px;color:${C.ink}`;

function paragraph(block: string, isLast: boolean) {
  const lines = block.split("\n").map((l) => l.trim()).filter(Boolean);
  if (!lines.length) return "";

  // A link on its own line becomes a button.
  if (lines.length === 1 && /^https?:\/\/\S+$/.test(lines[0])) return button(lines[0]);

  // "Some text: https://..." becomes the text followed by a button.
  const trailing = lines.length === 1 ? /^(.*\S)\s*:?\s+(https?:\/\/\S+)$/.exec(lines[0]) : null;
  if (trailing && !trailing[1].includes("http")) return `<p style="${P}">${inline(trailing[1].replace(/:$/, ""))}.</p>${button(trailing[2])}`;

  // Two or more "Label: value" lines become a details table.
  const pairs = lines.map((l) => /^([A-Z][A-Za-z ,'()]{1,40}):\s+(.+)$/.exec(l));
  if (lines.length >= 2 && pairs.every(Boolean)) {
    const rows = pairs
      .map(
        (m) => `<tr>
<td style="padding:8px 12px;border-top:1px solid ${C.hairline};font-family:${FONT};font-size:13px;line-height:20px;color:${C.muted};white-space:nowrap;vertical-align:top">${esc(m![1])}</td>
<td style="padding:8px 12px;border-top:1px solid ${C.hairline};font-family:${FONT};font-size:15px;line-height:20px;color:${C.ink};font-weight:600">${inline(m![2])}</td>
</tr>`,
      )
      .join("");
    return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:0 0 20px;border:1px solid ${C.line};border-radius:6px;border-collapse:separate;background:${C.off}">${rows.replace(`border-top:1px solid ${C.hairline};`, "").replace(`border-top:1px solid ${C.hairline};`, "")}</table>`;
  }

  // The sign-off ("DU Human Resources") is quieter.
  const style = isLast && lines.length === 1 && lines[0].length < 40 ? `${P};color:${C.muted};margin:8px 0 0` : P;
  return `<p style="${style}">${lines.map(inline).join("<br>")}</p>`;
}

export function emailHtml({ subject, body, logoUrl, siteUrl }: { subject: string; body: string; logoUrl: string; siteUrl: string }) {
  const blocks = body.replace(/\r\n/g, "\n").split(/\n\s*\n/).filter((b) => b.trim());
  const content = blocks.map((b, i) => paragraph(b, i === blocks.length - 1)).join("\n");
  const site = siteUrl.replace(/^https?:\/\//, "").replace(/\/$/, "");
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${esc(subject)}</title>
</head>
<body style="margin:0;padding:0;background:${C.off}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(subject)}</div>
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background:${C.off}">
<tr><td align="center" style="padding:32px 16px">
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="max-width:600px">
<tr><td style="padding:0 4px 16px">
<a href="${esc(siteUrl)}" style="text-decoration:none"><img src="${esc(logoUrl)}" width="138" height="48" alt="Daanish University" style="display:block;border:0;height:48px;width:auto"></a>
</td></tr>
<tr><td style="background:#ffffff;border:1px solid ${C.line};border-top:3px solid ${C.teal};border-radius:6px;padding:28px 28px 24px">
<h1 style="margin:0 0 20px;font-family:${FONT};font-size:20px;line-height:28px;font-weight:600;color:${C.ink}">${esc(subject)}</h1>
${content}
</td></tr>
<tr><td style="padding:20px 4px 0;font-family:${FONT};font-size:13px;line-height:20px;color:${C.muted}">
Daanish University, Human Resources<br>
<a href="${esc(siteUrl)}" style="color:${C.tealDark};text-decoration:none">${esc(site)}</a> · This is an automatic email from the DU Job Portal.
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}
