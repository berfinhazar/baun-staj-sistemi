import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const base = "http://127.0.0.1:33222";
const server = spawn(
  process.execPath,
  [
    "node_modules/next/dist/bin/next",
    "start",
    "-H",
    "127.0.0.1",
    "-p",
    "33222",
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
    assert.ok(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
  }
  await admin.screenshot({ path: "docs/merkez.png" });
  await user.screenshot({ path: "docs/mobil.png" });
  await user.locator(".indexTabs button").nth(2).click();
  assert.equal(await user.locator("#evrak a.doc").count(), 3);
  await user.locator(".indexTabs button").first().click();
  await user.getByLabel("Belge ara").fill("ek3");
  assert.equal(await user.locator("#evrak a.doc").count(), 1);
  await user.getByLabel("Belge ara").fill("");
  await admin.locator("#takvim input[type=date]").fill("2026-08-03");
  assert.match(await admin.locator(".plan").innerText(), /14.07.2026/);
  assert.equal(await admin.locator(".dayList .included").count(), 20);
  assert.equal(await admin.locator(".phases li").count(), 17);
  const docs = user.locator("#evrak a.doc");
  assert.equal(await docs.count(), 10);
  const paths = new Map();
  for (const a of await docs.all()) {
    const [file] = await Promise.all([
      user.waitForEvent("download"),
      a.click(),
    ]);
    const orig = readFileSync("belgeler/" + file.suggestedFilename());
    assert.ok(orig.equals(readFileSync(await file.path())));
    paths.set(await a.getAttribute("href"), orig);
  }
  const sss = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await sss.goto(base, { waitUntil: "networkidle" });
  sss.on("console", (m) => console.log("chrome", m.text()));
  const faq = sss
    .locator("article")
    .filter({ hasText: "Sıkça sorulan sorular" });
  const links = new Set();
  for (const item of await faq.locator("details").all()) {
    await item.evaluate((el) => (el.open = true));
    for (const a of await item.locator("p a").all()) {
      const href = await a.getAttribute("href");
      if (links.has(href)) continue;
      console.log("SSS", href);
      await a.evaluate((el) =>
        el.scrollIntoView({ block: "center", behavior: "instant" }),
      );
      const [f] = await Promise.all([
        sss.waitForEvent("download", { timeout: 8000 }),
        a.click(),
      ]);
      assert.ok(paths.get(href).equals(readFileSync(await f.path())));
      links.add(href);
    }
  }
  assert.equal(links.size, 10);
  console.log("20 indirme aynı kaynaklarla eşleşti.");
  async function login(p, name, pass) {
    await p.getByRole("button", { name: "Giriş yap ↗" }).click();
    await p.locator("input[name=email]").fill(name + "@example.test");
    await p.locator("input[name=password]").fill(pass);
    await p.locator("main form button").last().click();
    await p.getByRole("button", { name: "Çıkış" }).waitFor();
  }
  const planner = await browser.newPage({
    viewport: { width: 1024, height: 850 },
  });
  await planner.goto(base, { waitUntil: "networkidle" });
  await planner.locator(".monthGrid button:enabled").first().click();
  const start = await planner.locator("#takvim input[type=date]").inputValue();
  assert.ok(start);
  await planner.locator(".mast button").click();
  await planner.locator("input[name=email]").fill("ogrenci1@example.test");
  await planner.locator("input[name=password]").fill("Demo-1");
  await planner.locator("main form button").last().click();
  await planner.locator("input[name=start]").waitFor();
  assert.equal(await planner.locator("input[name=start]").inputValue(), start);
  await planner.locator("input[name=start]").fill("2026-08-03");
  assert.equal(
    await planner.locator("input[name=end]").inputValue(),
    "2026-08-28",
  );
  await planner.getByLabel("Cumartesi çalışıyorum").check();
  assert.equal(
    await planner.locator("input[name=end]").inputValue(),
    "2026-08-25",
  );
  await planner.getByLabel("Ücretli staj").check();
  assert.equal(await planner.locator("input[type=file]").count(), 3);
  await planner.close();
  await login(user, "ogrenci1", "Demo-1");
  await login(admin, "hoca", "Demo-hoca");
  await user.locator(".journey").first().waitFor();
  await admin.locator(".queue").waitFor();
  for (const w of [320, 390, 768, 844, 1024, 1280]) {
    for (const p of [user, admin]) {
      await p.setViewportSize({ width: w, height: 844 });
      assert.ok(
        await p.evaluate(() => document.body.scrollWidth <= innerWidth),
        "Panel genişliği " + w + " " + (p === user ? "öğrenci" : "hoca"),
      );
    }
  }
  await user.setViewportSize({ width: 390, height: 844 });
  await admin.setViewportSize({ width: 1280, height: 914 });
  await user.screenshot({ path: "docs/ogrenci.png" });
  await admin.screenshot({ path: "docs/komisyon.png" });
  await admin.getByLabel("Başvuru ara").fill("olmayanfirma000");
  assert.equal(await admin.locator(".queue b").first().innerText(), "0");
  await admin.getByLabel("Başvuru ara").fill("");
  await user.locator(".bubble").click();
  const input = user.getByLabel("Mesaj", { exact: true });
  const ask = async (q) => {
    await input.fill(q);
    await input.press("Enter");
  };
  await ask("Ücretli staj için hangi belgeler gerekli?");
  await user.locator(".chatLog a").first().waitFor();
  await ask("Peki ücretsiz?");
  await user.locator(".chatLog .pair").nth(1).waitFor();
  await user.screenshot({ path: "docs/sohbet.png" });
  await admin.getByRole("button", { name: "Yazışmalar", exact: true }).click();
  const reviews = admin.locator(".review");
  await reviews.nth(1).waitFor({ timeout: 17000 });
  await reviews.first().getByText("Doğru ✓").click();
  await admin.locator(".confirmed").waitFor();
  await reviews.nth(1).getByText("Yanlış", { exact: true }).click();
  await admin.locator(".wrong").waitFor();
  await user.locator(".wrong").waitFor();
  await reviews.nth(1).getByText("Yanıtla", { exact: true }).click();
  await admin
    .locator("textarea[name=note]")
    .fill("Ücretsiz stajda EK-1 ve EK-3 gerekir.");
  await admin.getByText("Kaydet ve öğrenciye bildir").click();
  await user.locator(".corrected").waitFor();
  await admin.screenshot({ path: "docs/yazismalar.png" });
  await user.reload({ waitUntil: "networkidle" });
  await loginIfNeeded();
  async function loginIfNeeded() {
    if (await user.getByRole("button", { name: "Giriş yap ↗" }).isVisible())
      await login(user, "ogrenci1", "Demo-1");
  }
  await user.getByRole("button", { name: "Sohbetler" }).click();
  await user.locator(".corrected").waitFor();
  await user.getByLabel("Yeni sohbet").click();
  await ask("Staj defteri");
  await user.locator(".historyItems button").nth(1).waitFor();
  await user.getByLabel("Sohbetlerde ara").fill("ücretsiz");
  await user.locator(".historyItems button").first().click();
  await user.locator(".corrected").waitFor();
  await user.screenshot({ path: "docs/gecmis.png", fullPage: true });
  await user.getByRole("button", { name: "Bildirimler" }).click();
  assert.match(await user.locator("main").innerText(), /Komisyon güncelledi/);
  await user
    .locator(".notice")
    .filter({ hasText: "Komisyon güncelledi" })
    .first()
    .getByText("Yazışmaları aç")
    .click();
  await user.locator(".corrected").waitFor();
  await user.getByRole("button", { name: "Bildirimler" }).click();
  await user.getByText("Tümünü okundu işaretle").click();
  await user.getByText("Okunmamış (0)").waitFor();
  console.log(
    "İki ayrı hesapta sohbet, düzeltme, onay, geçmiş ve bildirim doğrulandı.",
  );
} finally {
  await browser?.close();
  server.kill("SIGTERM");
}
