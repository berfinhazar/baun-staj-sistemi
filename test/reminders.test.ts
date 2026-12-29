import assert from "node:assert/strict";
import test from "node:test";
process.env.STAJ_DB = ":memory:";
const { all, run } = await import("../lib/db");
const { remind } = await import("../lib/reminders");
const { applyTerms, bookDue, calendar, resultsDue, term, termError } =
  await import("../lib/rules");
const inbox = (owner: number) =>
  all("SELECT message FROM notes WHERE owner=? ORDER BY id", owner).map((n) =>
    String(n.message),
  );
test("Hatırlatmalar zamanında ve bir kez gider", () => {
  run("INSERT INTO users(id,name,email,admin) VALUES(1,'B','b@x.example',1)");
  const add = (
    id: number,
    start: string,
    end: string,
    status: string,
    abroad = 0,
  ) => {
    run("INSERT INTO users(id,name,email,admin) VALUES(?,?,?,0)", id, "Ö", id);
    run(
      "INSERT INTO apps(id,owner,company,start,end,status,abroad) VALUES(?,?,'F',?,?,?,?)",
      id,
      id,
      start,
      end,
      status,
      abroad,
    );
  };
  add(2, "2026-08-03", "2026-08-28", "active");
  add(3, "2026-08-03", "2026-08-28", "active", 1);
  add(4, "2026-08-03", "2026-08-28", "book");
  remind("2026-07-20");
  assert.equal(inbox(2).length, 0);
  remind("2026-07-31");
  remind("2026-08-01");
  assert.equal(inbox(2).length, 1);
  assert.match(inbox(2)[0], /03\.08\.2026.*işe giriş bildirgeni/);
  assert.equal(inbox(3).length, 0);
  remind("2026-08-29");
  assert.match(inbox(2)[1], /Defterini tek PDF.*30\.10\.2026/);
  remind("2026-10-25");
  remind("2026-10-26");
  assert.equal(inbox(2).length, 3);
  assert.match(inbox(2)[2], /son günü 30\.10\.2026/);
  assert.equal(inbox(1).length, 0);
  remind("2026-12-10");
  remind("2026-12-11");
  assert.deepEqual(inbox(1), [
    "1 stajın sonucu bekliyor. Açıklama için son gün 20.12.2026 (yönerge md. 7/ğ).",
  ]);
});
test("Girilen takvim hesaplara hemen yansır", () => {
  assert.equal(resultsDue("2026-08-28"), "2026-12-20");
  const t = {
    ...term(2028),
    open: "2028-07-01",
    fall: "2028-09-18",
    feast0: "2028-05-04",
    feast1: "2028-05-08",
  };
  assert.equal(calendar("2028-07-03"), "");
  assert.equal(termError(t), "");
  assert.ok(termError({ ...t, feast1: "" }));
  assert.ok(termError({ ...t, open: "2027-07-01" }));
  assert.ok(termError({ ...t, book: "2028-09-01" }));
  applyTerms([t]);
  // 3 Temmuz pazartesi. 15 Temmuz cumartesiye denk gelir.
  assert.equal(calendar("2028-07-03"), "2028-07-28");
  assert.equal(bookDue("2028-07-28"), "2028-10-17");
});
