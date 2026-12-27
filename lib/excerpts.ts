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
  const notes: string[] = [];
  const groups = Math.min(15, entries.length);
  for (let i = 0; i < groups; i++) {
    const chunk = entries.slice(
      Math.floor((i * entries.length) / groups),
      Math.floor(((i + 1) * entries.length) / groups),
    );
    notes.push(
      chunk
        .map(
          (e) =>
            "s. " +
            e.page +
            " · " +
            e.day +
            ". gün — " +
            (e.body.length > 140 ? e.body.slice(0, 137) + "…" : e.body),
        )
        .join(" / "),
    );
  }
  return {
    pages: pages.length,
    notes,
    flags,
    coverage: days.size + " / 20 gün başlığı okundu",
    source: "PDF metninden alıntılar · Model kullanılmadı",
  };
}
