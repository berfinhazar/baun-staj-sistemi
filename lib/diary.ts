import { excerpts, spread } from "./excerpts";
import { plain, type Run } from "./form";
import { nextDay, parseDate, work } from "./rules";
// Resmî defter sayfasındaki tarih, konu ve anlatımı okur. Model kullanmaz.
export type Sheet = { runs: Run[]; sure?: number; signed?: boolean };
export type Period = { start: string; end: string };
const show = (s: string) => s.split("-").reverse().join(".");
export const DATE = /(\d{1,2})\s*[.,/-]\s*(\d{1,2})\s*[.,/-]\s*(\d{4})/;
const NOTICE = /^(staj defteri ?,|mezun olan|\(?kase|\(?sayfa no)/;
// OCR'ın satır başına eklediği tırnak ve çizgiler atılır.
export const key = (s: string) => plain(s).replace(/^[^a-z0-9(]+/, "");
export const flat = (runs: Run[]) =>
  [...runs]
    .sort((a, b) => a.y - b.y || a.x - b.x)
    .map((r) => r.s)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
function page({ runs }: Sheet) {
  const label = runs.findLast((r) => /^tarih\b/.test(key(r.s)));
  const isDate = (s: string) => {
    const m = s.match(DATE);
    return m ? parseDate(m[1] + "." + m[2] + "." + m[3]) || "" : "";
  };
  const text = runs.filter((r) => !NOTICE.test(key(r.s)));
  if (!label || label.y < 420)
    return { date: isDate(flat(text)), topic: "", body: flat(text) };
  // Tarih ve konu, sayfanın altındaki tablonun sol hücresindedir.
  const cell = runs.filter(
    (r) => r.y > label.y - 6 && r.x < label.x + 258 && r.x > label.x - 12,
  );
  const topic = cell.filter(
    (r) =>
      r.y > label.y + 8 &&
      r.y < label.y + 62 &&
      !NOTICE.test(key(r.s)) &&
      !DATE.test(r.s) &&
      /[\p{L}\p{N}]{2}/u.test(r.s),
  );
  return {
    date: isDate(flat(cell.filter((r) => r.y < label.y + 8))),
    topic: flat(topic)
      .replace(/^.*?konu\s*:?\s*/i, "")
      .replace(/[^\p{L}\p{N}.)]+$/u, ""),
    body: flat(text.filter((r) => r.y < label.y - 14)),
  };
}
const wordsOf = (s: string) =>
  new Set(
    plain(s)
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length > 2),
  );
function same(a: Set<string>, b: Set<string>) {
  if (a.size < 8 || b.size < 8) return false;
  const both = [...a].filter((w) => b.has(w)).length;
  return both / (a.size + b.size - both) >= 0.85;
}
export function diary(sheets: Sheet[], period?: Period) {
  const scanned = sheets.some((s) => s.sure !== undefined);
  const source = scanned
    ? "Taranmış sayfalar yerel OCR ile okundu · Model kullanılmadı"
    : "PDF metninden alıntılar · Model kullanılmadı";
  const pages = sheets.map(page);
  const quality = sheets.flatMap((s, i) => [
    ...(s.sure !== undefined && s.sure < 65
      ? [i + 1 + ". sayfa güvenle okunamadı, elle kontrol edin."]
      : []),
    ...(s.signed === false
      ? [i + 1 + ". sayfada kaşe veya imza izi görünmüyor."]
      : []),
  ]);
  if (pages.filter((p) => p.date).length < Math.max(1, sheets.length / 2)) {
    const texts = sheets.map((s) => flat(s.runs));
    if (!texts.some((t) => t.length > 20))
      throw Error("Defterde okunabilir metin yok.");
    try {
      const r = excerpts(texts);
      return { ...r, source, flags: [...r.flags, ...quality] };
    } catch {
      return {
        pages: sheets.length,
        notes: spread(
          texts.flatMap((t, i) =>
            t ? ["s. " + (i + 1) + " — " + t.slice(0, 137)] : [],
          ),
        ),
        flags: ["Sayfalarda tarih veya gün başlığı bulunamadı.", ...quality],
        coverage: "Gün sayısı belirlenemedi",
        source,
      };
    }
  }
  const flags: string[] = [];
  const seen = new Map<string, number>();
  const bags = pages.map((p) => wordsOf(p.body));
  pages.forEach((p, i) => {
    const n = i + 1 + ". sayfa";
    if (!p.date) flags.push(n + "da tarih okunamadı.");
    else {
      if (seen.has(p.date))
        flags.push(n + " ile " + seen.get(p.date) + ". sayfa aynı tarihli.");
      else seen.set(p.date, i + 1);
      if (period && (p.date < period.start || p.date > period.end))
        flags.push(
          n + "nın tarihi (" + show(p.date) + ") staj aralığı dışında.",
        );
      else if (!work(p.date, true))
        flags.push(n + "nın tarihi (" + show(p.date) + ") tatil günü.");
    }
    if (bags[i].size < 12) flags.push(n + "da anlatım çok kısa.");
    const twin = bags.findIndex((b, j) => j < i && same(b, bags[i]));
    if (twin >= 0)
      flags.push(
        n +
          "nın metni " +
          (twin + 1) +
          ". sayfayla neredeyse aynı, kopya olabilir.",
      );
  });
  let total = 0;
  if (period) {
    const missing: string[] = [];
    for (let d = period.start; d <= period.end; d = nextDay(d)) {
      if (total > 80) break;
      if (!work(d, false)) continue;
      total++;
      if (!seen.has(d)) missing.push(show(d));
    }
    if (missing.length)
      flags.push("Defterde sayfası bulunamayan günler · " + missing.join(", "));
  }
  return {
    pages: sheets.length,
    notes: spread(
      pages.map((p, i) => {
        const text = p.body.length > 130 ? p.body.slice(0, 127) + "…" : p.body;
        return (
          "s. " +
          (i + 1) +
          (p.date ? " · " + show(p.date) : "") +
          (p.topic ? " · " + p.topic.slice(0, 80) : "") +
          " — " +
          text
        );
      }),
    ),
    flags: [...flags, ...quality],
    coverage: seen.size + (total ? " / " + total : "") + " gün okundu",
    source,
  };
}
