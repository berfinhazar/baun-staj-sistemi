import test, { after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
process.env.STAJ_DB = ":memory:";
process.env.STAJ_DEMO = "1";
process.env.OPENAI_API_KEY = "";
process.env.OLLAMA_URL = "http://127.0.0.1:9";
const { ready, one, run } = await import("../lib/db");
const { readEk3, checkEk3, readSheet, officeSheet } =
  await import("../lib/ek3");
const { inspect } = await import("../lib/vision");
const { advice, bookDue, bookNote, concerns } = await import("../lib/rules");
const { similar } = await import("../lib/similar");
const { dateAnswer, factAnswer, asksStatus } = await import("../lib/assistant");
const { trustedEndpoint } = await import("../lib/push");
const { chatReply, importArchive, reviewSimilar } = await import("../lib/chat");
const { stop } = await import("../lib/ocr");
await ready;
after(stop);
const sample = (f: string) => readFileSync("belgeler/ornek/" + f);
const app = {
  no: "202313709001",
  start: "2027-07-05",
  end: "2027-08-02",
  paid: 0,
};
test("EK-3 başvuruyla karşılaştırılır", () => {
  const e = readEk3(sample("ornek-ek-3.xlsx"));
  assert.deepEqual(checkEk3(e, app), []);
  assert.match(
    checkEk3(e, { ...app, no: "202313709002" }).join(),
    /numarayla aynı değil/,
  );
  assert.match(checkEk3(e, { ...app, end: "2027-08-03" }).join(), /bitiş/);
  assert.match(checkEk3(e, { ...app, paid: 1 }).join(), /Boş alanlar/);
  assert.match(
    checkEk3(readEk3(readFileSync("belgeler/ek-3.xlsx")), app).join(),
    /boş/,
  );
});
test("Büro dosyası her öğrenci için bir satır içerir", () => {
  const ek3 = readEk3(sample("ornek-ek-3.xlsx"));
  const row = { ...app, name: "A <B> & C", company: "Örnek", ek3 };
  const rows = readSheet(officeSheet([row, row, row] as never));
  assert.equal(rows.filter((r) => r.includes(app.no)).length, 3);
});
for (const [file, status] of [
  ["taranmis-ek-1.pdf", "UNCERTAIN"],
  ["imzasiz-ek-1.pdf", "FAIL"],
])
  test("Taranmış form model olmadan okunur · " + file, async () => {
    const r = await inspect(sample(file), "pdf", "2027-06-01", () => false);
    const at = (id: number) => r.checks.find((c) => c.id === id)?.status;
    assert.equal(at(22), status);
    assert.equal(at(19), "UNCERTAIN");
    assert.equal(at(1), "OK");
    assert.deepEqual(
      r.checks.filter((c) => c.status === "FAIL").map((c) => c.id),
      status === "FAIL" ? [22] : [],
    );
  });
test("Pazartesi ve yaz okulu notları hata sayılmaz", () => {
  assert.equal(advice("2027-07-05", "2027-07-16").length, 0);
  assert.match(advice("2027-07-06", "2027-07-16").join(), /azartesi/);
});
test("Asistan tarih, el kitabı ve durum sorularını tanır", () => {
  assert.match(
    dateAnswer("3 Ağustos 2026 başlarsam staj ne zaman biter?", "2026-07-01") ||
      "",
    /28\.08\.2026/,
  );
  assert.ok(factAnswer("Vlog çekmek zorunlu mu?"));
  assert.ok(asksStatus("Hocam bizim staj ne oldu?"));
  assert.ok(!asksStatus("Staj defteri nasıl doldurulur?"));
});
test("Benzer sorular tek yanıtla kapanır, ilgisizler etkilenmez", async () => {
  const ask = async (q: string, owner: number) => {
    await chatReply(q, owner, "");
    return Number(one("SELECT max(id) id FROM questions")?.id);
  };
  const a = await ask("Staj helikopterde yapılır mı?", 2);
  const b = await ask("Hocam helikopterde staj yapılır mı acaba?", 3);
  const c = await ask("Stajı denizaltında yapmak mümkün mü?", 4);
  assert.ok(
    similar("Staj helikopterde yapılır mı?", "Helikopterde yapılır mı staj"),
  );
  run("UPDATE questions SET status='corrected',answer='Hayır' WHERE id=?", a);
  reviewSimilar(a, [b], "Hayır");
  const get = (id: number) =>
    one("SELECT answer FROM questions WHERE id=?", id)?.answer;
  assert.equal(get(b), "Hayır");
  assert.notEqual(get(c), "Hayır");
});
test("Geçmiş soru arşivi içe aktarılır ve yanıtta kullanılır", async () => {
  const q = "Stajı gemide yapabilir miyim?";
  assert.equal(importArchive([[q, "Komisyona danış."]]).added, 1);
  assert.equal(importArchive([[q, "Mühendis varsa olur."]]).changed, 1);
  assert.match((await chatReply(q, 5, "")).answer, /Mühendis varsa olur/);
});
test("Bildirim yalnız tarayıcı üreticilerinin sunucularına gider", () => {
  assert.ok(trustedEndpoint("https://fcm.googleapis.com/fcm/send/x"));
  for (const u of [
    "http://fcm.googleapis.com/x",
    "https://127.0.0.1/x",
    "https://evilfcm.googleapis.com.example.org/x",
    "https://fcm.googleapis.com:8443/x",
  ])
    assert.ok(!trustedEndpoint(u), u);
});
test("Defter son günü yönerge ve bölüm ilanına göre hesaplanır", () => {
  assert.equal(bookDue("2025-08-01"), "2025-10-21");
  assert.equal(bookDue("2026-08-28"), "2026-10-30");
  assert.equal(bookDue("2027-08-02"), "");
  assert.match(bookNote("2026-08-28", "2026-10-30"), /30\.10\.2026\.$/);
  assert.match(bookNote("2026-08-28", "2026-10-31"), /kararı komisyon verir/);
  assert.equal(advice("2027-08-23", "2027-09-17").length, 1);
});
test("Kapanmayan etiketli dosya sunucuyu kilitlemez", async () => {
  const { zipSync, strToU8 } = await import("fflate");
  const { docxRuns } = await import("../lib/form");
  const start = Date.now();
  for (const tag of ["<row>", "<row ", "<", "<row><c>"])
    readSheet(
      zipSync({ "xl/worksheets/sheet1.xml": strToU8(tag.repeat(400000)) }),
    );
  for (const tag of ["<w:tr>", "<w:tr ", "<", "<w:instrText>"])
    docxRuns("", tag.repeat(200000));
  assert.ok(Date.now() - start < 5000);
});
test("Yönerge hatırlatmaları komisyona çıkar", () => {
  const r = { start: "2027-07-05", end: "2027-07-28", status: "review" };
  const at = (no: string, others: { start: string; end: string }[], day = "") =>
    concerns({ ...r, no }, others, day || "2027-06-01").join(" ");
  assert.match(at("202713709001", []), /md\. 4/);
  assert.match(at("202313709001", []), /cumartesi/i);
  assert.match(at("202313709001", [r]), /çakışan/);
  assert.match(at("202313709001", [], "2027-07-01"), /4 gün kaldı/);
  assert.doesNotMatch(at("202313709001", []), /md\. 4|çakışan|gün kaldı/);
});
