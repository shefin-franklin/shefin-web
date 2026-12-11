const entities: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
}

const escape = (value: string) => value.replace(/[&<>"']/g, (char) => entities[char]!)

/** Inline styles and a plain-text version keep account mail readable across clients. */
export function template(subject: string, body: string, link?: { url: string; label: string }) {
  const action = link && /^https?:\/\//i.test(link.url) ? link : undefined
  const paragraphs = body
    .trim()
    .split(/\r?\n\s*\r?\n/)
    .map(
      (paragraph) =>
        '<p style="margin:0 0 16px">' + escape(paragraph).replace(/\r?\n/g, '<br>') + '</p>',
    )
    .join('')
  return {
    subject,
    text: action ? body + '\n\n' + action.label + ': ' + action.url : body,
    html: `<!doctype html>
<html lang="en">
<body style="margin:0;background:#f3f4f6;color:#171717;font:16px/1.6 Arial,sans-serif">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f3f4f6">
<tr><td align="center" style="padding:28px 14px">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;border:1px solid #e5e7eb;border-radius:12px;background:#fff">
<tr><td style="padding:18px 24px;border-bottom:1px solid #e5e7eb;font-weight:bold">Shefin.dev</td></tr>
<tr><td style="padding:24px">
<h1 style="margin:0 0 16px;font-size:24px;line-height:1.25">${escape(subject)}</h1>
${paragraphs}
${action ? `<p style="margin:20px 0 0"><a style="display:inline-block;padding:11px 16px;border-radius:6px;background:#171717;color:#fff;text-decoration:none;font-weight:bold" href="${escape(action.url)}">${escape(action.label)}</a></p>` : ''}
</td></tr>
<tr><td style="padding:14px 24px;border-top:1px solid #e5e7eb;color:#525252;font-size:13px">Shefin.dev · Portfolio and journal</td></tr>
</table>
</td></tr></table>
</body></html>`,
  }
}
