import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const base = "http://127.0.0.1:33223";
const server = spawn(
  process.execPath,
  [
    "node_modules/next/dist/bin/next",
    "start",
    "-H",
    "127.0.0.1",
    "-p",
    "33223",
  ],
  {
    stdio: "inherit",
    env: {
      ...process.env,
      STAJ_DEMO: "1",
      STAJ_DB: ":memory:",
      OPENAI_API_KEY: "",
      SMTP_URL: "",
      TELEGRAM_BOT_TOKEN: "",
    },
  },
);
let browser;
try {
  browser = await chromium.launch({ channel: "chrome" });
  for (let i = 0; i < 60; i++) {
    if (await fetch(base).catch(() => null)) break;
    await new Promise((r) => setTimeout(r, 500));
  }
  const user = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const admin = await browser.newPage({
    viewport: { width: 1280, height: 914 },
  });
  for (const p of [user, admin]) {
    p.setDefaultTimeout(45000);
    p.on("pageerror", (e) => console.error(e.message));
    await p.goto(base, { waitUntil: "networkidle" });
  }

  for (const p of [admin, user]) {
    await p.getByRole("button", { name: "Giriş yap ↗" }).click();
    const who = p === user ? "uye" : "hoca";
    await p.locator("input[name=email]").fill(who + "@example.test");
    await p.locator("input[name=password]").fill("Demo-" + who);
    await p.locator("main form button").last().click();
    await p.getByRole("button", { name: "Çıkış" }).waitFor();
    if (p === admin) {
      await p.getByRole("button", { name: "Ayarlar", exact: true }).click();
      await p.getByText("Araştırma modunu aç").click();
      await p.getByText("Araştırma modunu kapat").waitFor();
      await p.getByRole("button", { name: "Panel", exact: true }).click();
    }
    await p.locator(".recordToggle[aria-expanded]").first().click();
    const controls = p.locator(".audit select");
    await controls.first().waitFor();
    assert.equal(await controls.count(), 25);
    assert.equal(await p.locator(".auditTabs").count(), 0);
    for (const field of await controls.all())
      await field.selectOption(
        p === user && (await field.getAttribute("name")) === "v22"
          ? "FAIL"
          : "OK",
      );
    await p.getByText("25 / 25 karar").waitFor();
    await p.getByText("25 kararı kaydet").click();
    await p.getByText(/Denetim raporu ve EK-1/).click();
    await p.locator(".auditTabs").waitFor();
  }
  await admin.getByText("Uzlaşma yok · 1").click();
  assert.equal(await admin.locator(".audit .check").count(), 1);
  await admin.locator(".stats summary").click();
  assert.equal(await admin.locator(".stats tbody tr").count(), 25);
  const [file] = await Promise.all([
    admin.waitForEvent("download"),
    admin.locator(".stats a").click(),
  ]);
  const csv = readFileSync(await file.path(), "utf8");
  assert.equal(csv.split("\n").length, 26);
  assert.match(csv, /22;[^;]+;0;0;1;0/);
  assert.doesNotMatch(csv, /Nil Göl|202313709/);
  await admin.locator(".stats").screenshot({ path: "docs/denetim-raporu.png" });
  console.log(
    "İki bağımsız karar, tek uyuşmazlık, filtre ve 25 anonim satır doğrulandı.",
  );
} finally {
  await browser?.close();
  server.kill("SIGTERM");
}
