import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { unzipSync, strFromU8 } from "fflate";
const dir = mkdtempSync(join(tmpdir(), "staj-test-"));
const port = 33219;
const app = spawn(
  process.execPath,
  [
    "node_modules/next/dist/bin/next",
    "start",
    "-p",
    String(port),
    "-H",
    "127.0.0.1",
  ],
  {
    stdio: "inherit",
    env: {
      ...process.env,
      STAJ_DEMO: "1",
      ADVISOR_SYNC_DIR: dir,
      STAJ_DB: join(dir, "test.sqlite"),
      SMTP_URL: "",
      OPENAI_API_KEY: "",
      TELEGRAM_BOT_TOKEN: "",
    },
  },
);
const api = "http://127.0.0.1:" + port + "/api";
const get = async (cookie = "", q = "") =>
  fetch(api + q, { headers: { cookie } });
const state = async (c) => (await get(c)).json();
async function post(cookie, action, args = {}, ok = true) {
  const data = new FormData();
  data.set("action", action);
  for (const [k, v] of Object.entries(args))
    for (const val of [].concat(v)) data.append(k, val);
  const res = await fetch(api, {
    method: "POST",
    headers: { cookie, "x-staj": "1" },
    body: data,
  });
  assert.equal(
    res.ok,
    ok,
    action + " " + res.status + " " + (await res.clone().text()).slice(0, 200),
  );
  return res;
}
const login = async (name, password) =>
  (
    await post("", "login", {
      email: name + "@example.test",
      password: "Demo-" + password,
    })
  ).headers
    .get("set-cookie")
    .split(";")[0];
const file = async (i) =>
  new File(
    [await (await get("", "?sample=" + i)).arrayBuffer()],
    i === 8 ? "demo.xlsx" : "demo.pdf",
  );
try {
  for (let i = 0; i < 60; i++) {
    try {
      if ((await get()).ok) break;
    } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  const s = await login("ogrenci1", 1),
    other = await login("ogrenci2", 2),
    admin = await login("hoca", "hoca"),
    member = await login("uye", "uye");
  const data = {
    company: "Test",
    start: "2026-08-03",
    end: "2026-08-28",
    read: "on",
    consent: "on",
    demo: "on",
    Form: await file(1),
    Excel: await file(8),
  };
  await post(s, "apply", { ...data, consent: "" }, false);
  await post(s, "apply", { ...data, paid: "on" }, false);
  await post(s, "apply", data);
  const first = (await state(s)).rows[0];
  assert.equal(first.status, "error");
  assert.equal((await get(other, "?file=" + first.file)).status, 404);
  await post(other, "appeal", { id: first.id }, false);
  await post(s, "appeal", { id: first.id });
  await post(admin, "reject", { id: first.id, note: "İmza eksik" });
  await post(s, "apply", {
    ...data,
    id: first.id,
    Form: await file(0),
    paid: "on",
    "Ek-2": await file(9),
  });
  const r = (await state(s)).rows[0];
  assert.equal(r.status, "review");
  // Kamu kurumunda EK-2 istenmez, pazartesi dışındaki başlangıcın gerekçesi yazılır.
  await post(other, "apply", {
    ...data,
    company: "Kamu",
    start: "2026-08-04",
    end: "2026-08-31",
    why: "Pazartesi iş yeri kapalı",
    paid: "on",
    noEk2: "on",
  });
  const mine = async () =>
    (await state(other)).rows.find((x) => x.company === "Kamu");
  const pub = await mine();
  assert.match(pub.history, /Pazartesi iş yeri kapalı/);
  assert.match(pub.history, /EK-2 yüklenmedi/);
  // Komisyon belgesini açmadan başvuru geri çekilir, sonra çekilemez.
  await post(s, "withdraw", { id: pub.id }, false);
  await post(other, "withdraw", { id: pub.id });
  assert.equal(await mine(), undefined);
  assert.equal((await get(admin, "?file=" + r.file)).status, 200);
  await post(s, "withdraw", { id: r.id }, false);
  const id = r.id;
  const votes = Object.fromEntries(
    JSON.parse(r.report).checks.map((c) => ["v" + c.id, "OK"]),
  );
  await post(admin, "vote", { id, file: r.file, ...votes }, false);
  await post(member, "research", { on: "on" }, false);
  await post(admin, "research", { on: "on" });
  assert.equal((await state(admin)).rows.find((x) => x.id === id).report, "");
  await post(admin, "vote", { id, file: r.file, ...votes });
  assert.equal((await state(member)).rows[0].report, "");
  await post(member, "vote", { id, file: r.file, ...votes, v22: "FAIL" });
  assert.equal(
    (await state(admin)).rows[0].comparison.filter((c) => c.result === "Uyumlu")
      .length,
    24,
  );
  await post(member, "approve", { id }, false);
  // Başkan eski belgeye bakarken yeni belge geldiyse onay geçmez.
  const ids = JSON.parse(
    (await state(admin)).rows.find((x) => x.id === id).files,
  ).map((f) => f.id);
  await post(admin, "approve", { id, seen: Math.min(...ids) }, false);
  await post(admin, "approve", { id, seen: Math.max(...ids) });
  const selected = [id, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  const xml = strFromU8(
    unzipSync(
      new Uint8Array(
        await (
          await get(admin, "?export=approved&ids=" + selected.join(","))
        ).arrayBuffer(),
      ),
    )["xl/worksheets/sheet1.xml"],
  );
  assert.equal(xml.match(/202313709\d{3}/g).length, 10);
  await post(admin, "simulate", { selected });
  await post(admin, "simulate", { selected }, false);
  await post(admin, "Onay", { id, Onay: await file(0) });
  const book = { id, Defter: await file(10) };
  await post(s, "Defter", book);
  await post(admin, "return", { id, pages: "900", note: "Tarih eksik" }, false);
  await post(admin, "return", { id, pages: "1", note: "Tarih eksik" });
  assert.match((await state(s)).rows[0].history, /Düzeltilecek sayfalar/);
  await post(s, "Defter", book);
  await post(admin, "accept", { id });
  await post(admin, "transfer", { id }, false);
  await post(admin, "finalize", { id }, false);
  await post(admin, "receive", { id });
  await post(admin, "receive", { id }, false);
  await post(admin, "Sicil", { id, Sicil: await file(11) });
  const slip = JSON.parse((await state(admin)).rows[0].files)[0];
  assert.equal((await get(s, "?file=" + slip.id)).status, 404);
  await post(admin, "transfer", { id }, false);
  await post(admin, "requestOriginal", { id, note: "EK-1 belgesinin aslı" });
  assert.match((await state(s)).rows[0].originalRequest, /EK-1/);
  await post(s, "originalReceived", { id }, false);
  await post(admin, "finalize", { id }, false);
  await post(admin, "originalReceived", { id });
  await post(admin, "finalize", { id });
  assert.equal((await state(s)).rows[0].status, "finalized");
  const workbook = join(dir, "BAUN-Staj-Danisman.xlsx");
  assert.equal(existsSync(workbook), false);
  await post(admin, "transfer", { id });
  const advisorXml = strFromU8(
    unzipSync(readFileSync(workbook))["xl/worksheets/sheet1.xml"],
  );
  assert.equal(advisorXml.match(/<row>/g).length, 2);
  assert.ok(advisorXml.includes(data.company));
  await post(admin, "transfer", { id }, false);
  assert.equal((await state(s)).rows[0].status, "done");
  await post(member, "diary", { id }, false);
  await post(admin, "diary", { id });
  const diary = JSON.parse((await state(admin)).rows[0].summary);
  assert.equal(diary.notes.length, 10);
  assert.match(diary.coverage, /10 . 20/);
  assert.match(diary.flags.join(" "), /11, 12/);
  if (process.env.TEST_MODEL) {
    await post(admin, "summarize", { id });
    const summary = JSON.parse((await state(admin)).rows[0].summary);
    assert.ok(summary.notes.length >= 10 && summary.notes.length <= 15);
    console.log("Özet satır sayısı", summary.notes.length);
    assert.notEqual(summary.coverage, "PDF’den alınan günlük kayıtları");
    await post(s, "apply", { ...data, demo: "", Form: await file(0) });
    const result = JSON.parse((await state(s)).rows[0].report);
    console.log(
      result.source,
      result.checks.map((c) => c.status),
    );
    assert.match(result.source, /Yerel görsel model/);
  }
  const token = (await (await post(admin, "share")).json()).token;
  const read = () =>
    fetch(api + "?advisor", { headers: { "x-advisor": token } });
  assert.equal((await (await read()).json()).length, 1);
  await post(admin, "revoke");
  assert.equal((await read()).status, 403);
  assert.match(
    (await (await post(s, "ask", { note: "IMEI nedir?" })).json()).answer,
    /Lütfen stajla ilgili bir soru sorun/,
  );
  const note = "Staj helikopterde yapılır mı?";
  await post(s, "ask", { note });
  const q = (await state(admin)).questions[0];
  await post(admin, "answer", { id: q.id, note: "Örnek cevap" });
  const before = await state(s);
  const lastNote = before.inbox[0];
  assert.equal(lastNote.thread, q.thread);
  assert.ok(lastNote.created && before.unread > 0);
  await post(other, "seen", { id: lastNote.id });
  assert.equal((await state(s)).unread, before.unread);
  await post(s, "seen", { id: lastNote.id });
  assert.equal((await state(s)).unread, before.unread - 1);
  await post(s, "seenAll", { id: lastNote.id });
  assert.equal((await state(s)).unread, 0);
  assert.match(
    (await (await post(s, "ask", { note })).json()).answer,
    /Örnek cevap/,
  );
  await post(admin, "version", { id: 0, Şablon: await file(0) });
  const ver = (await state("")).versions[0];
  await post(admin, "version", { id: 0, Şablon: await file(1) });
  assert.equal((await get("", "?version=" + ver.id)).status, 404);
  const scan = async (name, as) =>
    new File([await (await get("", "?sample=" + name)).arrayBuffer()], as);
  const real = {
    company: "Örnek",
    start: "2027-07-05",
    end: "2027-08-02",
    read: "on",
    consent: "on",
    Excel: await scan("ek3", "ek3.xlsx"),
  };
  const latest = async (c) =>
    (await state(c)).rows.reduce((a, b) => (a.id > b.id ? a : b));
  await post(s, "apply", { ...real, Form: await scan("imzasiz", "a.pdf") });
  const unsigned = await latest(s);
  assert.equal(unsigned.status, "error");
  assert.equal(
    JSON.parse(unsigned.report).checks.find((c) => c.id === 22).status,
    "FAIL",
  );
  await post(s, "apply", {
    ...real,
    id: unsigned.id,
    Form: await scan("tarama", "b.pdf"),
  });
  assert.equal((await latest(s)).status, "review");
  await post(other, "apply", { ...real, Form: await scan("tarama", "c.pdf") });
  const borrowed = await latest(other);
  assert.equal(borrowed.status, "error");
  assert.ok(borrowed.ek3.some((x) => /numara/.test(x)));
  const archive = new File(
    ["soru;cevap\nGemide staj olur mu?;Mühendis varsa olur."],
    "a.csv",
  );
  const blank = await post(other, "apply", {
    ...real,
    demo: "on",
    Form: await scan("tarama", "d.pdf"),
  });
  assert.ok(blank.ok && (await latest(other)).ek3.length);
  assert.ok((await state(admin)).access.length);
  assert.equal((await state(s)).access, undefined);
  const guess = { email: "uye@example.test", password: "yanlis" };
  for (let i = 0; i < 8; i++) await post("", "login", guess, false);
  const locked = await post(
    "",
    "login",
    { ...guess, password: "Demo-uye" },
    false,
  );
  assert.equal(locked.status, 429);
  assert.match(
    (await get()).headers.get("content-security-policy"),
    /frame-ancestors 'self'/,
  );
  await post(s, "importQA", { Arşiv: archive }, false);
  await post(admin, "importQA", { Arşiv: archive });
  assert.match(
    (await (await post(other, "ask", { note: "Gemide staj olur mu?" })).json())
      .answer,
    /Mühendis varsa/,
  );
  assert.match(
    (await get(s, "?export=approved&ids=2")).headers.get("content-type"),
    /json/,
  );
  console.log(
    "Başvuru, erişim, iki üye, 10 kayıtlık Excel, defter, aktarım, asistan ve şablon testleri geçti.",
  );
} finally {
  app.kill("SIGTERM");
}
