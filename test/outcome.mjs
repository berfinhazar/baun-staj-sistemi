// Ret, itiraz, yurt dışı, üye kararı, sicil fişi, taranmış defter ve silme.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { calendar } from "../lib/rules.ts";
const url = "http://127.0.0.1:33224/api";
const app = spawn(
  process.execPath,
  [
    "node_modules/next/dist/bin/next",
    "start",
    "-H",
    "127.0.0.1",
    "-p",
    "33224",
  ],
  {
    stdio: "inherit",
    env: {
      ...process.env,
      STAJ_DEMO: "1",
      STAJ_DB: join(mkdtempSync(join(tmpdir(), "sonuc-test-")), "t.sqlite"),
      SMTP_URL: "",
      OPENAI_API_KEY: "",
      TELEGRAM_BOT_TOKEN: "",
      OLLAMA_URL: "http://127.0.0.1:9",
    },
  },
);
const state = async (cookie) =>
  (await fetch(url, { headers: { cookie } })).json();
async function post(cookie, action, args = {}, ok = true) {
  const data = new FormData();
  data.set("action", action);
  for (const [k, v] of Object.entries(args))
    for (const x of [].concat(v)) data.append(k, x);
  const res = await fetch(url, {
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
const sample = async (i, as = "a.pdf") =>
  new File([await (await fetch(url + "?sample=" + i)).arrayBuffer()], as);
try {
  for (let i = 0; i < 60; i++) {
    if ((await fetch(url).catch(() => null))?.ok) break;
    await new Promise((r) => setTimeout(r, 500));
  }
  const s = await login("ogrenci1", 1),
    late = await login("ogrenci12", 12),
    chair = await login("hoca", "hoca"),
    member = await login("uye", "uye");
  const row = async (c, id) => (await state(c)).rows.find((r) => r.id === id);
  // Üye, araştırma modu kapalıyken karar verir. Karar veren öğrenciye görünmez.
  assert.equal((await state(member)).lead, true);
  await post(member, "approve", { id: 12 });
  assert.match((await row(chair, 12)).history, /İkinci Üye/);
  assert.doesNotMatch((await row(late, 12)).history, /İkinci Üye/);
  await post(member, "simulate", { selected: 12 }, false);
  // Örnek 1 staj aşamasında başlar.
  await post(s, "Defter", { id: 1, Defter: await sample("defter") });
  await post(s, "object", { id: 1, note: "Erken" }, false);
  await post(member, "receive", { id: 1 });
  await Promise.all([
    post(member, "summarize", { id: 1 }),
    post(member, "Sicil", { id: 1, Sicil: await sample("sicil") }),
  ]);
  const seen = await row(member, 1);
  const summary = JSON.parse(seen.summary),
    slip = JSON.parse(seen.slip);
  assert.equal(summary.notes.length, 15);
  assert.match(summary.flags.join(" "), /13\.08\.2026/);
  assert.match(summary.flags.join(" "), /kopya/);
  assert.match(summary.flags.join(" "), /14\. sayfada kaşe/);
  assert.deepEqual(
    slip.grades.map((g) => g.value),
    ["A", "B", "A", "A", "C"],
  );
  const own = await row(s, 1);
  assert.equal(own.slip, undefined);
  assert.equal(own.summary, null);
  assert.doesNotMatch(own.files, /Sicil/);
  // Denetleme raporu öğrenciye görünmez, olumsuzken staj onaylanmaz.
  const visit = {
    id: 1,
    day: "2026-08-12",
    inspector: "Kurul",
    note: "Yerinde yok",
  };
  await post(
    member,
    "inspect",
    { ...visit, result: "no", day: "2026-09-12" },
    false,
  );
  await post(member, "inspect", { ...visit, result: "" }, false);
  await post(s, "inspect", { ...visit, result: "yes" }, false);
  await post(member, "inspect", {
    ...visit,
    result: "no",
    Denetim: await sample(0),
  });
  assert.equal((await row(s, 1)).inspections, undefined);
  assert.doesNotMatch((await row(s, 1)).files, /Denetim/);
  const report = JSON.parse((await row(chair, 1)).files).find(
    (f) => f.kind === "Denetim",
  );
  assert.equal(
    (await fetch(url + "?file=" + report.id, { headers: { cookie: s } }))
      .status,
    404,
  );
  await post(chair, "accept", { id: 1 });
  await post(chair, "finalize", { id: 1 }, false);
  // Kısmi ret, itiraz ve itirazın iki sonucu.
  for (const days of ["", "20", "-1", "2.5"])
    await post(chair, "refuse", { id: 1, days, note: "Eksik" }, false);
  await post(chair, "refuse", { id: 1, days: "12", note: "8 gün belgesiz" });
  const partial = await row(s, 1);
  assert.equal(partial.status, "rejected");
  assert.equal(partial.outcome.days, 12);
  assert.ok(partial.outcome.due > partial.outcome.at);
  await post(late, "object", { id: 1, note: "Benim değil" }, false);
  await post(s, "object", { id: 1, note: "Belgeler ektedir" });
  await post(s, "object", { id: 1, note: "Tekrar" }, false);
  await post(chair, "objectionNo", { id: 1 }, false);
  await post(chair, "objectionNo", { id: 1, note: "Yeterli değil" });
  assert.equal((await row(s, 1)).outcome.answer, "Yeterli değil");
  await post(s, "object", { id: 1, note: "Tekrar" }, false);
  // Yurt dışı başvuruda beyan formla karşılaştırılır.
  const start = "2027-07-05";
  const form = {
    company: "Deneme GmbH",
    start,
    end: calendar(start),
    read: "on",
    consent: "on",
    Excel: await sample(8, "a.xlsx"),
  };
  await post(s, "apply", {
    ...form,
    abroad: "on",
    Form: await sample("tarama"),
    Excel: await sample("ek3", "b.xlsx"),
  });
  const newest = async () =>
    (await state(s)).rows.reduce((a, b) => (a.id > b.id ? a : b));
  const claimed = await newest();
  assert.equal(claimed.status, "error");
  assert.match(claimed.history, /yurt dışı bilgisi/);
  await post(s, "apply", {
    ...form,
    abroad: "on",
    demo: "on",
    start: "2026-08-03",
    end: "2026-08-28",
    Form: await sample(0),
  });
  const away = await newest();
  assert.equal(away.status, "review");
  await post(chair, "approve", { id: away.id });
  await post(chair, "simulate", { selected: away.id }, false);
  const sheet = await fetch(url + "?export=approved&ids=" + away.id, {
    headers: { cookie: chair },
  });
  assert.equal(sheet.status, 200);
  await post(member, "Onay", { id: away.id, Onay: await sample(0) });
  assert.equal((await newest()).status, "active");
  // Resmî kaydı olan öğrencinin talebi komisyona gider.
  await post(s, "deleteRequest", { password: "Demo-1" });
  const office = await state(chair);
  for (const kind of [
    "Yeni başvuru",
    "Defter yüklendi",
    "Staj sonucuna itiraz",
  ])
    assert.ok(
      office.inbox.some((n) => n.message.startsWith(kind)),
      kind,
    );
  assert.equal(office.erasures.length, 1);
  const target = office.erasures[0];
  await post(chair, "removeUser", { id: target.id, name: "Başka" }, false);
  await post(chair, "keepUser", { id: target.id }, false);
  await post(chair, "keepUser", { id: target.id, note: "Resmî evrak" });
  await post(chair, "destroy", { selected: 1, confirm: "SİL" }, false);
  await post(chair, "removeUser", { id: target.id, name: target.name });
  const left = await state(chair);
  assert.ok(!left.rows.some((r) => r.owner === target.id));
  assert.ok(!JSON.stringify(left.inbox).includes(target.name));
  assert.ok(!JSON.stringify(left.destructions).includes(target.name));
  assert.equal((await state(s)).user, undefined);
  console.log(
    "Üye kararı, taranmış defter, sicil fişi, ret, itiraz, yurt dışı ve silme doğrulandı.",
  );
} finally {
  app.kill("SIGTERM");
}
