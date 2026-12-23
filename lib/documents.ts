import { PDFDocument } from "pdf-lib";
import { zipSync, strToU8 } from "fflate";
import { templates, type RecordRow } from "./shared";
import { createHash } from "node:crypto";
export function spreadsheet(rows: RecordRow[]) {
  const ns = "http://schemas.openxmlformats.org/";
  const types = ns + "package/2006/content-types";
  const rel = ns + "package/2006/relationships";
  const office = ns + "officeDocument/2006/relationships";
  const sheet = ns + "spreadsheetml/2006/main";
  const relationship = (type: string, target: string) =>
    strToU8(
      `<Relationships xmlns="${rel}"><Relationship Id="rId1" Type="${office}/${type}" Target="${target}"/></Relationships>`,
    );
  const values = [
    ["Ad", "Soyad", "Numara", "Başlangıç", "Bitiş", "Firma"],
    ...rows.map((r) => [
      r.name.split(" ").slice(0, -1).join(" "),
      r.name.split(" ").at(-1)!,
      r.no,
      r.start,
      r.end,
      r.company,
    ]),
  ];
  const data = values
    .map(
      (row) =>
        "<row>" +
        row
          .map(
            (v) =>
              '<c t="inlineStr"><is><t>' +
              v.replaceAll("&", "&amp;").replaceAll("<", "&lt;") +
              "</t></is></c>",
          )
          .join("") +
        "</row>",
    )
    .join("");
  return zipSync({
    "[Content_Types].xml": strToU8(
      `<Types xmlns="${types}"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`,
    ),
    "_rels/.rels": relationship("officeDocument", "xl/workbook.xml"),
    "xl/workbook.xml": strToU8(
      `<workbook xmlns="${sheet}" xmlns:r="${office}"><sheets><sheet name="Staj" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    ),
    "xl/_rels/workbook.xml.rels": relationship(
      "worksheet",
      "worksheets/sheet1.xml",
    ),
    "xl/worksheets/sheet1.xml": strToU8(
      `<worksheet xmlns="${sheet}"><sheetData>${data}</sheetData></worksheet>`,
    ),
  });
}
import { type Fields, evaluate } from "./rules";
export const example: Fields = {
  bossTelStamp: "",
  bossMailStamp: "",
  companyTelStamp: "",
  companyMailStamp: "",
  corner: "EK-1",
  title: "summer",
  no: "202313709001",
  name: "Deniz Ornek",
  tc: "10000000146",
  nation: "TC",
  mail: "demo@example.test",
  mobile: "0532 000 00 00",
  company: "Ornek Yazilim",
  sector: "Bilisim",
  companyTel: "0266 000 00 00",
  companyMail: "firma@example.test",
  workers: "yes",
  engineers: "yes",
  abroad: "H",
  start: "03.08.2026",
  end: "28.08.2026",
  sat: "H",
  paid: "H",
  boss: "Ada Kaya",
  role: "Mudur",
  bossTel: "10116",
  bossMail: "ada@example.test",
  seal: "wet",
  bossSign: "wet",
  studentSign: "wet",
  approval: "01.07.2026",
  code: "KDYS.FR.0296",
  first: "19.03.2025",
  revision: "01",
  revDate: "08.07.2026",
  page: "1/1",
  days: "20",
};
const faults: Fields[] = [
  {},
  { studentSign: "absent" },
  { revision: "00" },
  { start: "28.08.2026", end: "03.08.2026" },
  { seal: "pasted" },
  { no: "" },
  { bossSign: "absent" },
  { engineers: "no" },
  {},
  {},
  {},
  {},
  { corner: "EK-1A", title: "term" },
  { end: "31.08.2026" },
];
export function fixture(i: number) {
  return { ...example, ...faults[i] };
}
export function simulate(i: number) {
  return evaluate(
    fixture(i),
    "2026-07-10",
    "Eğitim senaryosu · örnek okuma ve 10.07.2026 teslimi",
  );
}
export async function examples() {
  return Promise.all(
    templates.map(async (t, i) => {
      if (i === 8) return spreadsheet([]);
      const pdf = await PDFDocument.create({ updateMetadata: false });
      const page = pdf.addPage([595, 842]),
        f = fixture(i);
      const lines =
        i === 9
          ? [
              "EK-2 / DEMO",
              "Firma: Ornek Yazilim",
              "Ogrenci: Deniz Ornek",
              "Ucretli staj",
            ]
          : i === 10
            ? [
                "STAJ DEFTERI / DEMO",
                ...[
                  "Gereksinim analizi yaptim.",
                  "Veri modelini tasarladim.",
                  "SQL sorgularini test ettim.",
                  "Basvuru sayfasi olusturdum.",
                  "Mobil gorunumu kontrol ettim.",
                  "Erisim yetkilerini tanimladim.",
                  "Birim testleri yazdim.",
                  "Hatali tarih kontrolunu duzelttim.",
                  "Yuk testi yaptim.",
                  "Ekip sunumunu tamamladim.",
                ].map((l, n) => n + 1 + ". gun: " + l),
              ]
            : i === 11
              ? ["SICIL FISI / DEMO", "Degerlendirme: Ornek"]
              : [
                  f.corner +
                    "    ZORUNLU STAJ KABUL FORMU (" +
                    (i === 12 ? "Donem Ici" : "Yaz staji") +
                    ")",
                  f.code +
                    "    Ilk yayin: " +
                    f.first +
                    "    Revizyon: " +
                    f.revision +
                    " / " +
                    f.revDate +
                    "    1/1",
                  "SENTETIK TEST / Herhangi bir resmi islemde kullanilamaz",
                  "Ogrenci No: " + f.no + "   Ad Soyad: " + f.name,
                  "TC: " + f.tc + " / TC",
                  "E-posta: " + f.mail + "    Tel: " + f.mobile,
                  "Firma: " + f.company + "   Faaliyet: " + f.sector,
                  "Telefon: " + f.companyTel + "   E-posta: " + f.companyMail,
                  "Calisan sayisi: 50    Muhendis sayisi: 2 " +
                    (i === 7 ? "" : "(Bilgisayar)"),
                  "Yurt disi: H     Cumartesi: H     Ucret: H",
                  "Yaz staji: 20 gun    Baslangic: " +
                    f.start +
                    "   Bitis: " +
                    f.end,
                  "Yetkili: Ada Kaya    Gorev: Mudur",
                  "E-posta: " + f.bossMail + "   Tel: 10116",
                  "Imza/Kase: " +
                    (i === 4
                      ? "Yapistirilmis kase"
                      : "Islak kase (simulasyon)") +
                    "    " +
                    (i === 6 ? "" : "Imza (simulasyon)"),
                  "Ogrencinin Onayi: " +
                    f.approval +
                    "    " +
                    (i === 1 ? "" : "Imza (simulasyon)"),
                ];
      lines.forEach((text, j) =>
        page.drawText(text, { x: 32, y: 785 - j * 46, size: j ? 12 : 17 }),
      );
      return pdf.save();
    }),
  );
}
export const samples = examples();
export const digest = (b: Uint8Array) =>
  createHash("sha256").update(b).digest("hex");
