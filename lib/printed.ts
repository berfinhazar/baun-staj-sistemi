import type { Fields } from "./rules";
// Use only uniquely labelled fields. Keep visual-only decisions with the reviewer.
export function printed(text: string) {
  const raw = text.replace(/\s+/g, " ");
  const s = raw
    .toLocaleLowerCase("tr")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replaceAll("ı", "i");
  const out: Fields = {};
  const patterns: Record<string, RegExp> = {
    no: /ogrenci (?:no|numarasi)\s*:\s*(\d+)\b/g,
    tc: /\b(?:t\.?c\.?)(?: kimlik (?:no|numarasi))?\s*:\s*(\d+)\b/g,
    start: /\bbaslangic(?: tarihi)?\s*:\s*(\d{1,2}[./-]\d{1,2}[./-]\d{4})/g,
    end: /\bbitis(?: tarihi)?\s*:\s*(\d{1,2}[./-]\d{1,2}[./-]\d{4})/g,
    approval: /ogrencinin onayi\s*:\s*(\d{1,2}[./-]\d{1,2}[./-]\d{4})/g,
    days: /yaz staji\s*:\s*(\d+)\s*(?:is )?gun/g,
    abroad: /yurt ?disi(?: staji)?\s*:\s*(evet|hayir|e|h)\b/g,
    sat: /cumartesi(?: calisma)?\s*:\s*(evet|hayir|e|h)\b/g,
    paid: /ucret\s*:\s*(evet|hayir|e|h)\b/g,
    first: /ilk yayin(?: tarihi)?\s*:\s*(\d{2}\.\d{2}\.\d{4})/g,
    revision: /revizyon(?: no)?\s*:\s*(\d{2})\b/g,
    revDate:
      /revizyon(?: tarihi\s*:|\s*:\s*\d{2}\s*\/)\s*(\d{2}\.\d{2}\.\d{4})/g,
    code: /\b(kdys\.fr\.\d+)\b/g,
    page: /\b(1\/1)\b/g,
  };
  for (const [key, re] of Object.entries(patterns)) {
    const matches = [...s.matchAll(re)];
    if (matches.length === 1)
      out[key] =
        matches[0][1] === "hayir" ? "Hayır" : matches[0][1].toUpperCase();
  }
  const heading = s.match(
    /\b(ek-1a?)\s+zorunlu staj kabul formu\s*\((yaz staji|donem ici)\)/,
  );
  if (heading) {
    out.corner = heading[1].toUpperCase();
    out.title = heading[2] === "yaz staji" ? "summer" : "term";
  }
  return out;
}
