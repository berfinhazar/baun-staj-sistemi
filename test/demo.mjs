// Demo alanının gerçek siteden ayrı olduğunu ve yeni komisyon işlerini doğrular.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import Database from "better-sqlite3-multiple-ciphers";
const dir = mkdtempSync(join(tmpdir(), "demo-test-"));
const R = "http://127.0.0.1:33260/api",
  D = "http://127.0.0.1:33261/api";
let log = "";
const app = spawn(process.execPath, ["scripts/baslat.mjs"], {
  env: {
    ...process.env,
    PORT: "33260",
    STAJ_DEMO: "",
    STAJ_KEY: "",
    STAJ_DB: join(dir, "gercek.sqlite"),
    STAJ_DEMO_DB: join(dir, "demo.sqlite"),
    // Demo süreci bunları görmemeli.
    OPENAI_API_KEY: "sk-deneme",
    SMTP_URL: "smtp://127.0.0.1:9",
    MAIL_FROM: "staj@okul.example",
    TELEGRAM_BOT_TOKEN: "1:deneme",
  },
});
app.stdout.on("data", (d) => (log += d));
app.stderr.on("data", (d) => (log += d));
const state = async (url, cookie = "") =>
  (await fetch(url, { headers: { cookie } })).json();
async function post(url, cookie, action, args = {}, ok = true) {
  const f = new FormData();
  f.set("action", action);
  for (const [k, v] of Object.entries(args)) f.append(k, v);
  const res = await fetch(url, {
    method: "POST",
    headers: { cookie, "x-staj": "1" },
    body: f,
  });
  const out = await res.json();
  assert.equal(res.ok, ok, action + " " + JSON.stringify(out));
  return { ...out, cookie: res.headers.get("set-cookie")?.split(";")[0] };
}
try {
  for (const url of [R, D])
    for (let i = 0; ; i++) {
      if ((await fetch(url).catch(() => null))?.ok) break;
      assert.ok(i < 60, log);
      await new Promise((r) => setTimeout(r, 400));
    }
  // Ayrım: gerçek sitede parolasız giriş yok, oturumlar birbirine geçmez.
  const real = await state(R),
    open = await state(D);
  assert.equal(real.demo, false);
  assert.equal(real.demoUrl, "http://127.0.0.1:33261");
  assert.ok(real.mail && real.chatModel);
  assert.ok(open.guest && !open.mail && !open.chatModel);
  await post(R, "", "visit", { role: "chair" }, false);
  await post(R, "", "teacherLogin", {}, false);
  await post(
    R,
    "",
    "login",
    { email: "hoca@example.test", password: "Demo-hoca" },
    false,
  );
  const chair = (
    await post(R, "", "setup", {
      name: "Başkan Deneme",
      email: "baskan@okul.example",
      password: "uzun-bir-cumle-7",
      informed: "on",
      code: log.match(/kurulum kodu: (\d{8})/)[1],
    })
  ).cookie;
  const hoca = (await post(D, "", "visit", { role: "chair" })).cookie;
  assert.notEqual(chair.split("=")[0], hoca.split("=")[0]);
  const token = (c) => c.split("=")[1];
  for (const [url, own, other] of [
    [R, chair, hoca],
    [D, hoca, chair],
  ]) {
    assert.ok((await state(url, own)).user);
    assert.equal((await state(url, other)).user, undefined);
    const forged = own.split("=")[0] + "=" + token(other);
    assert.equal((await state(url, forged)).user, undefined);
    await post(url, forged, "research", { on: "on" }, false);
    assert.equal(
      (await fetch(url + "?file=1", { headers: { cookie: forged } })).status,
      401,
    );
  }
  assert.equal((await state(R, chair)).rows.length, 0);
  assert.notEqual(
    readFileSync(join(dir, "gercek.sqlite.key"), "utf8"),
    readFileSync(join(dir, "demo.sqlite.key"), "utf8"),
  );
  for (const a of ["register", "forgot", "password"])
    await post(D, hoca, a, { email: "x@okul.example" }, false);
  await post(D, hoca, "pref", { channel: "PUSH" }, false);

  // Demo her aşamadan örnek gösterir.
  let v = await state(D, hoca);
  const of = (id) => v.rows.find((r) => r.id === id);
  assert.equal(v.rows.length, 15);
  assert.ok(new Set(v.rows.map((r) => r.status)).size >= 11);
  assert.equal(v.questions.length, 4);
  assert.deepEqual(v.results, [{ due: "2026-12-20", n: 2 }]);

  // Toplu sicil: numara okunur, fiş doğru öğrenciye gider, tekrarı eklenmez.
  const slip = new File(
    [readFileSync("belgeler/ornek/ornek-sicil.pdf")],
    "f.pdf",
  );
  assert.equal(of(1).received, 0);
  // Defter yüklenmeden fiş alınmaz.
  const early = await post(D, hoca, "slipAuto", { Sicil: slip });
  assert.match(early.unmatched, /defterini henüz yüklemedi/);
  await post(D, hoca, "receive", { id: 1 }, false);
  const db = new Database(join(dir, "demo.sqlite"), { timeout: 8000 });
  db.pragma("cipher='sqlcipher'");
  db.pragma("key='" + readFileSync(join(dir, "demo.sqlite.key"), "utf8") + "'");
  const stage = (s) => db.prepare("UPDATE apps SET status=? WHERE id=1").run(s);
  stage("book");
  const auto = await post(D, hoca, "slipAuto", { Sicil: slip });
  assert.equal(auto.name, "Deniz Örnek", JSON.stringify(auto));
  v = await state(D, hoca);
  assert.equal(of(1).received, 1);
  assert.equal(JSON.parse(of(1).slip).grades.length, 5);
  await post(D, hoca, "slipAuto", { Sicil: slip });
  const count = (r) =>
    JSON.parse(r.files).filter((f) => f.kind === "Sicil").length;
  assert.equal(count(of(1)), 1);
  stage("active");
  const blank = new File(
    [readFileSync("belgeler/ornek/taranmis-ek-1.pdf")],
    "b.pdf",
  );
  assert.ok((await post(D, hoca, "slipAuto", { Sicil: blank })).unmatched);
  const byHand = await post(D, hoca, "slipAuto", { id: 4, Sicil: blank });
  assert.equal(byHand.name, "Asya Ateş");

  // Usulsüzlük kaydı onayı durdurur, öğrenci görmez.
  const pupil = (await post(D, "", "visit", { role: "student" })).cookie;
  await post(D, hoca, "incident", { id: 6, note: "Kaşe farklı" });
  await post(D, hoca, "incident", { id: 1, note: "Gizli bulgu" });
  await post(D, hoca, "finalize", { id: 6 }, false);
  await post(D, hoca, "incidentClose", { id: 6, note: "Firma doğruladı" });
  await post(D, hoca, "finalize", { id: 6 });
  await post(D, hoca, "transfer", { id: 6 });
  const seen = await state(D, pupil);
  assert.equal(seen.rows.length, 1);
  assert.ok(!JSON.stringify(seen).includes("Gizli bulgu"));
  assert.equal(seen.results, undefined);
  await post(D, pupil, "incident", { id: 1, note: "x" }, false);
  await post(D, pupil, "slipAuto", { Sicil: slip }, false);
  await post(D, pupil, "term", { year: 2028 }, false);
  // Biten stajda bildirge sorulmaz, hatırlatma bir kez gelir.
  await post(D, pupil, "insured", { id: 1 }, false);
  assert.equal(
    seen.inbox.filter((n) => /Defterini tek PDF/.test(n.message)).length,
    1,
  );

  // Süren stajda öğrenci bildirgeyi görmediğini bildirir, komisyon haber alır.
  db.prepare("UPDATE apps SET end='2099-01-01' WHERE id=1").run();
  db.close();
  await post(D, pupil, "uninsured", { id: 1 });
  v = await state(D, hoca);
  assert.equal(of(1).insured, 2);
  assert.ok(
    v.inbox.some((n) =>
      n.message.startsWith("İşe giriş bildirgesi görünmüyor"),
    ),
  );
  await post(D, pupil, "insured", { id: 1 });
  assert.equal((await state(D, pupil)).rows[0].insured, 1);
  await post(D, pupil, "insured", { id: 2 }, false);

  // Takvim: eksik ve ters tarih kabul edilmez, kaydedilen hemen geçerli olur.
  const t = {
    year: 2026,
    open: "2026-07-15",
    fall: "2026-09-14",
    school0: "2026-07-27",
    school1: "2026-09-02",
    feast0: "2026-05-26",
    feast1: "2026-05-30",
    book: "2026-10-30",
    exam: "2027-01-20",
  };
  await post(D, hoca, "term", { ...t, fall: "2026-02-31" }, false);
  await post(D, hoca, "term", { ...t, fall: "2026-07-01" }, false);
  await post(D, hoca, "term", t);
  v = await state(D, hoca);
  assert.equal(v.results[0].due, "2027-01-05");
  assert.equal(v.terms.length, 1);

  // Sıfırlama örnekleri geri getirir, gerçek siteye dokunmaz.
  const again = (await post(D, hoca, "demoReset", { role: "chair" })).cookie;
  assert.equal((await state(D, hoca)).user, undefined);
  v = await state(D, again);
  assert.equal(of(6).status, "accepted");
  assert.equal(count(of(1)), 0);
  assert.ok((await state(R, chair)).user);
  await post(R, chair, "demoReset", {}, false);

  // Demo, gerçek hesap bulunan bir veritabanıyla açılmaz.
  const wrong = spawn(
    process.execPath,
    [
      "node_modules/next/dist/bin/next",
      "start",
      "-H",
      "127.0.0.1",
      "-p",
      "33262",
    ],
    {
      env: {
        ...process.env,
        STAJ_DEMO: "1",
        STAJ_GUEST: "1",
        STAJ_DB: join(dir, "gercek.sqlite"),
      },
    },
  );
  let status = 0;
  for (let i = 0; i < 40 && !status; i++) {
    status = (
      await fetch("http://127.0.0.1:33262/api").catch(() => ({ status: 0 }))
    ).status;
    if (!status) await new Promise((r) => setTimeout(r, 300));
  }
  wrong.kill("SIGTERM");
  assert.equal(status, 500);
  console.log("Demo ayrımı, toplu sicil, takvim ve usulsüzlük doğrulandı.");
} finally {
  app.kill("SIGTERM");
  await once(app, "exit");
}
