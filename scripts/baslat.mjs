// Gerçek siteyi ve ondan ayrı çalışan demo alanını birlikte açar.
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const port = Number(process.env.PORT || 3100);
const env = process.env;
const withDemo = env.STAJ_DEMO_SITE?.trim() !== "0";
const home = env.STAJ_HOME_URL?.trim() || "http://127.0.0.1:" + port;
const demoUrl = env.STAJ_DEMO_URL?.trim() || "http://127.0.0.1:" + (port + 1);
const real = env.STAJ_DB?.trim() || "staj.sqlite";
const demoDb = env.STAJ_DEMO_DB?.trim() || "demo-alani.sqlite";
if (withDemo && path.resolve(real) === path.resolve(demoDb))
  throw Error("Demo alanı gerçek veritabanını kullanamaz.");
const start = (at, extra) =>
  spawn(
    process.execPath,
    [
      "node_modules/next/dist/bin/next",
      "start",
      "-H",
      "127.0.0.1",
      "-p",
      String(at),
    ],
    { stdio: "inherit", env: { ...extra, PORT: String(at) } },
  );
// Demo süreci gerçek anahtarları ve gönderim ayarlarını hiç almaz.
const basics = Object.fromEntries(
  ["PATH", "HOME", "TMPDIR", "TEMP", "TMP", "SystemRoot", "LANG", "TZ"]
    .filter((k) => env[k])
    .map((k) => [k, env[k]]),
);
const main = start(port, {
  ...env,
  STAJ_DEMO: "",
  STAJ_GUEST: "",
  STAJ_DEMO_URL: withDemo ? demoUrl : "",
  STAJ_HOME_URL: home,
});
const demo =
  withDemo &&
  start(port + 1, {
    ...basics,
    STAJ_DEMO: "1",
    STAJ_GUEST: "1",
    STAJ_DB: demoDb,
    STAJ_HOME_URL: home,
    ...Object.fromEntries(
      [
        "STAJ_KEY",
        "STAJ_KEY_FILE",
        "OPENAI_API_KEY",
        "SMTP_URL",
        "MAIL_FROM",
        "TELEGRAM_BOT_TOKEN",
        "ADVISOR_SYNC_DIR",
        "PUSH_CONTACT",
        "OLLAMA_URL",
      ].map((k) => [k, ""]),
    ),
  });
demo?.on?.("exit", (code) => {
  if (code && !closing)
    console.error("Demo alanı kapandı. Gerçek site çalışıyor.");
});
let closing = false;
for (const s of ["SIGINT", "SIGTERM"])
  process.on(s, () => {
    closing = true;
    main.kill(s);
    demo?.kill?.(s);
  });
main.on("exit", (code) => {
  closing = true;
  demo?.kill?.();
  process.exit(code ?? 0);
});
