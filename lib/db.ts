import {
  chmodSync,
  closeSync,
  existsSync,
  openSync,
  readFileSync,
  readSync,
  statSync,
  writeFileSync,
} from "node:fs";
import Database from "better-sqlite3-multiple-ciphers";
import { randomBytes, randomInt, scryptSync } from "node:crypto";
import { samples, simulate } from "./documents";
import { officeSheet } from "./ek3";
import { stages, type Stage } from "./shared";
// Örnek hesaplar ve kayıtlar yalnız STAJ_DEMO=1 iken oluşur ve giriş yapabilir.
export const demo = process.env.STAJ_DEMO?.trim() === "1";
const source =
  process.env.NEXT_PHASE === "phase-production-build"
    ? ":memory:"
    : process.env.STAJ_DB || "staj.sqlite";
const memory = source === ":memory:";
const keyFile = process.env.STAJ_KEY_FILE?.trim() || source + ".key";
// Dosyanın tamamı AES-256 ile şifrelenir. Anahtar veritabanından ayrı durur.
function secret(fresh: boolean) {
  const given = process.env.STAJ_KEY?.trim();
  if (given) {
    if (given.length < 32) throw Error("STAJ_KEY en az 32 karakter olmalı.");
    return given;
  }
  if (!existsSync(keyFile)) {
    if (!fresh)
      throw Error(
        "Veritabanı şifreli ama anahtar bulunamadı. " +
          keyFile +
          " dosyasını geri koyun veya STAJ_KEY değerini tanımlayın.",
      );
    try {
      writeFileSync(keyFile, randomBytes(32).toString("hex"), {
        flag: "wx",
        mode: 0o600,
      });
    } catch (e) {
      if ((e as { code?: string }).code !== "EEXIST") throw e;
    }
  }
  return readFileSync(keyFile, "utf8").trim();
}
function connect() {
  if (memory) return new Database(source);
  const size = existsSync(source) ? statSync(source).size : 0;
  const head = Buffer.alloc(15);
  if (size) {
    const f = openSync(source, "r");
    readSync(f, head, 0, 15, 0);
    closeSync(f);
  }
  const open = head.toString("latin1") === "SQLite format 3";
  const key = secret(!size || open).replaceAll("'", "''");
  const file = new Database(source, { timeout: 8000 });
  file.pragma("cipher='sqlcipher'");
  // Eski şifresiz veritabanı ilk açılışta yerinde şifrelenir.
  if (open) {
    file.pragma("journal_mode=DELETE");
    file.pragma("rekey='" + key + "'");
  } else file.pragma("key='" + key + "'");
  try {
    file.prepare("SELECT count(*) FROM sqlite_master").get();
  } catch {
    throw Error("Veritabanı bu anahtarla açılamadı.");
  }
  // Silinen kayıtların yeri sıfırlanır, dosyada iz kalmaz.
  file.pragma("secure_delete=ON");
  try {
    chmodSync(source, 0o600);
  } catch {}
  return file;
}
export const db = connect();
type SQLInputValue = string | number | bigint | null | Uint8Array | undefined;
type Row = Record<string, string | number | null | Uint8Array>;
export const run = (sql: string, ...args: SQLInputValue[]) =>
  db.prepare(sql).run(...args);
export const all = (sql: string, ...args: SQLInputValue[]) =>
  db.prepare(sql).all(...args) as Row[];
export const one = (sql: string, ...args: SQLInputValue[]) =>
  db.prepare(sql).get(...args) as Row | undefined;
export function atomic<T>(fn: () => T) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = fn();
    db.exec("COMMIT");
    return result;
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}
db.exec(`
CREATE TABLE IF NOT EXISTS originals(app INTEGER PRIMARY KEY, reason TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS attempts(email TEXT PRIMARY KEY,n INTEGER,until INTEGER);
CREATE TABLE IF NOT EXISTS access(id INTEGER PRIMARY KEY,at TEXT DEFAULT CURRENT_TIMESTAMP,who INTEGER,app INTEGER,what TEXT);
CREATE TABLE IF NOT EXISTS vapid(id INTEGER PRIMARY KEY,public TEXT,secret TEXT);
CREATE TABLE IF NOT EXISTS devices(endpoint TEXT PRIMARY KEY,owner INTEGER,subscription TEXT);
CREATE TABLE IF NOT EXISTS advisor(token TEXT PRIMARY KEY,expires INTEGER);
CREATE TABLE IF NOT EXISTS votes(file INTEGER,judge INTEGER,answers TEXT,PRIMARY KEY(file,judge));
CREATE TABLE IF NOT EXISTS images(app INTEGER,hash TEXT);
CREATE TABLE IF NOT EXISTS books(app INTEGER PRIMARY KEY,summary TEXT);
CREATE TABLE IF NOT EXISTS preferences(owner INTEGER PRIMARY KEY,channel TEXT,email TEXT,chat TEXT,code TEXT,created INTEGER);
CREATE TABLE IF NOT EXISTS outbox(note INTEGER PRIMARY KEY,state TEXT DEFAULT 'pending',channel TEXT);
CREATE TABLE IF NOT EXISTS versions(id INTEGER PRIMARY KEY,kind INTEGER,ext TEXT,data BLOB,created TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS delivery(app INTEGER PRIMARY KEY);
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,name TEXT,no TEXT,email TEXT UNIQUE,admin INTEGER,salt TEXT,hash BLOB);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, uid INTEGER,expires INTEGER);
CREATE TABLE IF NOT EXISTS apps(id INTEGER PRIMARY KEY,owner INTEGER,company TEXT,start TEXT,end TEXT,paid INTEGER,status TEXT,received INTEGER DEFAULT 0,report TEXT DEFAULT '',consent TEXT);
CREATE TABLE IF NOT EXISTS files(id INTEGER PRIMARY KEY,app INTEGER,kind TEXT,ext TEXT,data BLOB);
CREATE TABLE IF NOT EXISTS events(id INTEGER PRIMARY KEY,app INTEGER,at TEXT DEFAULT CURRENT_TIMESTAMP,message TEXT);
CREATE TABLE IF NOT EXISTS questions(id INTEGER PRIMARY KEY,owner INTEGER,question TEXT,answer TEXT,verified INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS notes(id INTEGER PRIMARY KEY,owner INTEGER,message TEXT);
CREATE TABLE IF NOT EXISTS settings(id INTEGER PRIMARY KEY,address TEXT);
CREATE TRIGGER IF NOT EXISTS queue AFTER INSERT ON notes BEGIN
 INSERT INTO outbox(note,channel,state) SELECT NEW.id,channel,'pending' FROM preferences WHERE owner=NEW.owner AND channel!='WEB';
END;
CREATE TABLE IF NOT EXISTS slips(app INTEGER PRIMARY KEY,summary TEXT);
CREATE TABLE IF NOT EXISTS outcomes(app INTEGER PRIMARY KEY,days INTEGER,reason TEXT,at TEXT,objection TEXT,objected TEXT,answer TEXT);
CREATE TABLE IF NOT EXISTS inspections(id INTEGER PRIMARY KEY,app INTEGER,day TEXT,inspector TEXT,positive INTEGER,note TEXT,at TEXT DEFAULT CURRENT_TIMESTAMP,who INTEGER);
CREATE TABLE IF NOT EXISTS codes(uid INTEGER,kind TEXT,hash BLOB,until INTEGER,tries INTEGER DEFAULT 0,PRIMARY KEY(uid,kind));
CREATE TABLE IF NOT EXISTS setup(id INTEGER PRIMARY KEY,code TEXT);
CREATE TABLE IF NOT EXISTS erasures(owner INTEGER PRIMARY KEY,at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS destructions(id INTEGER PRIMARY KEY,at TEXT DEFAULT CURRENT_TIMESTAMP,who INTEGER,what TEXT);
INSERT OR IGNORE INTO settings(id,address) VALUES(1,'buro@example.test');`);
// Eski veritabanlarına eksik sütunları ekler.
function extend(table: string, columns: Record<string, string>) {
  const have = new Set(
    all("PRAGMA table_info(" + table + ")").map((x) => x.name),
  );
  for (const [name, type] of Object.entries(columns))
    if (!have.has(name))
      db.exec("ALTER TABLE " + table + " ADD COLUMN " + name + " " + type);
}
atomic(() => {
  extend("users", {
    verified: "INTEGER DEFAULT 0",
    must: "INTEGER DEFAULT 0",
    created: "TEXT",
    informed: "TEXT",
  });
  extend("apps", { abroad: "INTEGER DEFAULT 0" });
  extend("events", { who: "INTEGER" });
  extend("settings", {
    retain: "INTEGER DEFAULT 5",
    teacher: "INTEGER DEFAULT 0",
  });
  const noteFields = new Set(
    all("PRAGMA table_info(notes)").map((x) => x.name),
  );
  for (const field of ["created", "seen", "thread"])
    if (!noteFields.has(field))
      db.exec("ALTER TABLE notes ADD COLUMN " + field + " TEXT");
  if (!all("PRAGMA table_info(files)").some((x) => x.name === "created")) {
    db.exec("ALTER TABLE files ADD COLUMN created TEXT");
    db.exec("CREATE INDEX IF NOT EXISTS files_by_app ON files(app,kind,id)");
  }
  if (!all("PRAGMA table_info(settings)").some((x) => x.name === "research"))
    db.exec("ALTER TABLE settings ADD COLUMN research INTEGER DEFAULT 0");
  db.exec(`CREATE TRIGGER IF NOT EXISTS stamp_file AFTER INSERT ON files WHEN NEW.created IS NULL BEGIN
    UPDATE files SET created=CURRENT_TIMESTAMP WHERE id=NEW.id;
  END;`);
  db.exec(`CREATE TRIGGER IF NOT EXISTS stamp_note AFTER INSERT ON notes BEGIN
    UPDATE notes SET created=CURRENT_TIMESTAMP WHERE id=NEW.id;
  END;
  CREATE INDEX IF NOT EXISTS notes_inbox ON notes(owner,seen,id);`);
  const existing = new Set(
    all("PRAGMA table_info(questions)").map((x) => x.name),
  );
  const columns = {
    thread: "TEXT DEFAULT ''",
    origin: "TEXT DEFAULT 'Yerel rehber'",
    created: "TEXT",
    updated: "TEXT",
    original: "TEXT DEFAULT ''",
    status: "TEXT DEFAULT 'open'",
    shared: "INTEGER DEFAULT 0",
    version: "INTEGER DEFAULT 0",
  };
  for (const [field, type] of Object.entries(columns)) {
    if (!existing.has(field))
      db.exec("ALTER TABLE questions ADD COLUMN " + field + " " + type);
  }
  db.exec(`CREATE TABLE IF NOT EXISTS reviews(id INTEGER PRIMARY KEY,question_id INTEGER,previous TEXT,current TEXT,decision TEXT,at TEXT DEFAULT CURRENT_TIMESTAMP);
 CREATE TABLE IF NOT EXISTS chat_budget(owner INTEGER,at TEXT DEFAULT CURRENT_TIMESTAMP);
 CREATE INDEX IF NOT EXISTS questions_by_owner ON questions(owner,thread,id);
 UPDATE questions SET thread='archive-'||owner,original=answer,status=CASE WHEN verified=1 THEN 'confirmed' WHEN answer='' THEN 'pending' ELSE 'open' END WHERE thread='';`);
});
export function advance(id: number, status: Stage, note = "", who = 0) {
  run("UPDATE apps SET status=? WHERE id=?", status, id);
  const message =
    (status === "done"
      ? "Staj süreciniz staj komisyonu tarafından tamamlanmıştır. Danışmanınızın not girişi beklenmektedir."
      : stages[status]) + (note ? " · " + note : "");
  run(
    "INSERT INTO events(app,message,who) VALUES(?,?,?)",
    id,
    message,
    who || null,
  );
  run(
    "INSERT INTO notes(owner,message) SELECT owner,company||' · '||? FROM apps WHERE id=?",
    message,
    id,
  );
}
// Başkan hesaplarının hepsine bildirim bırakır.
export const tellOffice = (message: string, thread: string | null = null) =>
  run(
    "INSERT INTO notes(owner,thread,message) SELECT id,?,? FROM users WHERE admin=1",
    thread,
    message,
  );
// İlk başkan hesabını, yalnız sunucu ekranını görebilen kişi açabilir.
export function setupCode() {
  if (
    demo ||
    one(
      "SELECT id FROM users WHERE admin=1 AND email NOT LIKE '%@example.test' AND email NOT LIKE '%@staj.yerel'",
    )
  )
    return "";
  run(
    "INSERT OR IGNORE INTO setup VALUES(1,?)",
    String(randomInt(10000000, 100000000)),
  );
  return String(one("SELECT code FROM setup")!.code);
}
// Denetim basamakları tutan ama 1000000 ile başlayan kurgu numara.
function syntheticId(i: number) {
  const d = [...String(100000000 + i)].map(Number);
  const odd = d[0] + d[2] + d[4] + d[6] + d[8],
    even = d[1] + d[3] + d[5] + d[7];
  d.push((((odd * 7 - even) % 10) + 10) % 10);
  return d.join("") + (d.reduce((a, b) => a + b, 0) % 10);
}
const seed = async () => {
  const files = await samples;
  atomic(() => {
    if (!one("SELECT id FROM users WHERE id=17")) {
      const salt = randomBytes(16).toString("hex");
      run(
        "INSERT INTO users(id,name,no,email,admin,salt,hash,verified) VALUES(17,'İkinci Üye','','uye@example.test',2,?,?,1)",
        salt,
        scryptSync("Demo-uye", salt, 32),
      );
    }
    if (one("SELECT id FROM users WHERE id=1")) return;
    const names = [
      "Ece Akın",
      "Deniz Örnek",
      "Ada Kaya",
      "Ali Işık",
      "Asya Ateş",
      "Efe Ay",
      "Can Koç",
      "Lara Ak",
      "Mert Şen",
      "Eda Yel",
      "Cem Su",
      "Oya Öz",
      "Bora Dal",
      "Nil Göl",
      "Arda Alp",
      "Ela Güneş",
    ];
    names.forEach((name, i) => {
      const salt = randomBytes(16).toString("hex");
      const email = (i ? "ogrenci" + i : "hoca") + "@example.test";
      run(
        "INSERT INTO users(id,name,no,email,admin,salt,hash,verified) VALUES(?,?,?,?,?,?,?,1)",
        i + 1,
        name,
        "202313709" + String(i).padStart(3, "0"),
        email,
        Number(!i),
        salt,
        scryptSync("Demo-" + (i || "hoca"), salt, 32),
      );
      if (!i || i > 13) return;
      run(
        "INSERT INTO apps(id,owner,company,start,end,paid,status) VALUES(?,?,?,'2026-08-03','2026-08-28',0,'review')",
        i,
        i + 1,
        ["Atlas", "Pera", "Liman", "Ahenk"][i % 4] + " Yazılım " + i,
      );
      run(
        "INSERT INTO files(app,kind,ext,data) VALUES(?,?,?,?),(?,?,?,?)",
        i,
        "Form",
        "pdf",
        files[0],
        i,
        "Excel",
        "xlsx",
        officeSheet([
          {
            name,
            no: "202313709" + String(i).padStart(3, "0"),
            start: "2026-08-03",
            end: "2026-08-28",
            company:
              ["Atlas", "Pera", "Liman", "Ahenk"][i % 4] + " Yazılım " + i,
            ek3: {
              tc: syntheticId(i),
              mobile: "0532 000 00 " + String(i).padStart(2, "0"),
              birth: String(i).padStart(2, "0") + ".05.2004",
              sat: "Değil",
              mail: email,
              workers: "50",
            },
          } as never,
        ]),
      );
      run(
        "UPDATE apps SET report=? WHERE id=?",
        JSON.stringify(simulate(0)),
        i,
      );
      advance(
        i,
        i === 1 ? "active" : i <= 11 ? "approved" : "review",
        "Örnek kayıt",
      );
      if (i === 1)
        run(
          "INSERT INTO files(app,kind,ext,data) VALUES(1,'Onay','pdf',?)",
          files[0],
        );
    });
  });
};
export const ready = (async () => {
  if (demo) await seed();
  const code = setupCode();
  if (code && process.env.NEXT_PHASE !== "phase-production-build")
    console.log(
      "\nİlk kurulum kodu: " +
        code +
        "\nGiriş sayfasında bu kodla komisyon başkanı hesabını açın.\n",
    );
})();
