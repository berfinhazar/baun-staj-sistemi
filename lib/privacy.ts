import { strToU8, zipSync } from "fflate";
import { all, atomic, one, run } from "./db";
import { stages, type Stage } from "./shared";
// Saklama, imha ve kişinin kendi verisine erişimi.
const show = (s: unknown) =>
  String(s).slice(0, 10).split("-").reverse().join(".");
// Komisyon onayından önceki başvuru resmî kayda dönüşmemiştir.
const loose = ["error", "revise", "review", "appeal"];
export const official = (owner: number) =>
  all("SELECT status FROM apps WHERE owner=?", owner).some(
    (r) => !loose.includes(String(r.status)),
  );
export const log = (who: number, what: string) =>
  run("INSERT INTO destructions(who,what) VALUES(?,?)", who, what);
export function eraseApp(id: number) {
  const r = one("SELECT owner,company FROM apps WHERE id=?", id);
  if (!r) return 0;
  const files = all("SELECT id FROM files WHERE app=?", id);
  for (const f of files) run("DELETE FROM votes WHERE file=?", f.id as number);
  for (const t of [
    "files",
    "images",
    "books",
    "slips",
    "inspections",
    "incidents",
    "opinions",
    "reminders",
    "outcomes",
    "originals",
    "delivery",
    "events",
    "access",
  ])
    run("DELETE FROM " + t + " WHERE app=?", id);
  const mine = " WHERE owner=? AND substr(message,1,?)=?";
  const start = r.company + " · ";
  run(
    "DELETE FROM outbox WHERE note IN (SELECT id FROM notes" + mine + ")",
    r.owner as number,
    start.length,
    start,
  );
  run("DELETE FROM notes" + mine, r.owner as number, start.length, start);
  run("DELETE FROM apps WHERE id=?", id);
  return files.length;
}
export const eraseUser = (id: number, who: number, why: string) =>
  atomic(() => forget(id, who, why));
function forget(id: number, who: number, why: string) {
  const apps = all("SELECT id FROM apps WHERE owner=?", id);
  const files = apps.reduce((n, a) => n + eraseApp(Number(a.id)), 0);
  // Yanıt bekleyen sorunun metni komisyon bildirimlerinden de silinir.
  const asked =
    " FROM notes WHERE thread IN (SELECT thread FROM questions WHERE owner=? AND thread NOT IN ('','archive-import'))";
  run("DELETE FROM outbox WHERE note IN (SELECT id" + asked + ")", id);
  run("DELETE" + asked, id);
  run(
    "DELETE FROM reviews WHERE question_id IN (SELECT id FROM questions WHERE owner=? AND NOT (verified=1 AND shared=1))",
    id,
  );
  run(
    "DELETE FROM questions WHERE owner=? AND NOT (verified=1 AND shared=1)",
    id,
  );
  // Herkesle paylaşılan yanıt kalır, soranla bağı kopar.
  run("UPDATE questions SET owner=0,thread='archive-import' WHERE owner=?", id);
  run(
    "DELETE FROM outbox WHERE note IN (SELECT id FROM notes WHERE owner=?)",
    id,
  );
  for (const t of [
    "notes",
    "preferences",
    "devices",
    "chat_budget",
    "erasures",
  ])
    run("DELETE FROM " + t + " WHERE owner=?", id);
  for (const t of ["sessions", "codes"])
    run("DELETE FROM " + t + " WHERE uid=?", id);
  // Komisyonun bildirimlerinde de öğrencinin adı kalmaz.
  const tail =
    " · " + String(one("SELECT name FROM users WHERE id=?", id)?.name);
  const about =
    " FROM notes WHERE owner IN (SELECT id FROM users WHERE admin>0) AND substr(message,-?)=?";
  run(
    "DELETE FROM outbox WHERE note IN (SELECT id" + about + ")",
    tail.length,
    tail,
  );
  run("DELETE" + about, tail.length, tail);
  run("DELETE FROM users WHERE id=?", id);
  log(
    who,
    why + " · 1 hesap, " + apps.length + " başvuru, " + files + " belge",
  );
}
// Süre, stajın bittiği yılın sonundan başlar.
export function expired(today: string) {
  const years = Number(one("SELECT retain FROM settings")?.retain || 5);
  return all(
    "SELECT apps.id,name,no,company,end,status FROM apps JOIN users ON users.id=owner WHERE end IS NOT NULL AND CAST(substr(end,1,4) AS INTEGER)+?<? ORDER BY end",
    years,
    Number(today.slice(0, 4)),
  );
}
export function destroy(ids: number[], today: string, who: number) {
  return atomic(() => {
    const due = new Set(expired(today).map((r) => Number(r.id)));
    if (!ids.length || !ids.every((i) => due.has(i))) return false;
    const owners = new Set(
      ids.map((i) =>
        Number(one("SELECT owner FROM apps WHERE id=?", i)?.owner),
      ),
    );
    const files = ids.reduce((n, i) => n + eraseApp(i), 0);
    log(
      who,
      "Saklama süresi doldu · " + ids.length + " başvuru, " + files + " belge",
    );
    // Başka kaydı kalmayan öğrencinin adı ve numarası da tutulmaz.
    for (const owner of owners)
      if (!one("SELECT id FROM apps WHERE owner=?", owner))
        forget(owner, who, "Saklama süresi doldu, hesap kapandı");
    return true;
  });
}
export function exportUser(id: number) {
  const u = one(
    "SELECT name,no,email,created,informed FROM users WHERE id=?",
    id,
  )!;
  const out: Record<string, Uint8Array> = {};
  const apps = all("SELECT * FROM apps WHERE owner=? ORDER BY id", id).map(
    (a) => {
      for (const f of all(
        "SELECT id,kind,ext,data FROM files WHERE app=? AND kind NOT IN ('Sicil','Denetim')",
        a.id as number,
      ))
        out["basvuru-" + a.id + "/" + f.kind + "-" + f.id + "." + f.ext] =
          new Uint8Array(f.data as Uint8Array);
      return {
        firma: a.company,
        baslangic: show(a.start),
        bitis: show(a.end),
        ucretli: !!a.paid,
        yurtdisi: !!a.abroad,
        durum: stages[a.status as Stage],
        onkontrol: a.report ? JSON.parse(String(a.report)) : null,
        gecmis: all(
          "SELECT at,message FROM events WHERE app=? ORDER BY id",
          a.id as number,
        ),
      };
    },
  );
  out["verilerim.json"] = strToU8(
    JSON.stringify(
      {
        hesap: u,
        basvurular: apps,
        sorular: all(
          "SELECT question,answer,created FROM questions WHERE owner=? ORDER BY id",
          id,
        ),
        bildirimler: all(
          "SELECT message,created FROM notes WHERE owner=? ORDER BY id",
          id,
        ),
        not: "Gizli nitelikteki staj sicil fişi, denetleme raporu, öğretim elemanı görüşü ve usulsüzlük kaydı bu dosyada yer almaz, komisyondan istenebilir.",
      },
      null,
      2,
    ),
  );
  return zipSync(out, { level: 0 });
}
