import path from "node:path";
import { readFileSync } from "node:fs";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { plain } from "./form";
import { identity, parseDate } from "./rules";
import type { RecordRow } from "./shared";
// EK-3 (Staj ve Staj Ücretlerine İşsizlik Fonu Katkı Listesi) sütunları.
export const columns: [key: string, title: string, match: RegExp][] = [
  ["order", "Sıra No", /^sira/],
  ["name", "Adı Soyadı", /^adi soyadi/],
  ["tc", "T.C. Kimlik No", /^t\.?c\.? kimlik/],
  ["department", "Bölümü", /^bolumu/],
  ["no", "Öğrenci Numarası", /^ogrenci numarasi/],
  ["mobile", "Öğrenci Cep Tel No.", /^ogrenci cep/],
  ["birth", "Doğum Tarihi", /^dogum tarihi/],
  ["sat", "Cumartesi Günü", /^cumartesi/],
  ["start", "Staj Başlangıç Tarihi", /^staj baslangic/],
  ["end", "Staj Bitiş Tarihi", /^staj bitis/],
  ["days", "Staj Gün Sayısı", /^staj gun/],
  ["mail", "E-posta Adresi", /^\*?e-posta/],
  ["kind", "Stajın Adı", /^stajin adi/],
  ["company", "Staj Yaptığı İşletme Adı", /^staj yaptigi/],
  ["address", "İşletme Adresi", /^isletme adresi/],
  ["workers", "Çalışan Personel Sayısı", /^isletmede calisan/],
  ["contact", "İşletmedeki İlgili Kişi Tel", /^isletmedek ?i ilgili/],
  ["taxNo", "İşletme Vergi Numarası", /^isletme vergi numarasi/],
  ["taxOffice", "İşletme Vergi Dairesi", /^isletme vergi dairesi/],
  ["bank", "Banka Adı", /^banka/],
  ["iban", "IBAN Numarası", /^iban/],
];
export type Ek3 = Record<string, string>;
const entities = (s: string) =>
  s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
const inner = (xml: string) =>
  entities(
    [...xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)]
      .map((m) => m[1])
      .join(""),
  );
// İlk çalışma sayfasını satır ve sütun dizisine çevirir.
export function readSheet(data: Uint8Array): string[][] {
  const files = unzipSync(data, {
    filter: (f) =>
      /^xl\/(sharedStrings\.xml|worksheets\/sheet\d+\.xml)$/.test(f.name) &&
      f.originalSize < 12_000_000,
  });
  const name = Object.keys(files)
    .filter((n) => n.includes("worksheets"))
    .sort((a, b) => a.localeCompare(b, "en", { numeric: true }))[0];
  if (!name) return [];
  const strings = [
    ...strFromU8(files["xl/sharedStrings.xml"] || new Uint8Array()).matchAll(
      /<si>([\s\S]*?)<\/si>/g,
    ),
  ].map((m) => inner(m[1]));
  return [
    ...strFromU8(files[name]).matchAll(
      /<row(?:\s[^>]*?)?(?:\/>|>([\s\S]*?)<\/row>)/g,
    ),
  ].map((row) => {
    const cells: string[] = [];
    let next = 0;
    for (const c of (row[1] || "").matchAll(
      /<c(\s[^>]*?)?(?:\/>|>([\s\S]*?)<\/c>)/g,
    )) {
      const at = c[1]?.match(/r="([A-Z]{1,3})\d+"/)?.[1];
      const column = at
        ? [...at].reduce((v, x) => v * 26 + x.charCodeAt(0) - 64, 0) - 1
        : next;
      next = column + 1;
      const type = c[1]?.match(/\bt="(\w+)"/)?.[1];
      const value = c[2]?.match(/<v>([\s\S]*?)<\/v>/)?.[1] ?? "";
      cells[column] =
        type === "s"
          ? (strings[+value] ?? "")
          : type === "inlineStr"
            ? inner(c[2] || "")
            : entities(value);
    }
    return Array.from(cells, (v) => (v ?? "").replace(/\s+/g, " ").trim());
  });
}
const number = (v: string) =>
  /^\d+(\.\d+)?E\+?\d+$/i.test(v)
    ? BigInt(Math.round(Number(v))).toString()
    : v;
const day = (v: string) =>
  /^\d{5}(\.\d+)?$/.test(v)
    ? new Date(Date.UTC(1899, 11, 30) + Math.floor(+v) * 86400000)
        .toISOString()
        .slice(0, 10)
        .split("-")
        .reverse()
        .join(".")
    : v;
export function readEk3(data: Uint8Array): Ek3 | null {
  try {
    const rows = readSheet(data);
    const head = rows.findIndex(
      (r) =>
        r.some((c) => /^adi soyadi/.test(plain(c))) &&
        r.some((c) => /^ogrenci numarasi/.test(plain(c))),
    );
    if (head < 0) return null;
    const at = columns.map(([, , re]) =>
      rows[head].findIndex((c) => re.test(plain(c))),
    );
    const row = rows
      .slice(head + 1)
      .find((r) => r[at[1]] || r[at[2]] || r[at[4]]);
    if (!row) return {};
    return Object.fromEntries(
      columns.map(([key], i) => {
        const v = number(row[at[i]] || "");
        return [key, ["birth", "start", "end"].includes(key) ? day(v) : v];
      }),
    );
  } catch {
    return null;
  }
}
// Öğrenciye gönderilmeden önce gösterilecek somut hatalar.
export function checkEk3(
  e: Ek3 | null,
  app: { no: string; start: string; end: string; paid: number },
) {
  if (!e) return ["EK-3 tablosu okunamadı. Bölümün güncel şablonunu kullan."];
  if (!Object.keys(e).length) return ["EK-3 tablosunda öğrenci satırı boş."];
  const out: string[] = [];
  if (!identity(e.tc, "?")) out.push("EK-3 · T.C. kimlik numarası geçersiz.");
  if (e.no !== app.no)
    out.push("EK-3 · Öğrenci numarası hesabındaki numarayla aynı değil.");
  for (const [k, title] of [
    ["start", "başlangıç"],
    ["end", "bitiş"],
  ] as const)
    if (parseDate(e[k]) !== app[k])
      out.push("EK-3 · Staj " + title + " tarihi başvurudakiyle aynı değil.");
  const required = ["name", "birth", "mobile", "mail", "company"];
  if (app.paid) required.push("address", "taxNo", "taxOffice", "bank", "iban");
  const missing = columns
    .filter(([k]) => required.includes(k) && !e[k])
    .map(([, title]) => title);
  if (missing.length)
    out.push("EK-3 · Boş alanlar: " + missing.join(", ") + ".");
  return out;
}
const show = (s: string) => s.split("-").reverse().join(".");
// Seçilen öğrencileri resmî EK-3 şablonunda tek dosyada birleştirir.
export function officeSheet(
  rows: (Omit<RecordRow, "ek3"> & { ek3?: Ek3 | null })[],
) {
  const files = unzipSync(
    readFileSync(path.join(process.cwd(), "belgeler", "ek-3.xlsx")),
  );
  const sheet = "xl/worksheets/sheet1.xml";
  const escape = (s: string) =>
    s
      .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;");
  const body = rows
    .map((r, i) => {
      const e: Ek3 = {
        ...(r.ek3 ?? {}),
        order: String(i + 1),
        name: r.ek3?.name || r.name,
        no: r.no,
        department: r.ek3?.department || "Bilgisayar Mühendisliği",
        start: show(r.start),
        end: show(r.end),
        days: r.ek3?.days || "20",
        kind: r.ek3?.kind || "Yaz stajı",
        company: r.ek3?.company || r.company,
      };
      const n = i + 3;
      return (
        `<row r="${n}">` +
        columns
          .map(
            ([k], c) =>
              `<c r="${String.fromCharCode(65 + c)}${n}" t="inlineStr"><is><t xml:space="preserve">${escape(e[k] || "")}</t></is></c>`,
          )
          .join("") +
        "</row>"
      );
    })
    .join("");
  const xml = strFromU8(files[sheet])
    .replace(/<row r="(?:[3-9]|\d{2,})"[^>]*?(?:\/>|>[\s\S]*?<\/row>)/g, "")
    .replace("</sheetData>", () => body + "</sheetData>")
    .replace(
      /<dimension ref="[^"]*"\/>/,
      `<dimension ref="A1:U${rows.length + 2}"/>`,
    );
  return zipSync({ ...files, [sheet]: strToU8(xml) });
}
