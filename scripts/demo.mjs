// Örnek hesaplarla çalıştırır. Kayıtlar demo.sqlite dosyasında tutulur.
import { spawn } from "node:child_process";
spawn(
  process.execPath,
  [
    "node_modules/next/dist/bin/next",
    ..."dev --webpack -H 127.0.0.1 -p 3100".split(" "),
  ],
  {
    stdio: "inherit",
    env: { ...process.env, STAJ_DEMO: "1", STAJ_DB: "demo.sqlite" },
  },
).on("exit", (code) => process.exit(code ?? 0));
