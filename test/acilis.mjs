// E-posta bağlı sitede her ziyaretçi türü sayfaları tarayıcıda hatasız açar.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright";
const dir = mkdtempSync(join(tmpdir(), "acilis-test-"));
const R = "http://127.0.0.1:33270",
  D = "http://127.0.0.1:33271",
  code = "KLMN-PQRS-2345";
const app = spawn(process.execPath, ["scripts/baslat.mjs"], {
  stdio: "ignore",
  env: {
    ...process.env,
    PORT: "33270",
    STAJ_KEY: "",
    STAJ_DB: join(dir, "gercek.sqlite"),
    STAJ_DEMO_DB: join(dir, "demo.sqlite"),
    STAJ_HOME_URL: R,
    STAJ_SAMPLES: "1",
    STAJ_CHAIR_CODE: code,
    SMTP_URL: "smtp://127.0.0.1:9",
    MAIL_FROM: "staj@okul.example",
  },
});
let browser;
try {
  for (const url of [R, D])
    for (let i = 0; ; i++) {
      if ((await fetch(url + "/api").catch(() => null))?.ok) break;
      assert.ok(i < 100, "Sunucu açılmadı.");
      await new Promise((r) => setTimeout(r, 400));
    }
  assert.ok((await (await fetch(R + "/api")).json()).mail);
  browser = await chromium.launch(
    process.env.CHROMIUM
      ? { executablePath: process.env.CHROMIUM }
      : { channel: "chrome" },
  );
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const well = async (where) => {
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(300);
    const text = await page.locator("body").innerText();
    assert.deepEqual(errors, [], where);
    assert.doesNotMatch(text, /couldn.t load|Sayfa açılamadı/, where);
    assert.ok(text.length > 200, where + " boş");
  };
  const tabs = async (who) => {
    const names = await page.locator("header nav button").allInnerTexts();
    assert.ok(names.length > 2, who + " menü");
    for (const [i, name] of names.entries()) {
      await page.locator("header nav button").nth(i).click();
      await well(who + " · " + name);
    }
    console.log(who + ": " + names.map((n) => n.trim()).join(", "));
  };
  await page.goto(R);
  await well("ziyaretçi");
  await tabs("ziyaretçi");
  // Giriş sayfasından demoya gidip geri dönüş.
  for (const role of ["Hoca olarak gir", "Öğrenci olarak gir"]) {
    await page.goto(R);
    await page.getByRole("button", { name: "Giriş yap" }).first().click();
    await page.getByRole("link", { name: role }).click();
    await page.waitForURL(D + "/**");
    await page.getByRole("link", { name: "Giriş sayfasına dön" }).waitFor();
    await well("demo " + role);
    await tabs("demo " + role);
    await page.getByRole("link", { name: "Giriş sayfasına dön" }).click();
    await page.waitForURL(R + "/**");
    await well("demodan dönüş");
  }
  await page.getByRole("button", { name: "Giriş yap" }).first().click();
  await page.getByRole("button", { name: /koduyla gir/ }).click();
  await page.locator("input[name=code]").fill(code);
  await page.getByRole("button", { name: "Başkan olarak gir" }).click();
  await page.locator("input[name=code]").waitFor({ state: "detached" });
  await well("başkan");
  await tabs("başkan");
  console.log("Sayfalar ziyaretçi, demo ve başkan için hatasız açıldı.");
} finally {
  await browser?.close();
  app.kill("SIGTERM");
}
