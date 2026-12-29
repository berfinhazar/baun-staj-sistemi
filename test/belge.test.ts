// Hocanın denetim belgesindeki doğru ve yanlış örnekler, maddeleriyle birlikte.
import test from "node:test";
import assert from "node:assert/strict";
import { evaluate, calendar, windowCheck, windows, exams } from "../lib/rules";
import { example } from "../lib/documents";
type F = Record<string, string>;
const run = (id: number, f: F, day = "2026-07-10") =>
  evaluate({ ...example, ...f }, day, "belge").checks.find((c) => c.id === id)!
    .status;
const dates = (start: string, end: string) => ({ start, end });
const cases: [number, F, "OK" | "FAIL"][] = [
  [0, { corner: "EK-1", title: "summer" }, "OK"],
  [0, { corner: "EK-1", title: "term" }, "FAIL"],
  [1, { no: "202313709045" }, "OK"],
  [1, { no: "201513709001" }, "OK"],
  [1, { no: "201213709045" }, "FAIL"],
  [1, { no: "20231370904" }, "FAIL"],
  [1, { no: "202713709045" }, "FAIL"],
  [1, { no: "202323709045" }, "FAIL"],
  [2, { name: "Çağrı Işık Gümüş" }, "OK"],
  [2, { name: "Çağrı" }, "FAIL"],
  [2, { name: "A. Yılmaz" }, "FAIL"],
  [2, { name: "Ali Yılmaz2" }, "FAIL"],
  [3, { tc: "10000000146" }, "OK"],
  [3, { tc: "10000000146 / T.C." }, "OK"],
  [3, { tc: "10000000147" }, "FAIL"],
  [3, { tc: "01000000146" }, "FAIL"],
  [3, { tc: "99000000086", nation: "" }, "FAIL"],
  [4, { mail: "a@gmail.com", mobile: "+90 (532) 111-22-33" }, "OK"],
  [4, { mail: "a@gmail.com", mobile: "" }, "FAIL"],
  [4, { mail: "a@gmail.com", mobile: "0266 612 14 00" }, "FAIL"],
  [4, { mail: "a@gmail", mobile: "0532 111 22 33" }, "FAIL"],
  [5, { company: "yok" }, "FAIL"],
  [6, { sector: "-" }, "FAIL"],
  [7, { companyTel: "0850 222 07 24" }, "OK"],
  [7, { companyTel: "+90 216 234 3410" }, "OK"],
  [7, { companyTel: "444 1 234" }, "OK"],
  [7, { companyTel: "612 1400" }, "FAIL"],
  [7, { companyTel: "612 1400 / 0266 612 14 00" }, "OK"],
  [7, { companyTel: "", companyTelStamp: "0266 612 14 00" }, "OK"],
  [7, { companyTel: "612 1400", companyTelStamp: "0266 612 14 00" }, "FAIL"],
  [8, { companyMail: "", companyMailStamp: "" }, "FAIL"],
  [8, { companyMail: "", companyMailStamp: "info@firma.com" }, "OK"],
  [8, { companyMail: "info @firma.com" }, "FAIL"],
  [8, { companyMail: "a@b@firma.com" }, "FAIL"],
  [11, { abroad: "H" }, "OK"],
  [11, { abroad: "Hayır" }, "OK"],
  [11, { abroad: "" }, "FAIL"],
  [11, { abroad: "—" }, "FAIL"],
  [12, dates("03/08/2026", "28-08-2026"), "OK"],
  [12, dates("3 Ağustos 2026", "28.08.2026"), "OK"],
  [12, dates("28.08.2026", "03.08.2026"), "FAIL"],
  [12, dates("31.06.2026", "28.08.2026"), "FAIL"],
  [13, { sat: "Evet" }, "OK"],
  [13, { sat: "" }, "FAIL"],
  [14, { paid: "E" }, "OK"],
  [14, { paid: "belki" }, "FAIL"],
  [15, { boss: "Doç. Dr. Hüseyin GÜNEŞ" }, "OK"],
  [15, { boss: "H. Alper Yılmaz" }, "OK"],
  [15, { boss: "Hüseyin" }, "FAIL"],
  [16, { role: "Daire Başkanı" }, "OK"],
  [16, { role: "" }, "FAIL"],
  [17, { bossMail: "", bossMailStamp: "a@firma.com" }, "OK"],
  [17, { bossMail: "", bossMailStamp: "" }, "FAIL"],
  [18, { bossTel: "10116", companyTel: "0266 612 14 00" }, "OK"],
  [
    18,
    { bossTel: "10116", companyTel: "", companyTelStamp: "0266 612 14 00" },
    "OK",
  ],
  [18, { bossTel: "10116", companyTel: "", companyTelStamp: "" }, "FAIL"],
  [18, { bossTel: "", bossTelStamp: "" }, "FAIL"],
  [21, { approval: "" }, "FAIL"],
  [21, { approval: "11.07.2026" }, "FAIL"],
  [21, { approval: "10.07.2026" }, "OK"],
  [25, { revision: "00", revDate: "" }, "OK"],
  [25, { revision: "01", revDate: "08.07.2026" }, "OK"],
  [25, { revision: "01", revDate: "" }, "FAIL"],
  [25, { revision: "00", revDate: "14/07/2026" }, "FAIL"],
  [26, dates("03.08.2026", "28.08.2026"), "OK"],
  [26, dates("20.07.2026", "21.08.2026"), "FAIL"],
  [26, dates("21.09.2026", "13.10.2026"), "FAIL"],
  [26, { ...dates("03.08.2026", "28.08.2026"), days: "25" }, "FAIL"],
  [26, { ...dates("03.08.2026", "25.08.2026"), sat: "E" }, "OK"],
];
test("belgedeki örnekler madde madde beklenen sonucu verir", () => {
  for (const [id, f, want] of cases)
    assert.equal(run(id, f), want, "madde " + id + " " + JSON.stringify(f));
  for (const id of [19, 20, 22])
    for (const [mark, want] of [
      ["wet", "OK"],
      ["absent", "FAIL"],
      ["pasted", "FAIL"],
      ["dry", "FAIL"],
    ]) {
      const k = { 19: "seal", 20: "bossSign", 22: "studentSign" }[id]!;
      assert.equal(run(id, { [k]: mark }), want, id + " " + mark);
    }
});
test("akademik takvim tablosu belgeyle aynı", () => {
  assert.deepEqual(windows[2023], ["2023-07-08", "2023-10-01"]);
  assert.deepEqual(windows[2024], ["2024-06-15", "2024-09-08"]);
  assert.deepEqual(windows[2025], ["2025-06-21", "2025-09-21"]);
  assert.deepEqual(windows[2026], ["2026-07-15", "2026-09-13"]);
  assert.equal(windows[2027][0], "2027-07-03");
  assert.equal(exams[2026].resit, "08.07–14.07.2026");
  assert.equal(windowCheck("2026-07-15", "2026-08-12", false).ok, true);
  assert.equal(calendar("2024-06-17"), "2024-07-18");
});
