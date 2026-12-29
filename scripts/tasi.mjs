// Eski staj.sqlite kayıtlarını bu kopyanın veritabanına ekler.
// Eski dosya yalnız okunur. Yeni kopyadaki hesap ve kayıtlar korunur.
// Kullanım: node scripts/tasi.mjs <eski staj.sqlite>   (önce sunucuyu durdurun)
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import Database from "better-sqlite3-multiple-ciphers";
if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const from = process.argv[2];
const to = process.env.STAJ_DB || "staj.sqlite";
if (!from || !existsSync(from)) throw Error("Eski veritabanı bulunamadı.");
if (!existsSync(to))
  throw Error("Yeni veritabanı yok. Uygulamayı bir kez açın.");
const plain = (f) =>
  readFileSync(f).subarray(0, 15).toString("latin1") === "SQLite format 3";
function open(file, key, readonly = false) {
  const db = new Database(file, { fileMustExist: true, readonly });
  if (!plain(file)) {
    db.pragma("cipher='sqlcipher'");
    db.pragma("key='" + key.replaceAll("'", "''") + "'");
  }
  return db;
}
const keyOf = (file) => readFileSync(file + ".key", "utf8").trim();
const old = open(from, plain(from) ? "" : keyOf(from), true);
const db = open(
  to,
  process.env.STAJ_KEY?.trim() ||
    readFileSync(
      process.env.STAJ_KEY_FILE?.trim() || to + ".key",
      "utf8",
    ).trim(),
);
const tables = (d) =>
  new Set(
    d
      .prepare("SELECT name FROM sqlite_master WHERE type='table'")
      .all()
      .map((t) => t.name),
  );
const had = tables(old);
const rows = (t) =>
  had.has(t) ? old.prepare("SELECT * FROM " + t + " ORDER BY rowid").all() : [];
function insert(t, row) {
  const known = db
    .prepare("PRAGMA table_info(" + t + ")")
    .all()
    .map((c) => c.name)
    .filter((c) => row[c] !== undefined);
  return Number(
    db
      .prepare(
        "INSERT INTO " +
          t +
          "(" +
          known.join(",") +
          ") VALUES(" +
          known.map(() => "?").join(",") +
          ")",
      )
      .run(...known.map((c) => row[c])).lastInsertRowid,
  );
}
const example = (e) => /@example\.test$/i.test(String(e));
const done = {};
old.exec("BEGIN");
db.transaction(() => {
  db.exec("CREATE TABLE IF NOT EXISTS imports(mark TEXT PRIMARY KEY,at TEXT)");
  const mark = createHash("sha256")
    .update(JSON.stringify([rows("users").map((u) => [u.id, u.email, u.salt])]))
    .digest("hex");
  if (db.prepare("SELECT mark FROM imports WHERE mark=?").get(mark))
    throw Error("Bu veritabanı daha önce taşınmış.");
  const chair = db
    .prepare(
      "SELECT id FROM users WHERE admin=1 AND email NOT LIKE '%@example.test' ORDER BY id",
    )
    .get()?.id;
  if (!chair) throw Error("Önce komisyon başkanı hesabını açın.");
  const user = new Map([[0, 0]]),
    app = new Map(),
    file = new Map(),
    question = new Map();
  const add = (t, list, change) => {
    let n = 0;
    for (const r of list) {
      const next = change({ ...r });
      if (!next) continue;
      const id = r.id;
      delete next.id;
      const fresh = insert(t, next);
      if (t === "apps") app.set(id, fresh);
      if (t === "files") file.set(id, fresh);
      if (t === "questions") question.set(id, fresh);
      n++;
    }
    done[t] = n;
  };
  let added = 0;
  for (const u of rows("users")) {
    // Eski demo başkanın kayıtları yeni başkana bağlanır.
    if (u.admin === 1 && example(u.email)) {
      user.set(u.id, chair);
      continue;
    }
    const same = db
      .prepare(
        "SELECT id FROM users WHERE lower(email)=lower(?) OR (no!='' AND no=?)",
      )
      .get(u.email, u.no || "");
    if (same) {
      user.set(u.id, same.id);
      continue;
    }
    const { id, ...rest } = u;
    user.set(id, insert("users", rest));
    added++;
  }
  done.users = added;
  const owned = (r) =>
    user.has(r.owner) ? { ...r, owner: user.get(r.owner) } : null;
  const ofApp = (r) => (app.has(r.app) ? { ...r, app: app.get(r.app) } : null);
  add("apps", rows("apps"), owned);
  add("files", rows("files"), ofApp);
  add("events", rows("events"), (r) => {
    const e = ofApp(r);
    return e && { ...e, who: user.get(r.who) ?? null };
  });
  // Bildirimler, tercihlerden önce eklenir. Böylece eskiler yeniden gönderilmez.
  const quiet = db.prepare(
    "SELECT owner,channel FROM preferences WHERE channel!='WEB'",
  );
  const channels = quiet.all();
  db.exec("UPDATE preferences SET channel='WEB'");
  add("notes", rows("notes"), owned);
  for (const c of channels)
    db.prepare("UPDATE preferences SET channel=? WHERE owner=?").run(
      c.channel,
      c.owner,
    );
  add("questions", rows("questions"), owned);
  add("reviews", rows("reviews"), (r) =>
    question.has(r.question_id)
      ? { ...r, question_id: question.get(r.question_id) }
      : null,
  );
  // Yeni kopyada yayımlanmış şablon varsa güncel kalır.
  const published = new Set(
    db
      .prepare("SELECT DISTINCT kind FROM versions")
      .all()
      .map((v) => v.kind),
  );
  add("versions", rows("versions"), (r) => (published.has(r.kind) ? null : r));
  for (const t of [
    "images",
    "books",
    "slips",
    "outcomes",
    "originals",
    "delivery",
    "inspections",
  ])
    add(t, rows(t), ofApp);
  add("votes", rows("votes"), (r) =>
    file.has(r.file) && user.has(r.judge)
      ? { ...r, file: file.get(r.file), judge: user.get(r.judge) }
      : null,
  );
  const chosen = new Set(
    db
      .prepare("SELECT owner FROM preferences")
      .all()
      .map((p) => p.owner),
  );
  add("preferences", rows("preferences"), (r) => {
    const p = owned(r);
    if (!p || chosen.has(p.owner)) return null;
    chosen.add(p.owner);
    return p;
  });
  const address = rows("settings")[0]?.address;
  if (address && !/\.test$/.test(address))
    done.address = db
      .prepare("UPDATE settings SET address=? WHERE address LIKE '%.test'")
      .run(address).changes;
  db.prepare("INSERT INTO imports VALUES(?,CURRENT_TIMESTAMP)").run(mark);
})();
done.sharedAnswers = db
  .prepare("SELECT count(*) n FROM questions WHERE verified=1 AND shared=1")
  .get().n;
db.close();
old.close();
console.log(JSON.stringify(done));
