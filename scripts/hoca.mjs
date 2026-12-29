// Hoca girişini komut satırından açar veya kapatır: node scripts/hoca.mjs ac|kapat
import { existsSync, readFileSync } from "node:fs";
import Database from "better-sqlite3-multiple-ciphers";
if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const on = { ac: true, kapat: false }[process.argv[2]];
if (on === undefined) throw Error("ac veya kapat yazın.");
process.env.STAJ_DB ||= "staj.sqlite";
const file = process.env.STAJ_DB;
const key =
  process.env.STAJ_KEY?.trim() ||
  readFileSync(
    process.env.STAJ_KEY_FILE?.trim() || file + ".key",
    "utf8",
  ).trim();
const db = new Database(file, { fileMustExist: true, timeout: 8000 });
db.pragma("cipher='sqlcipher'");
db.pragma("key='" + key.replaceAll("'", "''") + "'");
const chair = db
  .prepare(
    "SELECT id FROM users WHERE admin=1 AND email NOT LIKE '%@example.test' AND email NOT LIKE '%@staj.yerel' ORDER BY id",
  )
  .get()?.id;
db.close();
if (!chair) throw Error("Önce komisyon başkanı hesabını açın.");
const { setTeacher } = await import("../lib/accounts.ts");
setTeacher(on, chair);
console.log(on ? "Hoca girişi açık." : "Hoca girişi kapalı.");
