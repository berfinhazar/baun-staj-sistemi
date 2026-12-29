// Render gibi diski kalıcı olmayan sunucularda siteyi açar.
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import pg from "pg";
const env = { ...process.env };
// Kurulum ekranı boş değer kabul etmezse "yok" yazılır.
for (const k of Object.keys(env))
  if (/^(yok|-)$/i.test(env[k].trim())) delete env[k];
const guest = env.STAJ_GUEST === "1";
env.STAJ_DB ||= "/tmp/staj-canli.sqlite";
env.STAJ_LIVE = "1";
if (env.RENDER_EXTERNAL_URL) {
  if (guest) env.STAJ_DEMO = "1";
  else env.STAJ_HOME_URL ||= env.RENDER_EXTERNAL_URL;
}
const url = env.VAULT_URL?.trim();
if (url && !guest) {
  if (!env.STAJ_KEY || env.STAJ_KEY.length < 32)
    throw Error("VAULT_URL için STAJ_KEY gerekir.");
  const client = new pg.Client({
    connectionString: url,
    connectionTimeoutMillis: 30000,
  });
  await client.connect();
  await client.query(
    "CREATE TABLE IF NOT EXISTS staj_vault(id int PRIMARY KEY,turn text,size bigint DEFAULT 0,at timestamptz)",
  );
  await client.query(
    "CREATE TABLE IF NOT EXISTS staj_parts(i int PRIMARY KEY,data bytea NOT NULL)",
  );
  env.STAJ_VAULT_TURN = randomBytes(12).toString("hex");
  const { rows } = await client.query(
    "INSERT INTO staj_vault(id,turn) VALUES(1,$1) ON CONFLICT(id) DO UPDATE SET turn=excluded.turn RETURNING size",
    [env.STAJ_VAULT_TURN],
  );
  const size = Number(rows[0].size);
  if (size) {
    const parts = await client.query("SELECT data FROM staj_parts ORDER BY i");
    const all = Buffer.concat(parts.rows.map((r) => r.data));
    if (all.length !== size) throw Error("Kalıcı kopya eksik, site açılmadı.");
    writeFileSync(env.STAJ_DB, all, { mode: 0o600 });
    console.log("Kayıtlar kalıcı kopyadan yüklendi.");
  }
  await client.end();
}
// Kayıtlar ilk ziyaretçiyi beklemeden hazırlanır.
const warm = setInterval(async () => {
  const r = await fetch(
    "http://127.0.0.1:" + (env.PORT || "10000") + "/api",
  ).catch(() => null);
  if (r?.ok) clearInterval(warm);
}, 3000);
warm.unref();
// Ayrı bir süreç açılmaz, 512 MB bellekte belge okumaya yer kalır.
for (const k of Object.keys(process.env))
  if (!(k in env)) delete process.env[k];
Object.assign(process.env, env);
process.argv = [
  process.argv[0],
  "next",
  "start",
  "-H",
  env.STAJ_HOST || "0.0.0.0",
  "-p",
  env.PORT || "10000",
];
await import("next/dist/bin/next");
