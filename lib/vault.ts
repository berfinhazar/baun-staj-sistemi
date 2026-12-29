import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { Client } from "pg";
import { db } from "./db";
// Diski kalıcı olmayan sunucuda şifreli veritabanı dosyası Postgres'te saklanır.
// Dosya parçalara bölünür, yalnız değişen parça gider. Anahtar gönderilmez.
const part = 64 * 1024;
const target = process.env.VAULT_URL?.trim();
const file = process.env.STAJ_DB?.trim() || "";
const me = process.env.STAJ_VAULT_TURN?.trim() || "";
const known = new Map<number, string>();
let seen = -1,
  line: Promise<void> = Promise.resolve();
async function push() {
  const changes = Number(
    (db.prepare("SELECT total_changes() AS n").get() as { n: number }).n,
  );
  if (changes === seen || !existsSync(file)) return;
  const bytes = readFileSync(file);
  const fresh: [number, Buffer, string][] = [];
  for (let i = 0; i * part < bytes.length; i++) {
    const piece = bytes.subarray(i * part, (i + 1) * part);
    const mark = createHash("sha256").update(piece).digest("hex");
    if (known.get(i) !== mark) fresh.push([i, piece, mark]);
  }
  const client = new Client({
    connectionString: target,
    connectionTimeoutMillis: 20000,
  });
  try {
    await client.connect();
    await client.query("BEGIN");
    await client.query("SET LOCAL statement_timeout=60000");
    // Yeni açılan kopya sırayı alınca eski kopya artık yazamaz.
    const own = await client.query(
      "SELECT 1 FROM staj_vault WHERE id=1 AND turn=$1 FOR UPDATE",
      [me],
    );
    if (!own.rowCount) {
      await client.query("ROLLBACK");
      return;
    }
    for (const [i, piece] of fresh)
      await client.query(
        "INSERT INTO staj_parts(i,data) VALUES($1,$2) ON CONFLICT(i) DO UPDATE SET data=excluded.data",
        [i, piece],
      );
    await client.query("DELETE FROM staj_parts WHERE i>=$1", [
      Math.ceil(bytes.length / part),
    ]);
    await client.query("UPDATE staj_vault SET size=$1,at=now() WHERE id=1", [
      bytes.length,
    ]);
    await client.query("COMMIT");
    fresh.forEach(([i, , mark]) => known.set(i, mark));
    seen = changes;
  } finally {
    await client.end().catch(() => {});
  }
}
export function keep() {
  if (!target || !me || !file) return Promise.resolve();
  line = line.then(push).catch((e) => {
    console.error("Kalıcı kopya alınamadı:", e instanceof Error ? e.name : "");
  });
  return line;
}
