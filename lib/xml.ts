// Yüklenen Office dosyalarındaki etiketleri doğrusal sürede ayırır.
// Kapanmayan binlerce etiket, düzenli ifadeyle aranırsa sunucuyu kilitler.
export function elements(xml: string, tag: string) {
  const out: { attrs: string; body: string; from: number; to: number }[] = [];
  const open = "<" + tag,
    close = "</" + tag + ">";
  for (let at = xml.indexOf(open); at >= 0; at = xml.indexOf(open, at)) {
    const next = xml[at + open.length];
    if (next !== ">" && next !== "/" && !/\s/.test(next || "-")) {
      at += open.length;
      continue;
    }
    const start = xml.indexOf(">", at);
    if (start < 0) break;
    const attrs = xml.slice(at + open.length, start);
    if (attrs.endsWith("/")) {
      out.push({ attrs, body: "", from: at, to: start + 1 });
      at = start + 1;
      continue;
    }
    const end = xml.indexOf(close, start);
    if (end < 0) break;
    const to = end + close.length;
    out.push({ attrs, body: xml.slice(start + 1, end), from: at, to });
    at = to;
  }
  return out;
}
export function without(xml: string, tag: string) {
  let out = "",
    at = 0;
  for (const e of elements(xml, tag)) {
    out += xml.slice(at, e.from);
    at = e.to;
  }
  return out + xml.slice(at);
}
