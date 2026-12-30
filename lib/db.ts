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
import path from "node:path";
import Database from "better-sqlite3-multiple-ciphers";
import { randomBytes, randomInt, scryptSync } from "node:crypto";
import { samples, simulate } from "./documents";
import { officeSheet } from "./ek3";
import { applyTerms, type Term } from "./rules";
import { stages, type Stage } from "./shared";
// Örnek hesaplar ve kayıtlar yalnız STAJ_DEMO=1 iken oluşur ve giriş yapabilir.
export const demo = process.env.STAJ_DEMO?.trim() === "1";
// Herkese açık demo alanı. Ayrı süreçte, ayrı veritabanıyla çalışır.
export const guest = demo && process.env.STAJ_GUEST?.trim() === "1";
// Demo alanı dışarıya ileti, dosya veya ücretli model çağrısı gönderemez.
if (guest)
  for (const k of [
    "OPENAI_API_KEY",
    "SMTP_URL",
    "MAIL_FROM",
    "TELEGRAM_BOT_TOKEN",
    "ADVISOR_SYNC_DIR",
    "PUSH_CONTACT",
    "STAJ_KEY",
    "STAJ_KEY_FILE",
  ])
    delete process.env[k];
// Yayındaki sitede ilk açılışta kurgu kayıtlar hazır gelir, örnek hesaplar giriş yapamaz.
const examples = !demo && process.env.STAJ_SAMPLES?.trim() === "1";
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
DROP TRIGGER IF EXISTS queue;
CREATE TRIGGER queue AFTER INSERT ON notes BEGIN
 INSERT INTO outbox(note,channel,state) SELECT NEW.id,COALESCE(p.channel,'EMAIL'),'pending' FROM users u LEFT JOIN preferences p ON p.owner=u.id
  WHERE u.id=NEW.owner AND COALESCE(p.channel,CASE WHEN (u.verified=1 OR u.admin>0) AND u.email LIKE '%@%' AND u.email NOT LIKE '%.test' THEN 'EMAIL' ELSE 'WEB' END)!='WEB';
END;
CREATE TABLE IF NOT EXISTS slips(app INTEGER PRIMARY KEY,summary TEXT);
CREATE TABLE IF NOT EXISTS outcomes(app INTEGER PRIMARY KEY,days INTEGER,reason TEXT,at TEXT,objection TEXT,objected TEXT,answer TEXT);
CREATE TABLE IF NOT EXISTS inspections(id INTEGER PRIMARY KEY,app INTEGER,day TEXT,inspector TEXT,positive INTEGER,note TEXT,at TEXT DEFAULT CURRENT_TIMESTAMP,who INTEGER);
CREATE TABLE IF NOT EXISTS terms(year INTEGER PRIMARY KEY,open TEXT,fall TEXT,school0 TEXT,school1 TEXT,feast0 TEXT,feast1 TEXT,book TEXT,exam TEXT);
CREATE TABLE IF NOT EXISTS reminders(app INTEGER,kind TEXT,at TEXT DEFAULT CURRENT_TIMESTAMP,PRIMARY KEY(app,kind));
CREATE TABLE IF NOT EXISTS incidents(id INTEGER PRIMARY KEY,app INTEGER,at TEXT DEFAULT CURRENT_TIMESTAMP,who INTEGER,reason TEXT,result TEXT);
CREATE TABLE IF NOT EXISTS opinions(id INTEGER PRIMARY KEY,app INTEGER,at TEXT DEFAULT CURRENT_TIMESTAMP,who INTEGER,name TEXT,note TEXT);
CREATE TABLE IF NOT EXISTS mailbox(id INTEGER PRIMARY KEY,host TEXT,port INTEGER,user TEXT,pass TEXT);
DROP TABLE IF EXISTS staff;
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
    // Başkanlığı devreden hesap. Ayarları yönetir, başkan bildirimi almaz.
    tech: "INTEGER DEFAULT 0",
    // Kodla girilen komisyon başkanı hesabı.
    coded: "INTEGER DEFAULT 0",
    created: "TEXT",
    informed: "TEXT",
  });
  extend("apps", {
    abroad: "INTEGER DEFAULT 0",
    // 1 işe giriş bildirgesi göründü, 2 görünmüyor.
    insured: "INTEGER DEFAULT 0",
  });
  extend("events", { who: "INTEGER" });
  extend("settings", {
    retain: "INTEGER DEFAULT 5",
    refreshed: "INTEGER DEFAULT 0",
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
export const terms = () =>
  all("SELECT * FROM terms ORDER BY year") as unknown as Term[];
applyTerms(terms());
// Demo alanı gerçek hesap bulunan bir veritabanıyla asla açılmaz.
if (
  guest &&
  one("SELECT id FROM users WHERE email NOT LIKE '%@example.test' LIMIT 1")
)
  throw Error("Demo alanı gerçek hesap içeren bir veritabanıyla açılamaz.");
// 006a5c9 sürümündeki parolasız gerçek hoca hesabı kaldırıldı.
atomic(() => {
  const old = one("SELECT id FROM users WHERE email='hoca@staj.yerel'")?.id;
  if (!old) return;
  run("DELETE FROM sessions WHERE uid=?", old);
  run(
    "DELETE FROM outbox WHERE note IN (SELECT id FROM notes WHERE owner=?)",
    old,
  );
  for (const t of ["notes", "preferences", "devices"])
    run("DELETE FROM " + t + " WHERE owner=?", old);
  run("DELETE FROM users WHERE id=?", old);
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
    "INSERT INTO notes(owner,thread,message) SELECT id,?,? FROM users WHERE admin=1 AND (tech=0 OR NOT EXISTS (SELECT 1 FROM users WHERE admin=1 AND tech=0))",
    thread,
    message,
  );
// İlk başkan hesabını, yalnız sunucu ekranını görebilen kişi açabilir.
export function setupCode() {
  if (
    demo ||
    one(
      "SELECT id FROM users WHERE admin=1 AND email NOT LIKE '%@example.test'",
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
// Demo alanında komisyonun her aşamayı görebileceği örnekler.
const showcase = async () => {
  const files = [...(await samples)];
  const from = (name: string) =>
    readFileSync(path.join(process.cwd(), "belgeler", "ornek", name));
  // Taranmış örnek formlar ve bu formların gerçek ön kontrol sonuçları.
  const reports = JSON.parse(from("basvuru/raporlar.json").toString());
  files[10] = from("ornek-defter.pdf");
  const add = (app: number, kind: string, i: number) =>
    run(
      "INSERT INTO files(app,kind,ext,data) VALUES(?,?,'pdf',?)",
      app,
      kind,
      files[i],
    );
  const grades = (values: string) =>
    JSON.stringify({
      source: "Örnek kayıt · Notlar kurgudur.",
      flags: [],
      grades: [
        "Devam durumu",
        "Sorumluluk duygusu",
        "İşi vaktinde ve tam yapma",
        "Grup çalışmasına yatkınlık",
        "Kendisini geliştirme isteği",
      ].map((name, i) => ({
        name,
        value: values[i],
        label: { A: "Pekiyi", B: "İyi", C: "Orta" }[values[i]],
      })),
    });
  atomic(() => {
    for (let i = 1; i <= 15; i++) {
      run(
        "UPDATE files SET data=? WHERE app=? AND kind='Form'",
        from("basvuru/" + i + ".pdf"),
        i,
      );
      run("UPDATE apps SET report=? WHERE id=?", JSON.stringify(reports[i]), i);
    }
    for (const i of [2, 3, 4, 5, 6, 7, 8, 15]) {
      advance(i, "sent");
      if (i === 2) continue;
      add(i, "Onay", 0);
      advance(i, "active");
      if (i === 3) continue;
      add(i, "Defter", 10);
      advance(i, "book");
      // Örnek defterin yerel OCR ile önceden çıkarılmış gerçek özeti.
      run(
        "INSERT OR REPLACE INTO books VALUES(?,?)",
        i,
        from("basvuru/defter.json").toString(),
      );
      if (i <= 4) continue;
      if (i === 5) {
        advance(
          i,
          "redo",
          "Düzeltilecek sayfalar (1) · Yapılan işi daha ayrıntılı yazın.",
        );
        continue;
      }
      run("UPDATE apps SET received=1 WHERE id=?", i);
      add(i, "Sicil", 11);
      run("INSERT INTO slips VALUES(?,?)", i, grades("ABABA"));
      if (i === 15) {
        const day = new Date().toISOString().slice(0, 10);
        const why = "Son beş günün günlük kaydı yetersiz.";
        const answer = "Son haftanın kayıtları defterin ek sayfasında var.";
        run(
          "INSERT INTO outcomes(app,days,reason,at,objection,objected) VALUES(?,15,?,?,?,?)",
          i,
          why,
          day,
          answer,
          day,
        );
        advance(i, "rejected", "15 iş günü kabul, 5 iş günü ret · " + why);
        advance(i, "objected", answer);
        continue;
      }
      advance(i, "accepted");
      if (i === 6) continue;
      advance(i, "finalized");
      if (i === 8) advance(i, "done");
    }
    advance(
      14,
      "error",
      reports[14].checks
        .map((c: { message_to_student: string }) => c.message_to_student)
        .filter(Boolean)
        .join(" "),
    );
    advance(13, "error", "Öğrenci imzası bulunamadı.");
    advance(13, "appeal", "İmzam formda var, açık renk kalemle atmıştım.");
    const ask = (
      owner: number,
      question: string,
      answer: string,
      status: string,
    ) =>
      run(
        "INSERT INTO questions(owner,question,answer,original,verified,thread,created,status,shared) VALUES(?,?,?,?,?,?,CURRENT_TIMESTAMP,?,?)",
        owner,
        question,
        answer,
        answer,
        Number(status === "confirmed"),
        "ornek-" + owner,
        status,
        Number(status === "confirmed"),
      );
    ask(
      3,
      "Cumartesi günleri staj sayılır mı?",
      "Formda E veya Evet ise tatil olmayan cumartesiler sayılır. · EK-1 md. 13, 26",
      "confirmed",
    );
    ask(
      4,
      "Ek-2 ne zaman gerekir?",
      "Ücret alacaksanız ve iş yeri devlet katkısı isteyecekse EK-2 belgesini doldurun. Kamu kurumunda gerekmez.",
      "open",
    );
    ask(
      5,
      "Staj yerimi başladıktan sonra değiştirebilir miyim?",
      "",
      "pending",
    );
    ask(
      6,
      "Staj yerimi staja başladıktan sonra değiştirebilir miyim?",
      "",
      "pending",
    );
    tellOffice("Yanıt bekleyen soru · Asya Ateş", "ornek-5");
    tellOffice("Ön kontrole itiraz · Nil Göl");
    tellOffice("Defter yüklendi · Asya Ateş");
  });
};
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
      if (!i || i > (guest || examples ? 15 : 13)) return;
      // 14. örnekte 25 iş günü var, ön kontrol geri çevirir.
      const [start, end] =
        i === 14 ? ["2026-07-20", "2026-08-21"] : ["2026-08-03", "2026-08-28"];
      run(
        "INSERT INTO apps(id,owner,company,start,end,paid,status) VALUES(?,?,?,?,?,0,'review')",
        i,
        i + 1,
        ["Atlas", "Pera", "Liman", "Ahenk"][i % 4] + " Yazılım " + i,
        start,
        end,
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
            start,
            end,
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
// Demo alanındaki her şeyi siler ve örnekleri baştan kurar.
export async function resetGuest() {
  if (!guest) throw Error();
  atomic(() => {
    for (const t of all(
      "SELECT name FROM sqlite_master WHERE type='table' AND name NOT IN ('settings','vapid','attempts') AND name NOT LIKE 'sqlite_%'",
    ))
      run("DELETE FROM " + t.name);
    run(
      "UPDATE settings SET address='buro@example.test',research=0,retain=5,refreshed=?",
      Date.now(),
    );
  });
  await seed();
  await showcase();
}
// Ziyaretçinin bıraktığı dosyalar bir günden uzun kalmaz.
export async function freshGuest() {
  const at = Number(one("SELECT refreshed FROM settings")?.refreshed);
  if (guest && Date.now() - at > 86400000) await resetGuest();
}
// Kod büyük harfe çevrilir, tire ve boşluk sayılmaz.
export const cleanCode = (code: string) =>
  code.toLocaleUpperCase("en").replace(/[^A-Z0-9]/g, "");
export function codedChair(code: string) {
  const salt = randomBytes(16).toString("hex"),
    hash = scryptSync(cleanCode(code), salt, 32);
  const old = one("SELECT id FROM users WHERE coded=1");
  if (old) {
    run("UPDATE users SET salt=?,hash=? WHERE id=?", salt, hash, old.id);
    run("DELETE FROM sessions WHERE uid=?", old.id);
    return Number(old.id);
  }
  return Number(
    run(
      "INSERT INTO users(name,no,email,admin,salt,hash,verified,coded,created,informed) VALUES('Komisyon Başkanı','','',1,?,?,1,1,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)",
      salt,
      hash,
    ).lastInsertRowid,
  );
}
export const ready = (async () => {
  if (process.env.NEXT_PHASE === "phase-production-build") return;
  if (guest) await freshGuest();
  else if (demo) await seed();
  else if (examples && !one("SELECT id FROM users")) {
    await seed();
    await showcase();
  }
  const given = process.env.STAJ_CHAIR_CODE?.trim() || "";
  if (!demo && given && !one("SELECT id FROM users WHERE coded=1")) {
    if (cleanCode(given).length < 12)
      throw Error("STAJ_CHAIR_CODE en az 12 harf veya rakam olmalı.");
    const id = codedChair(given);
    run(
      "INSERT INTO notes(owner,thread,message) SELECT ?,thread,message FROM notes WHERE owner=1 AND ?",
      id,
      Number(examples),
    );
    run("DELETE FROM outbox");
    const mail = process.env.STAJ_CHAIR_EMAIL?.trim();
    if (mail)
      run(
        "INSERT INTO preferences(owner,channel,email) VALUES(?,'EMAIL',?)",
        id,
        mail,
      );
  }
  const code = setupCode();
  if (code)
    console.log(
      "\nİlk kurulum kodu: " +
        code +
        "\nGiriş sayfasında bu kodla komisyon başkanı hesabını açın.\n",
    );
})();
