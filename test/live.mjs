// Diski silinen sunucu: kod, kayıtlar ve sorular Postgres'teki şifreli kopyadan döner.
// VAULT_URL ile boş bir Postgres veritabanı verilir.
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";
const vault = process.env.VAULT_URL;
if (!vault) throw Error("VAULT_URL gerekir.");
const code = "KLMN-PQRS-2345";
const dir = mkdtempSync(join(tmpdir(), "canli-"));
const url = "http://127.0.0.1:33340/api";
async function serve(name) {
  const child = spawn(process.execPath, ["scripts/canli.mjs"], {
    stdio: ["ignore", "inherit", "inherit"],
    env: {
      ...process.env,
      PORT: "33340",
      STAJ_HOST: "127.0.0.1",
      STAJ_DB: join(dir, name),
      STAJ_KEY: "deneme-anahtari-deneme-anahtari-1",
      STAJ_SAMPLES: "1",
      STAJ_CHAIR_CODE: code,
      STAJ_CHAIR_EMAIL: "yok",
      BREVO_API_KEY: "yok",
      MAIL_FROM: "yok",
      OPENAI_API_KEY: "yok",
      SMTP_URL: "",
    },
  });
  for (let i = 0; i < 80; i++) {
    if ((await fetch(url).catch(() => null))?.ok) return child;
    await new Promise((r) => setTimeout(r, 400));
  }
  throw Error("Sunucu açılmadı.");
}
const halt = (child) =>
  new Promise((r) => {
    child.on("exit", r);
    child.kill("SIGTERM");
  });
async function post(cookie, action, args = {}, ok = true) {
  const body = new FormData();
  body.set("action", action);
  for (const [k, v] of Object.entries(args)) body.append(k, v);
  const res = await fetch(url, {
    method: "POST",
    headers: { "x-staj": "1", cookie },
    body,
  });
  const out = await res.json();
  assert.equal(res.ok, ok, action + " " + JSON.stringify(out));
  return {
    ...out,
    cookie: res.headers.get("set-cookie")?.split(";")[0],
  };
}
const state = async (cookie) =>
  (await fetch(url, { headers: { cookie } })).json();
let site = await serve("bir.sqlite");
try {
  await post("", "chairLogin", { code: "YANLIS-KOD-1" }, false);
  await post("", "login", { email: "", password: code }, false);
  await post(
    "",
    "login",
    { email: "hoca@example.test", password: "Demo-hoca" },
    false,
  );
  const chair = (await post("", "chairLogin", { code: "klmn pqrs 2345" }))
    .cookie;
  const v = await state(chair);
  assert.equal(v.user.coded, 1);
  assert.equal(v.user.admin, 1);
  assert.equal(v.rows.length, 15);
  assert.ok(v.live);
  assert.ok(v.questions.length >= 3);
  await post(chair, "password", { current: code, password: "x" }, false);
  const review = v.rows.find((r) => r.status === "review");
  await post(chair, "approve", { id: review.id });
  const next = (await post(chair, "chairCode")).code;
  assert.match(next, /^(?:[A-Z2-9]{4}-){2}[A-Z2-9]{4}$/);
  assert.equal((await state(chair)).user, undefined);
  await new Promise((r) => setTimeout(r, 1500));
  await halt(site);
  site = await serve("iki.sqlite");
  await post("", "chairLogin", { code }, false);
  const again = (await post("", "chairLogin", { code: next })).cookie;
  const w = await state(again);
  assert.equal(w.rows.find((r) => r.id === review.id).status, "approved");
  assert.equal(w.rows.length, 15);
  assert.ok(
    !readFileSync(join(dir, "iki.sqlite")).includes("Komisyon Başkanı"),
  );
  for (let i = 0; i < 10; i++)
    await post("", "chairLogin", { code: "YANLIS-KOD-1" }, false);
  await post("", "chairLogin", { code: next }, false);
  console.log("Kodla giriş, sınır ve yeniden açılışta kalıcılık doğrulandı.");
} finally {
  await halt(site);
}
