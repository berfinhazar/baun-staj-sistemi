// En çok 15 satır. Fazla kayıtlar sırayı bozmadan aynı satırda birleşir.
export function spread(list: string[]) {
  const n = Math.min(15, list.length);
  return Array.from({ length: n }, (_, i) =>
    list
      .slice(
        Math.floor((i * list.length) / n),
        Math.floor(((i + 1) * list.length) / n),
      )
      .join(" / "),
  );
}
// Preserve source page numbers. Never create missing entries from context.
export function excerpts(pages: string[]) {
  const flags: string[] = [];
  const seen = new Map<string, number>();
  const entries: { page: number; day: number; body: string }[] = [];
  pages.forEach((raw, i) => {
    const text = raw.replace(/\s+/g, " ").trim();
    if (!text) {
      flags.push(i + 1 + ". sayfanın metni okunamadı.");
      return;
    }
    if (seen.has(text))
      flags.push(
        i + 1 + ". sayfanın metni " + seen.get(text) + ". sayfayla aynı.",
      );
    seen.set(text, i + 1);
    const headings = [
      ...text.matchAll(/(?:^|\s)(\d{1,2})\s*\.?\s*g[üu]n(?:\s*[:.\-–]|\s+)/giu),
    ];
    if (!headings.length)
      flags.push(i + 1 + ". sayfada numaralı gün başlığı bulunamadı.");
    for (const [j, h] of headings.entries()) {
      const day = Number(h[1]);
      const body = text
        .slice(h.index + h[0].length, headings[j + 1]?.index)
        .trim();
      if (!body || day < 1 || day > 20) {
        flags.push(
          "s. " + (i + 1) + " · " + day + ". gün kaydını kontrol edin.",
        );
        continue;
      }
      if (entries.some((e) => e.day === day))
        flags.push(day + ". gün birden fazla kez yazılmış.");
      entries.push({ page: i + 1, day, body });
    }
  });
  if (!entries.length) throw Error("Numaralı günlük kaydı okunamadı.");
  const days = new Set(entries.map((e) => e.day));
  const missing = Array.from({ length: 20 }, (_, i) => i + 1).filter(
    (n) => !days.has(n),
  );
  if (missing.length)
    flags.push(
      "Metinde bulunamayan günler · " +
        missing.join(", ") +
        ". PDF üzerinden kontrol edin.",
    );
  const notes = spread(
    entries.map(
      (e) =>
        "s. " +
        e.page +
        " · " +
        e.day +
        ". gün — " +
        (e.body.length > 140 ? e.body.slice(0, 137) + "…" : e.body),
    ),
  );
  return {
    pages: pages.length,
    notes,
    flags,
    coverage: days.size + " / 20 gün başlığı okundu",
    source: "PDF metninden alıntılar · Model kullanılmadı",
  };
}
