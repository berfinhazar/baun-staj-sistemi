import { flat, key, type Period } from "./diary";
import { plain, type Run } from "./form";
import { parseDate } from "./rules";
// Staj sicil fişinin basılı düzenini okur. Kararı komisyon verir.
export const criteria: [string, RegExp][] = [
  ["Devam durumu", /^devam durumu/],
  ["Sorumluluk duygusu", /^sorumluluk duygusu/],
  ["İşi vaktinde ve tam yapma", /^isi vaktinde/],
  ["Grup çalışmasına yatkınlık", /^grup calismasina/],
  ["Kendisini geliştirme isteği", /^kendisini gelistirme/],
];
const marks: Record<string, string> = {
  A: "Pekiyi",
  B: "İyi",
  C: "Orta",
  D: "Başarısız",
};
function grade(s: string) {
  const t = plain(s).replace(/[^a-z0-9]/g, "");
  if (/^pekiyi/.test(t)) return "A";
  if (/^iyi/.test(t)) return "B";
  if (/^orta/.test(t)) return "C";
  if (/^basarisiz/.test(t)) return "D";
  if (/^[1-4]$/.test(t)) return "DCBA"[+t - 1];
  return /^[a-d]$/.test(t) ? t.toUpperCase() : "";
}
export type Slip = {
  grades: { name: string; value: string; label: string }[];
  flags: string[];
  source: string;
  no?: string;
  dates?: string[];
  official?: boolean;
};
// Toplu taramada fişin kime ait olduğunu bulmak için.
export function slipOwner(runs: Run[]) {
  const s = readSlip(runs, { no: "", start: "", end: "" });
  return { no: s.no, dates: s.dates, official: s.official };
}
export function readSlip(
  runs: Run[],
  app: Period & { no: string },
  sealed?: boolean,
): Slip {
  const find = (re: RegExp) => {
    const label = runs.find((r) => re.test(key(r.s)));
    if (!label) return null;
    const own = key(label.s).match(re)![0].length;
    return [
      {
        ...label,
        s: [...label.s]
          .slice(plain(label.s).length - key(label.s).length + own)
          .join(""),
      },
      ...runs.filter(
        (r) => r !== label && Math.abs(r.y - label.y) < 7 && r.x > label.x,
      ),
    ];
  };
  const value = (re: RegExp) =>
    flat(find(re) ?? [])
      .replace(/[.…_:]{3,}/g, " ")
      .replace(/^[\s:.\-]+/, "")
      .trim();
  const flags: string[] = [];
  const official = runs.some((r) => /staj sicil fisi/.test(plain(r.s)));
  if (!official)
    flags.push("Belge, resmî staj sicil fişi düzeninde görünmüyor.");
  const no = value(/^ogrenci no/).replace(/\D/g, "");
  if (no.length !== 12) flags.push("Öğrenci numarası okunamadı.");
  else if (no !== app.no)
    flags.push("Fişteki öğrenci numarası (" + no + ") bu kayda ait değil.");
  const dates = [
    ...value(/^staj tarihleri/).matchAll(
      /(\d{1,2})[.,/-](\d{1,2})[.,/-](\d{4})/g,
    ),
  ].map((m) => parseDate(m.slice(1).join(".")));
  if (dates.length < 2) flags.push("Staj tarihleri okunamadı.");
  else if (dates[0] !== app.start || dates[1] !== app.end)
    flags.push("Fişteki staj tarihleri başvurudakiyle aynı değil.");
  const grades = criteria.map(([name, re]) => {
    const v = value(re).split(/\s+/).map(grade).findLast(Boolean) || "";
    return { name, value: v, label: marks[v] || "Okunamadı" };
  });
  const lost = grades.filter((g) => !g.value).length;
  if (lost) flags.push(lost + " değerlendirme notu okunamadı, fişten bakın.");
  if (grades.some((g) => g.value === "D"))
    flags.push("Amir en az bir ölçütte “Başarısız” notu vermiş.");
  if (sealed === false)
    flags.push("Amirin kaşe ve imza kutusunda iz görünmüyor.");
  return {
    grades,
    flags,
    no: no.length === 12 ? no : "",
    dates,
    official,
    source: "Yerel OCR · Model kullanılmadı. Notları fişten doğrulayın.",
  };
}
