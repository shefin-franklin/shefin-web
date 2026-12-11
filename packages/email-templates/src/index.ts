export function template(subject: string, body: string, link?: { url: string; label: string }) {
  const escape = (s: string) =>
    s.replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
    )
  return {
    subject,
    text: link ? body + '\n\n' + link.label + ': ' + link.url : body,
    html:
      '<main style="max-width:540px;margin:auto;font:16px/1.65 Arial;color:#101824"><p><b>Shefin.dev</b></p><h1>' +
      escape(subject) +
      '</h1><p>' +
      escape(body).replaceAll('\n', '<br>') +
      '</p>' +
      (link ? '<p><a href="' + escape(link.url) + '">' + escape(link.label) + '</a></p>' : '') +
      '</main>',
  }
}
