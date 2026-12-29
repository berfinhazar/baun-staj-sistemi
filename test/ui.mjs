import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const page = await browser.newPage({
    viewport: { width: 1360, height: 960 },
  });
  page.on("pageerror", (e) => console.error(e.message));
  await page.goto("http://127.0.0.1:3100", { waitUntil: "networkidle" });
  await page.screenshot({ path: "docs/merkez.png" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: "docs/mobil.png" });
  assert.equal(await page.evaluate(() => document.body.scrollWidth), 390);
  await page.getByRole("button", { name: "Giriş yap ↗" }).click();
  await page.locator("input[name=email]").fill("ogrenci1@example.test");
  await page.locator("input[name=password]").fill("Demo-1");
  await page.locator("main form button").last().click();
  await page
    .getByText("Yeni başvuru", { exact: false })
    .first()
    .waitFor({ timeout: 9000 });
  await page.screenshot({ path: "docs/ogrenci.png" });
  await page.getByRole("button", { name: "Çıkış" }).click();
  await page.setViewportSize({ width: 1360, height: 960 });
  await page.getByRole("button", { name: "Giriş yap ↗" }).click();
  await page.locator("input[name=email]").fill("hoca@example.test");
  await page.locator("input[name=password]").fill("Demo-hoca");
  await page.locator("main form button").last().click();
  await page.getByLabel("Onaylıları seç").waitFor({ timeout: 9000 });
  await page.locator(".recordToggle[aria-expanded]").first().click();
  await page.waitForTimeout(1200);
  await page.screenshot({ path: "docs/komisyon.png" });
  console.log("Mobil, masaüstü, öğrenci ve komisyon ekranları doğrulandı.");
} finally {
  await browser.close();
}
