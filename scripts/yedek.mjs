// Şifreli veritabanının tutarlı bir kopyasını alır. Sunucu açıkken de çalışır.
import { existsSync, readFileSync, chmodSync } from "node:fs";
import Database from "better-sqlite3-multiple-ciphers";
if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const source = process.env.STAJ_DB || "staj.sqlite";
const target =
  process.argv[2] ||
  "yedek-" +
    new Date().toISOString().slice(0, 16).replace(/[T:]/g, "-") +
    ".sqlite";
if (existsSync(target)) throw Error(target + " zaten var.");
const key =
  process.env.STAJ_KEY?.trim() ||
  readFileSync(
    process.env.STAJ_KEY_FILE?.trim() || source + ".key",
    "utf8",
  ).trim();
const db = new Database(source, { fileMustExist: true, timeout: 8000 });
db.pragma("cipher='sqlcipher'");
db.pragma("key='" + key.replaceAll("'", "''") + "'");
db.prepare("VACUUM INTO ?").run(target);
db.close();
chmodSync(target, 0o600);
if (
  readFileSync(target).subarray(0, 15).toString("latin1") === "SQLite format 3"
)
  throw Error("Yedek şifresiz yazıldı, dosyayı silin: " + target);
console.log(
  target +
    " hazır. Yedek aynı anahtarla açılır. Anahtarı yedekten ayrı saklayın.",
);
