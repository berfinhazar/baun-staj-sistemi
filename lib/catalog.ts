export const catalog = [
  {
    id: 0,
    title: "EK-1 · Yaz stajı kabul formu",
    file: "KDYS.FR.0296-EK-1.docx",
    date: "08.07.2026",
    revision: "01",
    source:
      "https://cloud.balikesir.edu.tr/index.php/s/H3mWuCVFkVOW9lh/download",
  },
  {
    id: 8,
    title: "EK-3 · Staj bilgi tablosu",
    file: "ek-3.xlsx",
    date: "07.01.2026",
    source: "https://baunwebapi.balikesir.edu.tr/uploads/1767788265426.xlsx",
  },
  {
    id: 9,
    title: "EK-2 · Öğrenci ve işveren bilgi formu",
    file: "KDYS.FR.0298-EK-2.docx",
    date: "08.07.2026",
    revision: "02",
    source:
      "https://cloud.balikesir.edu.tr/index.php/s/trzgSnRANgYMLS3/download",
  },
  {
    id: 14,
    title: "Staj defteri kapağı",
    file: "staj-defteri-kapak.docx",
    date: "21.01.2025",
    source: "https://baunwebapi.balikesir.edu.tr/uploads/1737451725959.docx",
  },
  {
    id: 10,
    title: "Staj defteri iç sayfaları",
    file: "staj-defteri-sayfalari.docx",
    date: "21.01.2025",
    source: "https://baunwebapi.balikesir.edu.tr/uploads/1737451849741.docx",
  },
  {
    id: 11,
    title: "Staj sicil fişi",
    file: "staj-sicil-fisi.docx",
    date: "21.01.2025",
    source: "https://baunwebapi.balikesir.edu.tr/uploads/1737451671710.docx",
  },
  {
    id: 15,
    title: "Staj zorunluluk belgesi",
    file: "staj-zorunluluk-belgesi.pdf",
    date: "21.01.2025",
    source: "https://baunwebapi.balikesir.edu.tr/uploads/1737451599930.pdf",
  },
  {
    id: 16,
    title: "Staj yönergesi",
    file: "staj-yonergesi.pdf",
    date: "21.01.2025",
    source: "https://baunwebapi.balikesir.edu.tr/uploads/1737451478850.pdf",
  },
  {
    id: 17,
    title: "Staj el kitabı",
    file: "staj-el-kitabi.pdf",
    date: "30.04.2026",
    source: "https://baunwebapi.balikesir.edu.tr/uploads/1777569601865.pdf",
  },
  {
    id: 12,
    title: "EK-1A · Dönem içi staj kabul formu",
    file: "KDYS.FR.0297-EK-1A.docx",
    date: "08.07.2026",
    revision: "01",
    source:
      "https://cloud.balikesir.edu.tr/index.php/s/Ph8uWpgB02nvGLF/download",
  },
];
export const documentURL = (id: number) => "/api?document=" + id;
const names: [number, string][] = [
  [12, "EK-1A"],
  [0, "EK-1 yaz stajı kabul formu"],
  [0, "EK-1"],
  [0, "başvuru formu"],
  [9, "EK-2"],
  [8, "EK-3 Excel tablosu"],
  [8, "EK-3"],
  [8, "Excel"],
  [14, "staj defteri kapağı"],
  [10, "staj defteri iç sayfaları"],
  [11, "staj sicil fişi"],
  [11, "sicil fişi"],
  [15, "staj zorunluluk belgesi"],
  [16, "staj yönergesi"],
  [16, "fakülte yönergesi"],
  [17, "staj el kitabı"],
];
export function documentParts(s: string) {
  const parts: { text: string; id?: number }[] = [];
  const lower = s.toLocaleLowerCase("tr");
  let pos = 0;
  for (let i = 0; i < s.length; i++) {
    const item = names.find(([, name]) =>
      lower.startsWith(name.toLocaleLowerCase("tr"), i),
    );
    if (!item) continue;
    const [id, name] = item;
    if (pos < i) parts.push({ text: s.slice(pos, i) });
    parts.push({ id, text: s.slice(i, i + name.length) });
    pos = i + name.length;
    i = pos - 1;
  }
  if (pos < s.length) parts.push({ text: s.slice(pos) });
  return parts;
}
