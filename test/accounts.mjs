// Gerçek kullanım: kurulum, kayıt, e-posta kodu, parola, şifreleme ve silme.
import assert from "node:assert/strict";
import { spawn, execFileSync } from "node:child_process";
import { createServer } from "node:net";
import { mkdtempSync, readFileSync, renameSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import Database from "better-sqlite3-multiple-ciphers";
const dir = mkdtempSync(join(tmpdir(), "hesap-test-"));
let message = "",
  posted = "";
const mail = createServer((socket) => {
  socket.setEncoding("utf8");
  socket.write("220 localhost ready\r\n");
  let buffer = "",
    reading = false;
  socket.on("data", (data) => {
    buffer += data;
    while (buffer.includes("\r\n")) {
      const at = buffer.indexOf("\r\n"),
        line = buffer.slice(0, at);
      buffer = buffer.slice(at + 2);
      if (reading && line !== ".") {
        message += line + "\n";
        posted += line + "\n";
        continue;
      }
      let reply = "250 OK";
      if (line.startsWith("EHLO")) reply = "250-localhost\r\n250 AUTH PLAIN";
      if (line.startsWith("AUTH"))
        reply = Buffer.from(line.split(" ")[2] || "", "base64")
          .toString()
          .endsWith("\0dogru-sifre")
          ? "235 OK"
          : "535 Bad credentials";
      if (reading) reading = false;
      else if (line === "DATA") {
        reading = true;
        message = "";
        reply = "354 Send";
      } else if (line === "QUIT") return socket.end("221 bye\r\n");
      socket.write(reply + "\r\n");
    }
  });
});
mail.listen(0, "127.0.0.1");
await once(mail, "listening");
const running = [];
async function serve(port, name, env = {}) {
  const app = spawn(
    process.execPath,
    [
      "node_modules/next/dist/bin/next",
      "start",
      "-H",
      "127.0.0.1",
      "-p",
      "" + port,
    ],
    {
      env: {
        ...process.env,
        STAJ_DEMO: "",
        STAJ_KEY: "",
        STAJ_DB: join(dir, name),
        SMTP_URL: "",
        MAIL_FROM: "",
        OPENAI_API_KEY: "",
        TELEGRAM_BOT_TOKEN: "",
        ...env,
      },
    },
  );
  const me = { url: "http://127.0.0.1:" + port + "/api", log: "", app };
  running.push(app);
  app.stdout.on("data", (d) => (me.log += d));
  app.stderr.on("data", (d) => (me.log += d));
  for (let i = 0; i < 60; i++) {
    if ((await fetch(me.url).catch(() => null))?.ok) return me;
    await new Promise((r) => setTimeout(r, 500));
  }
  throw Error("Sunucu açılmadı " + me.log);
}
const halt = async (me) => {
  me.app.kill("SIGTERM");
  await once(me.app, "exit");
};
const state = async (me, cookie = "") =>
  (await fetch(me.url, { headers: { cookie } })).json();
async function post(me, cookie, action, args = {}, ok = true) {
  const data = new FormData();
  data.set("action", action);
  for (const [k, v] of Object.entries(args))
    for (const x of [].concat(v)) data.append(k, x);
  const res = await fetch(me.url, {
    method: "POST",
    headers: { cookie, "x-staj": "1" },
    body: data,
  });
  const out = await res.json();
  assert.equal(
    res.ok,
    ok,
    action + " " + res.status + " " + JSON.stringify(out),
  );
  return {
    ...out,
    status: res.status,
    cookie: res.headers.get("set-cookie")?.split(";")[0],
  };
}
const student = {
  name: "Selin Deneme",
  no: "202313709101",
  email: "Selin@okul.example",
  password: "mavi-kalem-42",
  informed: "on",
};
const chairman = {
  name: "Başkan Deneme",
  email: "baskan@okul.example",
  password: "uzun-bir-cumle-7",
  informed: "on",
};
async function plainServer() {
  const me = await serve(33231, "a.sqlite");
  const first = await state(me);
  assert.equal(first.setup, true);
  assert.equal(first.demo, false);
  const code = me.log.match(/kurulum kodu: (\d{8})/)[1];
  // Örnek parolalar gerçek kurulumda çalışmaz.
  await post(
    me,
    "",
    "login",
    { email: "hoca@example.test", password: "Demo-hoca" },
    false,
  );
  await post(me, "", "setup", { ...chairman, code: "00000000" }, false);
  const chair = (await post(me, "", "setup", { ...chairman, code })).cookie;
  assert.equal((await state(me)).setup, false);
  await post(
    me,
    "",
    "setup",
    { ...chairman, email: "x@okul.example", code },
    false,
  );
  assert.equal((await state(me, chair)).user.admin, 1);

  await post(me, "", "register", { ...student, password: "kisa" }, false);
  await post(me, "", "register", { ...student, password: "1234567890" }, false);
  await post(
    me,
    "",
    "register",
    { ...student, password: "selin-selin9" },
    false,
  );
  await post(me, "", "register", { ...student, no: "123" }, false);
  await post(me, "", "register", { ...student, informed: "" }, false);
  await post(
    me,
    "",
    "register",
    { ...student, email: "a@example.test" },
    false,
  );
  const s = (
    await post(me, "", "register", { ...student, admin: "1", role: "chair" })
  ).cookie;
  assert.equal((await state(me, s)).user.admin, 0);
  await post(
    me,
    "",
    "register",
    { ...student, email: "baska@okul.example" },
    false,
  );
  await post(
    me,
    "",
    "register",
    { ...student, no: "202313709102", email: "SELIN@okul.example" },
    false,
  );
  await post(me, "", "forgot", { email: student.email }, false);

  for (const a of [
    "staffAdd",
    "chairCode",
    "resume",
    "mailbox",
    "mailTest",
    "mailOff",
    "temporary",
    "removeUser",
    "retain",
    "destroy",
    "removeSamples",
  ])
    await post(
      me,
      s,
      a,
      { id: 1, name: "Başkan Deneme", years: "1", email: "k@okul.example" },
      false,
    );

  const s2 = (await post(me, "", "login", student)).cookie;
  await post(
    me,
    s,
    "password",
    { current: "yanlis", password: "yeni-parola-88" },
    false,
  );
  await post(me, s, "password", {
    current: student.password,
    password: "yesil-defter-88",
  });
  assert.equal((await state(me, s2)).user, undefined);
  assert.ok((await state(me, s)).user);
  await post(me, "", "login", student, false);

  const office = await state(me, chair);
  const row = office.accounts.find((a) => a.no === student.no);
  assert.equal(row.verified, 0);
  assert.equal(row.hash, undefined);
  const given = await post(me, chair, "temporary", { id: row.id });
  assert.equal((await state(me, s)).user, undefined);
  const t = (
    await post(me, "", "login", {
      email: student.email,
      password: given.password,
    })
  ).cookie;
  assert.equal((await state(me, t)).user.must, 1);
  await post(me, t, "apply", {}, false);
  assert.equal(
    (await fetch(me.url + "?mydata", { headers: { cookie: t } })).status,
    403,
  );
  await post(me, t, "password", {
    current: given.password,
    password: "turuncu-masa-31",
  });
  assert.equal((await state(me, t)).user.must, 0);

  const staff = await post(me, chair, "staffAdd", {
    name: "Üye Deneme",
    email: "uye@okul.example",
    role: "member",
  });
  const m = (
    await post(me, "", "login", {
      email: "uye@okul.example",
      password: staff.password,
    })
  ).cookie;
  await post(me, m, "password", {
    current: staff.password,
    password: "kirmizi-cati-55",
  });
  const seen = await state(me, m);
  assert.equal(seen.lead, true);
  assert.equal(seen.accounts, undefined);
  for (const a of [
    "staffAdd",
    "chairCode",
    "resume",
    "mailbox",
    "mailTest",
    "mailOff",
    "temporary",
    "removeUser",
    "retain",
    "destroy",
    "address",
    "share",
    "research",
  ])
    await post(
      me,
      m,
      a,
      { id: row.id, name: student.name, years: "1", address: "a@b.example" },
      false,
    );

  const zip = await fetch(me.url + "?mydata", { headers: { cookie: t } });
  assert.match(
    Buffer.from(await zip.arrayBuffer()).toString("utf8"),
    /Selin Deneme/,
  );
  await post(me, t, "deleteRequest", { password: "yanlis" }, false);
  await post(me, t, "deleteRequest", { password: "turuncu-masa-31" });
  assert.equal((await state(me, t)).user, undefined);
  const after = await state(me, chair);
  assert.equal(
    after.accounts.some((a) => a.no === student.no),
    false,
  );
  assert.match(after.destructions[0].what, /kendi hesabını sildi/);

  // Demo alanı kapalıyken parolasız giriş yoktur.
  await post(me, "", "visit", { role: "chair" }, false);

  // Dosya şifreli, anahtar kaybolursa sessizce yenisi üretilmez.
  const raw = readFileSync(join(dir, "a.sqlite"));
  assert.equal(raw.includes("SQLite format 3"), false);
  assert.equal(raw.includes("baskan@okul.example"), false);
  const copy = join(dir, "yedek.sqlite");
  execFileSync(process.execPath, ["scripts/yedek.mjs", copy], {
    env: { ...process.env, STAJ_KEY: "", STAJ_DB: join(dir, "a.sqlite") },
  });
  const db = new Database(copy);
  db.pragma("cipher='sqlcipher'");
  db.pragma("key='" + readFileSync(join(dir, "a.sqlite.key"), "utf8") + "'");
  assert.equal(db.prepare("SELECT count(*) n FROM users").get().n, 2);
  db.close();
  await halt(me);
  renameSync(join(dir, "a.sqlite.key"), join(dir, "sakli"));
  await assert.rejects(serveFails());
  async function serveFails() {
    const broken = await Promise.race([
      serve(33233, "a.sqlite"),
      new Promise((_, no) => setTimeout(() => no(Error("açılmadı")), 6000)),
    ]);
    return broken;
  }
}
async function mailServer() {
  // Eski sürümden kalan şifresiz dosya ilk açılışta şifrelenir.
  const old = new DatabaseSync(join(dir, "b.sqlite"));
  old.exec(
    "CREATE TABLE users(id INTEGER PRIMARY KEY,name TEXT,no TEXT,email TEXT UNIQUE,admin INTEGER,salt TEXT,hash BLOB);INSERT INTO users VALUES(1,'Eski Örnek','','hoca@example.test',1,'x',x'00');",
  );
  old.close();
  const me = await serve(33232, "b.sqlite", {
    SMTP_URL: "smtp://127.0.0.1:" + mail.address().port,
    MAIL_FROM: "staj@okul.example",
  });
  await state(me);
  assert.equal(
    readFileSync(join(dir, "b.sqlite")).includes("Eski Örnek"),
    false,
  );
  const code = () => message.match(/kodunuz (\d{6})/)[1];
  const made = await post(me, "", "register", student);
  assert.equal(made.verify, true);
  assert.equal(made.cookie, undefined);
  const wrong = code() === "123456" ? "123457" : "123456";
  await post(me, "", "verify", { email: student.email, code: wrong }, false);
  const again = await post(me, "", "login", student);
  assert.equal(again.verify, true);
  assert.equal(again.cookie, undefined);
  message = "";
  await post(me, "", "resend", { email: "yok@okul.example" });
  assert.equal(message, "");
  await post(me, "", "resend", { email: student.email });
  const s = (
    await post(me, "", "verify", { email: student.email, code: code() })
  ).cookie;
  assert.equal((await state(me, s)).user.verified, 1);
  message = "";
  await post(me, "", "forgot", { email: "yok@okul.example" });
  assert.equal(message, "");
  await post(me, "", "forgot", { email: student.email });
  const used = code();
  await post(me, "", "reset", {
    email: student.email,
    code: used,
    password: "yepyeni-anahtar-3",
  });
  assert.equal((await state(me, s)).user, undefined);
  await post(
    me,
    "",
    "reset",
    { email: student.email, code: used, password: "baska-anahtar-34" },
    false,
  );
  const reader = (
    await post(me, "", "login", {
      email: student.email,
      password: "yepyeni-anahtar-3",
    })
  ).cookie;
  const chair = (
    await post(me, "", "setup", {
      ...chairman,
      code: me.log.match(/kurulum kodu: (\d{8})/)[1],
    })
  ).cookie;
  assert.equal((await state(me, chair)).samples, 1);
  await post(me, chair, "removeSamples");
  assert.equal((await state(me, chair)).samples, 0);
  // Hesap ancak deneme iletisi giderse kaydedilir. Şifre geri dönmez.
  const box = {
    user: "gonderen@okul.example",
    host: "127.0.0.1",
    port: mail.address().port,
  };
  const bad = await post(
    me,
    chair,
    "mailbox",
    { ...box, pass: "yanlis" },
    false,
  );
  assert.match(bad.error, /uygulama şifresi/);
  assert.equal((await state(me, chair)).mailbox.fixed, true);
  await post(
    me,
    chair,
    "mailbox",
    { ...box, host: "10.0.0.1", pass: "x" },
    false,
  );
  message = "";
  await post(me, chair, "mailbox", { ...box, pass: "dogru-sifre" });
  assert.match(message, /From: gonderen@okul\.example/);
  assert.match(message, /To: baskan@okul\.example/);
  const shown = await state(me, chair);
  assert.deepEqual(shown.mailbox, { user: box.user, fixed: false });
  assert.ok(!JSON.stringify(shown).includes("dogru-sifre"));
  assert.ok(!readFileSync(join(dir, "b.sqlite")).includes("dogru-sifre"));
  await post(me, chair, "mailTest");
  // Soru gelince başkana, yanıt ve onayda öğrenciye e-posta gider.
  const until = async (re) => {
    for (let i = 0; i < 40 && !re.test(posted); i++)
      await new Promise((r) => setTimeout(r, 100));
    assert.match(posted, re);
  };
  const toStudent = /^To: selin@okul\.example/im,
    toChair = /^To: baskan@okul\.example/im;
  posted = "";
  await post(me, reader, "ask", { note: "Cumartesi günleri staj sayılır mı?" });
  await until(toStudent);
  await until(toChair);
  posted = "";
  const asked = (await state(me, chair)).questions[0];
  await post(me, chair, "answer", { id: asked.id, version: asked.version });
  await until(toStudent);
  assert.doesNotMatch(posted, toChair);
  // Uygulama içini seçen başkana e-posta gitmez.
  await post(me, chair, "pref", { channel: "WEB" });
  posted = "";
  await post(me, reader, "ask", { note: "Defteri ne zaman yüklerim?" });
  await until(toStudent);
  await new Promise((r) => setTimeout(r, 500));
  assert.doesNotMatch(posted, toChair);
  // Kod oluşunca başkanlık kodlu hesaba geçer, bildirim yalnız ona gider.
  await post(me, chair, "pref", { channel: "EMAIL", email: chairman.email });
  const { code: given } = await post(me, chair, "chairCode");
  assert.equal((await state(me, chair)).user.tech, 1);
  const next = (await post(me, "", "chairLogin", { code: given })).cookie;
  await post(me, next, "pref", {
    channel: "EMAIL",
    email: "yeni@okul.example",
  });
  posted = "";
  await post(me, reader, "ask", { note: "Sicil fişini sisteme kim yükler?" });
  await until(/^To: yeni@okul\.example/im);
  await new Promise((r) => setTimeout(r, 500));
  assert.doesNotMatch(posted, toChair);
  assert.ok((await state(me, next)).questions.length >= 3);
  await post(me, chair, "mailOff");
  assert.equal((await state(me, chair)).mailbox.fixed, true);
  await halt(me);
}
try {
  await Promise.all([plainServer(), mailServer()]);
  console.log(
    "Kurulum, kayıt, kod, parola, yetki, şifreleme, yedek ve silme doğrulandı.",
  );
} finally {
  for (const a of running) a.kill("SIGTERM");
  mail.close();
}
