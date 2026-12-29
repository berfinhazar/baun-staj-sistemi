import assert from "node:assert/strict";
import test from "node:test";
import { diary, type Sheet } from "../lib/diary";
import { readSlip } from "../lib/slip";
import { appealDue } from "../lib/rules";
const bodies = [
  "Veritabanı şemasını inceledim, müşteri tablosuna indeks ekledim ve sorgu planlarını karşılaştırdım. Sonuçları ekiple paylaştım.",
  "Giriş ekranındaki doğrulama hatasını düzelttim, birim testlerini yazdım ve kod incelemesinden gelen önerileri uyguladım.",
  "Sunucu kayıtlarından yavaş istekleri buldum, önbellek ayarını değiştirip yük denemesini yeniden çalıştırdım. Süreler kısaldı.",
];
const sheet = (date: string, body: string, more = {}): Sheet => ({
  runs: [
    { s: body, x: 90, y: 100, w: 400 },
    { s: "Tarih:", x: 83, y: 684, w: 27 },
    { s: date, x: 119, y: 684, w: 54 },
    { s: "“Konu: Deneme konusu", x: 77, y: 716, w: 100 },
    { s: "(Kaşe ve İmza)", x: 404, y: 747, w: 44 },
  ],
  ...more,
});
const period = { start: "2026-08-03", end: "2026-08-06" };
test("Resmî defter sayfasında eksik, yinelenen ve aralık dışı günler", () => {
  const r = diary(
    [
      sheet("03.08.2026", bodies[0]),
      sheet("04,08.2026", bodies[1], { sure: 90, signed: false }),
      sheet("04.08.2026", bodies[1], { sure: 40, signed: true }),
      sheet("09.09.2026", bodies[2]),
    ],
    period,
  );
  const flags = r.flags.join(" ");
  assert.match(r.notes[0], /03\.08\.2026 · Deneme konusu — Veritabanı/);
  assert.match(flags, /3\. sayfa ile 2\. sayfa aynı tarihli/);
  assert.match(flags, /kopya olabilir/);
  assert.match(flags, /09\.09\.2026\) staj aralığı dışında/);
  assert.match(flags, /bulunamayan günler · 05\.08\.2026, 06\.08\.2026/);
  assert.match(flags, /2\. sayfada kaşe veya imza izi görünmüyor/);
  assert.match(flags, /3\. sayfa güvenle okunamadı/);
});
test("Temiz defterde uyarı yok, boş defter reddedilir", () => {
  const r = diary(
    [sheet("03.08.2026", bodies[0]), sheet("04.08.2026", bodies[1])],
    { start: "2026-08-03", end: "2026-08-04" },
  );
  assert.deepEqual(r.flags, []);
  assert.throws(() => diary([{ runs: [] }]));
});
test("Sicil fişinde notlar okunur, okunamayan uydurulmaz", () => {
  const row = (label: string, value: string, y: number) => [
    { s: label, x: 69, y, w: 120 },
    { s: value, x: 271, y, w: 10 },
  ];
  const runs = [
    { s: "STAJ SİCİL FİŞİ", x: 256, y: 120, w: 77 },
    ...row("Öğrenci No:", "202313709002", 177),
    ...row("Staj Tarihleri:", "03.08.2026 - 28.08.2026", 258),
    ...row("Devam Durumu", ": A", 331),
    ...row("Sorumluluk Duygusu", "4", 353),
    ...row("İşi Vaktinde ve Tam Yapma", "D", 376),
    ...row("Grup Çalışmasına Yatkınlık", "??", 393),
    ...row("Kendisini Geliştirme İsteği", "İyi", 414),
  ];
  const r = readSlip(
    runs,
    { start: "2026-08-03", end: "2026-08-28", no: "202313709001" },
    false,
  );
  assert.deepEqual(
    r.grades.map((g) => g.value),
    ["A", "A", "D", "", "B"],
  );
  const flags = r.flags.join(" ");
  assert.match(flags, /202313709002\) bu kayda ait değil/);
  assert.match(flags, /1 değerlendirme notu okunamadı/);
  assert.match(flags, /Başarısız/);
  assert.match(flags, /kaşe ve imza/);
});
test("İtiraz süresi beş iş günüdür", () => {
  assert.equal(appealDue("2026-09-04"), "2026-09-11");
  assert.equal(appealDue("2026-10-26"), "2026-11-03");
  assert.equal(appealDue("2026-12-31"), "2027-01-08");
});
