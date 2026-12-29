// Yetkisiz istek, aşırı yük ve silme sonrası kalan iz denemeleri.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import { deflateSync } from "node:zlib";
import Database from "better-sqlite3-multiple-ciphers";
const file = join(mkdtempSync(join(tmpdir(), "guvenlik-")), "a.sqlite");
const url = "http://127.0.0.1:33270/api";
let log = "";
const app = spawn(
  process.execPath,
  [
    "node_modules/next/dist/bin/next",
    "start",
    "-H",
    "127.0.0.1",
    "-p",
    "33270",
  ],
  {
    env: {
      ...process.env,
      STAJ_DEMO: "",
      STAJ_GUEST: "",
      STAJ_KEY: "",
      STAJ_DB: file,
      SMTP_URL: "",
      OPENAI_API_KEY: "",
      TELEGRAM_BOT_TOKEN: "",
    },
  },
);
app.stdout.on("data", (d) => (log += d));
app.stderr.on("data", (d) => (log += d));
const state = async (cookie = "") =>
  (await fetch(url, { headers: { cookie } })).json();
async function send(cookie, action, args = {}) {
  const f = new FormData();
  f.set("action", action);
  for (const [k, v] of Object.entries(args)) f.append(k, v);
  const res = await fetch(url, {
    method: "POST",
    headers: { cookie, "x-staj": "1" },
    body: f,
  });
  return {
    status: res.status,
    ...(await res.json()),
    cookie: res.headers.get("set-cookie")?.split(";")[0],
  };
}
try {
  let first;
  for (let i = 0; i < 60; i++) {
    first = await fetch(url).catch(() => null);
    if (first?.ok) break;
    await new Promise((r) => setTimeout(r, 400));
  }
  for (const h of [
    "content-security-policy",
    "strict-transport-security",
    "x-content-type-options",
    "x-frame-options",
  ])
    assert.ok(first.headers.get(h), h);
  const chair = (
    await send("", "setup", {
      name: "Başkan Deneme",
      email: "baskan@okul.example",
      password: "uzun-bir-cumle-7",
      informed: "on",
      code: log.match(/kurulum kodu: (\d{8})/)[1],
    })
  ).cookie;
  const account = (n) => ({
    name: "Öğrenci " + "ABCD"[n] + "eneme",
    no: "20231370910" + n,
    email: "kisi" + n + "@okul.example",
    password: "mavi-kalem-4" + n,
    informed: "on",
  });
  const a = (await send("", "register", account(1))).cookie;
  const b = (await send("", "register", account(2))).cookie;
  assert.ok(chair && a && b);

  // Oturumsuz büyük veya boyutsuz gövde okunmadan geri çevrilir.
  const large = "x".repeat(200_000);
  assert.equal((await send("", "login", { email: large })).status, 413);
  const chunked = await fetch(url, {
    method: "POST",
    duplex: "half",
    headers: { "x-staj": "1", cookie: a },
    body: new Blob([large]).stream(),
  });
  assert.equal(chunked.status, 411);
  const plain = await fetch(url, { method: "POST", body: new FormData() });
  assert.equal(plain.status, 400);

  // Kayıt B öğrencisinin. A ve oturumsuz kişi hiçbir işlemi yapamaz.
  const db = new Database(file, { timeout: 8000 });
  db.pragma("cipher='sqlcipher'");
  db.pragma("key='" + readFileSync(file + ".key", "utf8") + "'");
  const owner = db
    .prepare("SELECT id FROM users WHERE no='202313709102'")
    .get().id;
  const add = db.prepare(
    "INSERT INTO apps(id,owner,company,start,end,paid,status,received) VALUES(?,?,'Eski Firma','2019-07-01','2019-07-26',0,?,1)",
  );
  add.run(1, owner, "accepted");
  db.prepare(
    "INSERT INTO files(app,kind,ext,data) VALUES(1,'Form','pdf',?),(1,'Sicil','pdf',?)",
  ).run(Buffer.from("%PDF-gizli"), Buffer.from("%PDF-gizli"));
  const actions = [
    ...new Set(
      [
        ...readFileSync("app/api/route.ts", "utf8").matchAll(
          /action === "(\w+)"|"(\w+)"(?=[^\]\n]*\]\.includes\(action\))/g,
        ),
      ].map((m) => m[1] || m[2]),
    ),
  ];
  assert.ok(actions.length > 35, actions.length);
  const open = [
    "login",
    "register",
    "forgot",
    "resend",
    "verify",
    "reset",
    "setup",
    "ask",
    "logout",
    "seen",
    "seenAll",
    "pref",
    "deleteRequest",
    "password",
  ];
  const mark = () =>
    JSON.stringify(
      ["apps", "settings", "files", "terms", "opinions", "incidents"].map((t) =>
        db.prepare("SELECT * FROM " + t).all(),
      ),
    );
  const before = mark();
  for (const action of actions.filter((x) => !open.includes(x)))
    for (const who of [a, "", "staj=" + "0".repeat(64)]) {
      const r = await send(who, action, {
        id: 1,
        selected: 1,
        note: "x",
        name: "x",
        allowed: "on",
        on: "on",
        years: 1,
        address: "x@okul.example",
        confirm: "SİL",
        role: "chair",
      });
      assert.ok(r.status >= 400, action + " " + r.status);
    }
  assert.equal(mark(), before);
  for (const q of ["file=1", "file=2", "export=done", "advisor", "mydata"]) {
    const get = (cookie) => fetch(url + "?" + q, { headers: { cookie } });
    assert.ok((await get("")).status >= 400, q);
    if (q !== "mydata") {
      const r = await get(a);
      assert.ok(
        r.status >= 400 ||
          !(await r.text()).match(/gizli|Eski Firma|202313709102/),
        q,
      );
    }
  }
  // Belge sahibi kendi formunu açar ama sicil fişini göremez.
  const own = (n) => fetch(url + "?file=" + n, { headers: { cookie: b } });
  assert.equal((await own(1)).status, 200);
  assert.equal((await own(2)).status, 404);

  // Yönerge md. 7/f görüşü komisyonda kalır.
  assert.equal(
    (await send(chair, "opinion", { id: 1, name: "Dr. X", note: "Uygun" }))
      .status,
    400,
  );
  assert.equal(
    (
      await send(chair, "opinion", {
        id: 1,
        name: "Dr. X",
        note: "Gizli görüş",
        allowed: "on",
      })
    ).status,
    200,
  );
  assert.equal((await state(chair)).rows[0].opinions.length, 1);
  assert.ok(!JSON.stringify(await state(b)).includes("Gizli görüş"));

  // Açılınca belleği dolduran PDF hemen reddedilir.
  const bomb = Buffer.concat([
    Buffer.from(
      "%PDF-1.5\n1 0 obj\n<</Type/ObjStm/N 1/First 4/Filter/FlateDecode>>\nstream\n",
    ),
    deflateSync(Buffer.alloc(300 * 1024 * 1024)),
    Buffer.from("\nendstream\nendobj\n%%EOF"),
  ]);
  const t = Date.now();
  const refused = await send(a, "apply", {
    consent: 1,
    read: 1,
    company: "X",
    start: "2027-07-05",
    end: "2027-07-30",
    Form: new File([bomb], "a.pdf"),
    Excel: new File([readFileSync("belgeler/ornek/ornek-ek-3.xlsx")], "e.xlsx"),
  });
  assert.equal(refused.status, 400);
  assert.ok(Date.now() - t < 5000);

  // Silinen öğrencinin sorusu komisyon bildiriminde de kalmaz.
  await send(a, "ask", { note: "Staj yerimde mor zürafa bakıcılığı var mı?" });
  assert.match(JSON.stringify((await state(chair)).inbox), /mor zürafa/);
  assert.equal(
    (await send(a, "deleteRequest", { password: "mavi-kalem-41" })).status,
    200,
  );
  assert.doesNotMatch(JSON.stringify(await state(chair)), /mor zürafa/);

  // Saklama süresi dolunca son kaydı silinen öğrencinin adı da silinir.
  add.run(2, owner, "done");
  const wipe = (id) => send(chair, "destroy", { selected: id, confirm: "SİL" });
  assert.equal((await wipe(1)).status, 200);
  assert.ok((await state(b)).user);
  assert.equal((await wipe(2)).status, 200);
  assert.equal((await state(b)).user, undefined);
  assert.doesNotMatch(JSON.stringify(await state(chair)), /202313709102/);
  db.close();

  // Farklı hesaplarda parola denemek ve oturumsuz soru yağdırmak sınırlıdır.
  let stopped = 0;
  for (let i = 0; i < 62 && !stopped; i++)
    if (
      (
        await send("", "login", {
          email: "deneme" + i + "@okul.example",
          password: "ayni-parola-1",
        })
      ).status === 429
    )
      stopped = i;
  assert.equal(stopped, 60);
  stopped = 0;
  for (let i = 0; i < 125 && !stopped; i++)
    if ((await send("", "ask", { note: "Staj kaç gün?" })).status === 429)
      stopped = i;
  assert.equal(stopped, 120);
  console.log(
    actions.length +
      " işlemde yetki, boyut, deneme sınırı, zararlı PDF ve silme doğrulandı.",
  );
} finally {
  app.kill("SIGTERM");
  await once(app, "exit");
}
