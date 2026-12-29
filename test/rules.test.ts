import test from "node:test";
import assert from "node:assert/strict";
import {
  evaluate,
  calendar,
  compare,
  ids,
  windowCheck,
  parseDate,
  identity,
} from "../lib/rules";
import { example, simulate, spreadsheet } from "../lib/documents";
import { unzipSync, strFromU8 } from "fflate";
const inspect = (k: number, f: Record<string, string>, day = "2026-07-10") =>
  evaluate({ ...example, ...f }, day, "test").checks.find((x) => x.id === k)!
    .status;
test("25 etkin kural ve iki sürüm", () => {
  assert.equal(ids.length, 25);
  assert.equal(simulate(0).overall, "PASS");
  assert.equal(inspect(25, { revision: "00", revDate: "" }), "OK");
  assert.equal(inspect(25, { revision: "00" }), "FAIL");
  assert.equal(inspect(0, { title: "term" }), "FAIL");
  assert.equal(simulate(12).excluded, true);
  assert.equal(evaluate({}, "2026-07-10", "").overall, "NEEDS_HUMAN");
});
test("her madde hatalı örneği yakalar", () => {
  const invalid = [
    "corner",
    "no",
    "name",
    "tc",
    "mobile",
    "company",
    "sector",
    "companyTel",
    "companyMail",
    "workers",
    "engineers",
    "abroad",
    "end",
    "sat",
    "paid",
    "boss",
    "role",
    "bossMail",
    "bossTel",
    "seal",
    "bossSign",
    "approval",
    "studentSign",
    "",
    "",
    "page",
    "days",
  ];
  for (const i of ids)
    assert.equal(
      inspect(i, { [invalid[i]]: [19, 20, 22].includes(i) ? "pasted" : "—" }),
      "FAIL",
      "madde " + i,
    );
});
test("takvim, tatiller ve cumartesi", () => {
  assert.equal(calendar("2026-08-03"), "2026-08-28");
  assert.equal(calendar("2026-08-03", true), "2026-08-25");
  assert.equal(calendar("2026-07-15", false, 1), "2026-07-16");
  assert.equal(calendar("2024-06-15", true, 1), "2024-06-20");
  assert.equal(windowCheck("2026-07-20", "2026-08-21", false).ok, false);
  assert.equal(windowCheck("2026-09-21", "2026-10-13", false).ok, false);
  assert.equal(windowCheck("2027-07-05", "2027-08-02", false).ok, null);
  assert.equal(parseDate("3 Ağustos 2026"), "2026-08-03");
  assert.equal(parseDate("31/02/2026"), "");
  assert.equal(parseDate("03 08 2026"), "");
  assert.equal(parseDate("03-08-2026"), "2026-08-03");
  assert.equal(inspect(21, {}, "2026-07-14"), "OK");
  assert.equal(inspect(21, {}, "2026-07-15"), "FAIL");
});
test("isim, kimlik, kaşe ve telefon istisnaları", () => {
  assert.equal(inspect(1, { no: "201213709045" }), "FAIL");
  assert.equal(inspect(2, { name: "A B" }), "FAIL");
  assert.equal(inspect(15, { boss: "Doç. Dr. Hüseyin GÜNEŞ" }), "OK");
  assert.equal(inspect(15, { boss: "H. Alper Yılmaz" }), "OK");
  assert.equal(identity("10000000146 / T.C.", ""), true);
  assert.equal(identity("10000000147", ""), false);
  assert.equal(inspect(7, { companyTel: "612 1400, 444 1 234" }), "OK");
  assert.equal(
    inspect(7, { companyTel: "", companyTelStamp: "02661234567" }),
    "OK",
  );
  assert.equal(
    inspect(7, { companyTel: "123", companyTelStamp: "02661234567" }),
    "FAIL",
  );
  assert.equal(inspect(18, { companyTel: "", companyTelStamp: "" }), "FAIL");
  assert.equal(
    inspect(8, { companyMail: "", companyMailStamp: "a@b.co" }),
    "OK",
  );
});
test("uzlaşılmayan tek madde dışarıda", () => {
  const votes = Object.fromEntries(ids.map((k) => [k, "OK"]));
  const c = compare(simulate(0).checks, votes, { ...votes, 1: "FAIL" });
  assert.equal(c.filter((x) => x.result === "Uyumlu").length, 24);
  assert.equal(c[1].result, "Uzlaşma yok");
});
test("XLSX altı sütun", () => {
  const xml = strFromU8(unzipSync(spreadsheet([]))["xl/worksheets/sheet1.xml"]);
  assert.equal(xml.match(/<c /g)?.length, 6);
});
import { printed } from "../lib/printed";
test("PDF metni ve on sentetik senaryo", () => {
  const fields = printed(
    "EK-1 ZORUNLU STAJ KABUL FORMU (Yaz stajı) Öğrenci No: 202313709001 Cumartesi: Hayır Ücret: H Başlangıç: 03.08.2026 Bitiş: 28.08.2026",
  );
  assert.equal(fields.corner, "EK-1");
  assert.equal(fields.title, "summer");
  assert.equal(fields.no, "202313709001");
  assert.equal(fields.sat, "Hayır");
  assert.equal(fields.end, "28.08.2026");
  assert.equal(fields.start, "03.08.2026");
  for (const [i, failures] of [
    [0, []],
    [1, [22]],
    [2, [25]],
    [3, [12, 26]],
    [4, [19]],
    [5, [1]],
    [6, [20]],
    [7, [10]],
    [12, [0]],
    [13, [26]],
  ] as const) {
    assert.deepEqual(
      simulate(i)
        .checks.filter((c) => c.status === "FAIL")
        .map((c) => c.id),
      failures,
    );
  }
});
test("Yönerge istisnaları, öğrenci telefonu, onay ve yaz dönemi sınırları", () => {
  assert.equal(inspect(4, { mobile: "+90 (266) 123 45 67" }), "FAIL");
  assert.equal(inspect(4, { mobile: "+90 (532) 123 45 67" }), "OK");
  assert.equal(
    inspect(8, { companyMail: "yanlış", companyMailStamp: "a@b.tr" }),
    "FAIL",
  );
  assert.equal(
    inspect(8, { companyMail: "yok", companyMailStamp: "a@b.tr" }),
    "OK",
  );
  assert.equal(inspect(21, { approval: "11/07/2026" }), "FAIL");
  assert.equal(windowCheck("2024-06-14", "2024-07-17", false).ok, false);
  assert.equal(inspect(0, { corner: "EK-1", title: "term" }), "FAIL");
  assert.equal(
    evaluate(
      { ...example, corner: "EK-1", title: "term" },
      "2026-07-10",
      "test",
    ).excluded,
    false,
  );
  assert.equal(inspect(20, { bossSign: "?" }), "UNCERTAIN");
});
