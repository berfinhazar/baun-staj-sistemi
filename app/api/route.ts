import { readFileSync, writeFileSync, renameSync, unlinkSync } from "node:fs";
import { readFile as readDocument } from "node:fs/promises";
import path from "node:path";
import { catalog } from "../../lib/catalog";
import { NextRequest, NextResponse } from "next/server";
import { randomBytes, randomInt } from "node:crypto";
import { z } from "zod";
import {
  all,
  one,
  run,
  atomic,
  advance,
  ready,
  demo,
  guest,
  resetGuest,
  freshGuest,
  setupCode,
  tellOffice,
  terms,
  cleanCode,
  codedChair,
} from "../../lib/db";
import * as accounts from "../../lib/accounts";
import * as privacy from "../../lib/privacy";
import { digest, samples, spreadsheet } from "../../lib/documents";
import { type RecordRow, type Stage } from "../../lib/shared";

import {
  inspect,
  readDiary,
  scanSlip,
  slip,
  summarize,
} from "../../lib/vision";
import { readSlip, slipOwner } from "../../lib/slip";
import { remind } from "../../lib/reminders";
import {
  appealDue,
  applyTerms,
  concerns,
  ids,
  compare,
  parseDate,
  resultsDue,
  term,
  termError,
} from "../../lib/rules";
import {
  chatReply,
  review,
  reviewSimilar,
  importArchive,
  chatModel,
} from "../../lib/chat";
import { pushKey, trustedEndpoint } from "../../lib/push";
import { checkEk3, officeSheet, readEk3, readSheet } from "../../lib/ek3";
import { plain } from "../../lib/form";
import { harmless } from "../../lib/guard";
import {
  flush,
  mailbox,
  mailProblem,
  mailFate,
  fateText,
  smtp,
  telegram,
  type Box,
} from "../../lib/services";
import { PDFDocument } from "pdf-lib";
import { after } from "next/server";
import { keep } from "../../lib/vault";
export const runtime = "nodejs";
// Aynı bilgisayardaki sunucular birbirinin oturum çerezini kullanmaz.
const cookie =
  "staj" +
  (guest ? "_demo" : "") +
  (process.env.PORT && process.env.PORT !== "3100"
    ? "_" + process.env.PORT
    : "");
// Hazır örnek defterin özeti önceden çıkarılmıştır, yeniden okunmaz.
function knownSummary(data: Buffer) {
  const at = (name: string) =>
    path.join(process.cwd(), "belgeler", "ornek", name);
  return digest(data) === digest(readFileSync(at("ornek-defter.pdf")))
    ? readFileSync(at("basvuru/defter.json"), "utf8")
    : "";
}
// Uyuyan demo servisi, giriş sayfası açılınca uyandırılır.
let woken = 0;
function wake() {
  const url = process.env.STAJ_DEMO_URL?.trim();
  if (process.env.STAJ_LIVE !== "1" || guest || !url) return;
  if (Date.now() - woken < 600000) return;
  woken = Date.now();
  void fetch(url + "/api", { signal: AbortSignal.timeout(120000) }).catch(
    () => {},
  );
}
const site = () => ({
  demo,
  guest,
  home: guest ? process.env.STAJ_HOME_URL?.trim() || "" : "",
  live: process.env.STAJ_LIVE === "1",
  coded: !demo && !!one("SELECT id FROM users WHERE coded=1"),
  demoUrl: demo ? "" : process.env.STAJ_DEMO_URL?.trim() || "",
});
const fail = (message = "İşlem bu aşamada yapılamaz.", status = 400) =>
  NextResponse.json({ error: message }, { status });
const select = "SELECT apps.*,name,no FROM apps JOIN users ON users.id=owner ";
function user(req: NextRequest) {
  return one(
    "SELECT users.id,name,no,email,admin,must,verified,tech,coded FROM sessions JOIN users ON uid=users.id WHERE token=? AND expires>?",
    accounts.sealed(req.cookies.get(cookie)?.value),
    Date.now(),
  );
}
const research = () => !!one("SELECT research FROM settings")?.research;
// Araştırma modunda ikinci üye yalnız kör değerlendirme yapar, karar vermez.
const decides = (u: { admin?: unknown }) =>
  u.admin === 1 || (u.admin === 2 && !research());
function signIn(req: NextRequest, uid: number, body: object = { ok: true }) {
  const token = randomBytes(32).toString("hex");
  run(
    "INSERT INTO sessions VALUES(?,?,?)",
    accounts.sealed(token),
    uid,
    Date.now() + 28800000,
  );
  const res = NextResponse.json(body);
  res.cookies.set(cookie, token, {
    httpOnly: true,
    sameSite: "strict",
    secure:
      req.nextUrl.protocol === "https:" ||
      req.headers.get("x-forwarded-proto") === "https",
    path: "/",
    maxAge: 28800,
  });
  return res;
}
// Danışman klasörü ayarlıysa tablo son durumla yeniden yazılır.
function syncAdvisor(extra = 0) {
  const folder = process.env.ADVISOR_SYNC_DIR?.trim();
  if (!folder) return true;
  const tmp = path.join(
    folder,
    ".staj-" + randomBytes(10).toString("hex") + ".tmp",
  );
  try {
    const finished = all(
      select + "WHERE status='done' OR apps.id=? ORDER BY apps.id",
      extra,
    ) as unknown as RecordRow[];
    writeFileSync(tmp, spreadsheet(finished), { flag: "wx", mode: 0o600 });
    renameSync(tmp, path.join(folder, "BAUN-Staj-Danisman.xlsx"));
    return true;
  } catch {
    try {
      unlinkSync(tmp);
    } catch {}
    return false;
  }
}
const seen = (who: unknown, app: unknown, what: string) =>
  run(
    "INSERT INTO access(who,app,what) VALUES(?,?,?)",
    Number(who),
    Number(app),
    what,
  );
const today = () =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Istanbul" }).format(
    new Date(),
  );
// Hatırlatmalar saatte bir denetlenir. Site kapalıyken gidenler açılışta gider.
const timer = globalThis as { stajTimer?: NodeJS.Timeout };
const tick = async () => {
  try {
    await ready;
    await freshGuest();
    remind(today());
    await flush();
    await keep();
  } catch (e) {
    console.error(
      "Hatırlatma çalışmadı:",
      e instanceof Error ? e.name : "Hata",
    );
  }
};
if (!timer.stajTimer && process.env.NEXT_PHASE !== "phase-production-build") {
  timer.stajTimer = setInterval(tick, 3600000);
  timer.stajTimer.unref();
  void tick();
}
function download(data: Uint8Array, ext: string, name: string) {
  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type":
        ext === "pdf" ? "application/pdf" : "application/octet-stream",
      "Content-Disposition":
        (ext === "pdf" ? "inline" : "attachment") +
        '; filename="' +
        name +
        "." +
        ext +
        '"',
      "Cache-Control": "private, no-store",
    },
  });
}
export async function GET(req: NextRequest) {
  await ready;
  wake();
  const q = req.nextUrl.searchParams;
  if (q.has("document")) {
    const item = catalog.find((d) => String(d.id) === q.get("document"));
    if (!item) return fail("Belge bulunamadı.", 404);
    const latest = one(
      "SELECT data,ext FROM versions WHERE kind=? ORDER BY id DESC LIMIT 1",
      item.id,
    );
    const ext = latest ? String(latest.ext) : item.file.split(".").pop()!;
    const mime: Record<string, string> = {
      pdf: "application/pdf",
      docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      jpg: "image/jpeg",
      jpeg: "image/jpeg",
    };
    const bytes = latest
      ? (latest.data as Uint8Array)
      : await readDocument(path.join(process.cwd(), "belgeler", item.file));
    const filename = item.file.replace(/\.[^.]+$/, "." + ext);
    return new Response(new Uint8Array(bytes), {
      headers: {
        "Content-Type": mime[ext] || "application/octet-stream",
        "Content-Disposition": 'attachment; filename="' + filename + '"',
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }
  if (q.has("sample")) {
    const scanned = (
      {
        tarama: "taranmis-ek-1.pdf",
        imzasiz: "imzasiz-ek-1.pdf",
        ek3: "ornek-ek-3.xlsx",
        defter: "ornek-defter.pdf",
        sicil: "ornek-sicil.pdf",
      } as Record<string, string>
    )[q.get("sample")!];
    if (scanned)
      return new Response(
        new Uint8Array(
          await readDocument(
            path.join(process.cwd(), "belgeler", "ornek", scanned),
          ),
        ),
        {
          headers: {
            "Content-Type": "application/octet-stream",
            "Content-Disposition": 'attachment; filename="' + scanned + '"',
          },
        },
      );
    const i = Number(q.get("sample")),
      file = (await samples)[i];
    return file
      ? download(file, i === 8 ? "xlsx" : "pdf", "demo-" + i)
      : fail();
  }
  if (q.has("advisor")) {
    const key = req.headers.get("x-advisor") || "";
    if (
      !one(
        "SELECT token FROM advisor WHERE token=? AND expires>?",
        accounts.sealed(key),
        Date.now(),
      )
    )
      return fail("Bağlantı geçersiz veya süresi dolmuş.", 403);
    const rows = all(select + "WHERE status='done'") as unknown as RecordRow[];
    if (q.has("excel"))
      return download(spreadsheet(rows), "xlsx", "tamamlanan");
    return NextResponse.json(
      rows.map(({ name, no, start, end, company }) => ({
        name,
        no,
        start,
        end,
        company,
      })),
      { headers: { "Cache-Control": "no-store" } },
    );
  }
  const versions = all(
    "SELECT id,kind,created,ext FROM versions ORDER BY id DESC",
  );
  if (q.has("version")) {
    const f = one(
      "SELECT data,ext FROM versions WHERE id=? AND id IN (SELECT max(id) FROM versions GROUP BY kind)",
      Number(q.get("version")),
    );
    return f
      ? download(f.data as Uint8Array, String(f.ext), "sablon")
      : fail("Geçersiz sürüm", 404);
  }
  const u = user(req);
  if (!u)
    return q.size
      ? fail("Oturum açın.", 401)
      : NextResponse.json({
          versions,
          ...site(),
          terms: terms(),
          setup: !!setupCode(),
          chatModel: process.env.OPENAI_API_KEY?.trim() ? chatModel() : "",
          mail: accounts.canMail(),
          today: today(),
          address: "",
          rows: [],
          notes: [],
          questions: [],
        });
  // Geçici parolayla giren kişi önce kendi parolasını belirler.
  if (u.must)
    return q.size
      ? fail("Önce parolanızı değiştirin.", 403)
      : NextResponse.json({
          versions,
          ...site(),
          terms: terms(),
          today: today(),
          user: u,
          address: "",
          rows: [],
          notes: [],
          questions: [],
        });
  const lead = decides(u);
  if (q.has("mydata") && !u.admin)
    return new Response(new Uint8Array(privacy.exportUser(Number(u.id))), {
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": 'attachment; filename="verilerim.zip"',
        "Cache-Control": "private, no-store",
      },
    });
  if (q.has("file")) {
    const f = one(
      "SELECT data,ext,kind,app FROM files JOIN apps ON app=apps.id WHERE files.id=? AND (? OR (?=2 AND kind='Form') OR (owner=? AND kind NOT IN ('Sicil','Denetim')))",
      Number(q.get("file")),
      Number(lead),
      u.admin,
      u.id,
    );
    if (f && u.admin) seen(u.id, f.app, String(f.kind));
    return f
      ? download(f.data as Uint8Array, String(f.ext), "evrak")
      : fail("Belge bulunamadı.", 404);
  }
  if (q.has("export") && u.admin === 1) {
    const done = q.get("export") === "done";
    const ids = q.get("ids")?.split(",").map(Number);
    const rows = (
      all(
        select + "WHERE status=?" + (done ? "" : " AND abroad=0"),
        done ? "done" : "approved",
      ) as unknown as RecordRow[]
    ).filter((r) => !ids || ids.includes(r.id));
    seen(u.id, 0, "Excel · " + rows.length + " öğrenci");
    return download(
      done ? spreadsheet(rows) : officeFile(rows),
      "xlsx",
      done ? "danisman-tablosu" : "staj-burosu-ek-3",
    );
  }
  const study = research();
  const rows = all(
    select + "WHERE ? OR owner=? ORDER BY apps.id DESC",
    u.admin,
    u.id,
  ).map((r) => {
    const files = all(
      "SELECT id,kind,ext,created FROM files WHERE app=? AND (? OR (?=2 AND kind='Form') OR (kind NOT IN ('Sicil','Denetim') AND ?=0)) ORDER BY id DESC",
      r.id,
      Number(lead),
      u.admin,
      u.admin,
    );
    const file = files.find((f) => f.kind === "Form")?.id || 0;
    const report = r.report ? JSON.parse(String(r.report)) : null;
    const votes = u.admin ? all("SELECT * FROM votes WHERE file=?", file) : [];
    const voted = votes.some((v) => v.judge === u.id);
    // Araştırma modunda iki üye de kararını kör verir.
    const blind = u.admin && !voted && study;
    const comparison =
      votes.length === 2 && report && !report.excluded
        ? compare(
            report.checks,
            JSON.parse(String(votes[0].answers)),
            JSON.parse(String(votes[1].answers)),
          )
        : [];
    const history =
      blind || (u.admin && !lead)
        ? []
        : all(
            "SELECT at,message" +
              (u.admin
                ? ",(SELECT name FROM users WHERE id=who AND admin>0) AS who"
                : "") +
              " FROM events WHERE app=? ORDER BY id DESC",
            r.id,
          );
    const outcome = one("SELECT * FROM outcomes WHERE app=?", r.id);
    return {
      ...r,
      originalRequest:
        u.admin && !lead
          ? undefined
          : one("SELECT reason FROM originals WHERE app=?", r.id)?.reason,
      report: blind ? "" : r.report,
      files: JSON.stringify(files),
      file,
      voted,
      comparison,
      audit:
        report && !blind
          ? {
              fail: report.checks.filter(
                (c: { status: string }) => c.status === "FAIL",
              ).length,
              unsure: report.checks.filter(
                (c: { status: string }) => c.status === "UNCERTAIN",
              ).length,
              overall: report.overall,
              excluded: report.excluded,
            }
          : undefined,
      ek3: blind ? undefined : report?.ek3,
      concerns:
        !blind &&
        lead &&
        ["review", "appeal", "approved", "sent"].includes(String(r.status))
          ? concerns(
              r as unknown as RecordRow,
              all(
                "SELECT start,end FROM apps WHERE owner=? AND id!=? AND status NOT IN ('error','revise','rejected')",
                r.owner,
                r.id,
              ) as { start: string; end: string }[],
              today(),
            )
          : undefined,
      outcome:
        outcome && (!u.admin || lead)
          ? { ...outcome, due: appealDue(String(outcome.at).slice(0, 10)) }
          : undefined,
      incidents: lead
        ? all(
            "SELECT id,at,reason,result FROM incidents WHERE app=? ORDER BY id DESC",
            r.id,
          )
        : undefined,
      opinions: lead
        ? all(
            "SELECT id,at,name,note FROM opinions WHERE app=? ORDER BY id DESC",
            r.id,
          )
        : undefined,
      inspections: lead
        ? all(
            "SELECT id,day,inspector,positive,note FROM inspections WHERE app=? ORDER BY id DESC",
            r.id,
          )
        : undefined,
      slip: lead
        ? one("SELECT summary FROM slips WHERE app=?", r.id)?.summary
        : undefined,
      verified: lead
        ? one("SELECT verified FROM users WHERE id=?", r.owner)?.verified
        : undefined,
      history: JSON.stringify(history),
      summary: lead
        ? one("SELECT summary FROM books WHERE app=?", r.id)?.summary
        : null,
    };
  });
  const pref = one(
    "SELECT channel,email,code,chat IS NOT NULL AS linked FROM preferences WHERE owner=?",
    u.id,
  );
  const office = u.admin === 1;
  const inbox = all(
    "SELECT n.id,n.message,n.created,n.seen,n.thread,o.channel,o.state FROM notes n LEFT JOIN outbox o ON n.id=o.note WHERE owner=? ORDER BY n.id DESC LIMIT 100",
    u.id,
  );
  return NextResponse.json(
    {
      versions,
      chatModel: process.env.OPENAI_API_KEY?.trim() ? chatModel() : "",
      pref,
      results: lead
        ? all(
            "SELECT end FROM apps WHERE status IN ('book','accepted')",
          ).reduce<{ due: string; n: number }[]>((list, r) => {
            const due = resultsDue(String(r.end));
            const same = list.find((x) => x.due === due);
            if (same) same.n++;
            else if (due) list.push({ due, n: 1 });
            return list;
          }, [])
        : undefined,
      research: study,
      ...site(),
      terms: terms(),
      lead,
      pushKey: pushKey(),
      mail: accounts.canMail(),
      erasure: one("SELECT at FROM erasures WHERE owner=?", u.id)?.at,
      official: !u.admin && privacy.official(Number(u.id)),
      ...(office ? officeView(Number(u.id)) : {}),
      bot: !!process.env.TELEGRAM_BOT_TOKEN,
      today: today(),
      user: u,
      rows,
      access: office
        ? all(
            "SELECT at,who.name AS who,what,(SELECT s.name FROM apps JOIN users s ON s.id=owner WHERE apps.id=access.app) AS student FROM access LEFT JOIN users who ON who.id=access.who ORDER BY access.id DESC LIMIT 50",
          )
        : undefined,
      address: office ? one("SELECT address FROM settings")?.address : "",
      questions: all(
        `SELECT q.*,u.name AS student,u.no AS studentNo FROM questions q JOIN users u ON q.owner=u.id WHERE ? OR q.owner=? ORDER BY q.id DESC LIMIT 2000`,
        Number(office),
        u.id,
      ),
      inbox,
      unread: one(
        "SELECT count(*) AS n FROM notes WHERE owner=? AND seen IS NULL",
        u.id,
      )?.n,
      notes: inbox
        .slice(0, 30)
        .map(
          (n) =>
            n.message + (n.channel ? " · " + n.channel + " / " + n.state : ""),
        ),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
// Hesaplar, silme talepleri ve süresi dolan kayıtlar yalnız başkana gider.
function officeView(me: number) {
  return {
    accounts: all(
      "SELECT id,name,no,email,admin,verified,tech,coded,created,(SELECT count(*) FROM apps WHERE owner=users.id) AS apps FROM users WHERE id!=? ORDER BY admin DESC,name",
      me,
    ),
    mailbox: shownBox(),
    samples: demo
      ? 0
      : one("SELECT count(*) n FROM users WHERE email LIKE '%@example.test'")
          ?.n,
    retain: one("SELECT retain FROM settings")?.retain,
    expired: privacy.expired(today()),
    erasures: all(
      "SELECT owner AS id,name,no,at,date(at,'+30 days') AS due FROM erasures JOIN users ON users.id=owner ORDER BY at",
    ),
    destructions: all(
      "SELECT at,what FROM destructions ORDER BY id DESC LIMIT 50",
    ),
  };
}
// Şifre hiçbir yanıtta yer almaz.
function shownBox() {
  const box = mailbox();
  return box ? { user: box.user, fixed: box.fixed } : undefined;
}
function officeFile(rows: RecordRow[]) {
  return officeSheet(
    rows.map((r) => {
      const f = one(
        "SELECT data FROM files WHERE app=? AND kind='Excel' ORDER BY id DESC LIMIT 1",
        r.id,
      );
      return { ...r, ek3: f ? readEk3(f.data as Uint8Array) : null };
    }),
  );
}
async function readFile(form: FormData, kind: string) {
  const file = form.get(kind);
  if (
    !(file instanceof File) ||
    !file.size ||
    file.size > (kind === "Defter" ? 25 : 5) * 1024 * 1024
  )
    throw Error();
  const ext = file.name.toLowerCase().split(".").pop()!;
  const data = Buffer.from(await file.arrayBuffer());
  const ok = ext === "pdf" && data.subarray(0, 5).toString() === "%PDF-";
  const zip = data.readUInt32BE(0) === 0x504b0304;
  if (
    kind === "Excel"
      ? !(
          ext === "xlsx" &&
          zip &&
          data.includes(Buffer.from("xl/workbook.xml"))
        )
      : !(
          ok ||
          (kind !== "Defter" &&
            ((["jpg", "jpeg"].includes(ext) &&
              data[0] === 255 &&
              data[1] === 216) ||
              (ext === "docx" &&
                zip &&
                data.includes(Buffer.from("word/document.xml")))))
        )
  )
    throw Error();
  if (!(await harmless(data, ext))) throw Error();
  return { kind, ext, data };
}
function save(id: number, f: Awaited<ReturnType<typeof readFile>>) {
  run(
    "INSERT INTO files(app,kind,ext,data) VALUES(?,?,?,?)",
    id,
    f.kind,
    f.ext,
    f.data,
  );
}
// CSV, XLSX veya JSON arşivinden soru-cevap çiftlerini alır.
async function archiveRows(file: File): Promise<[string, string][]> {
  const data = new Uint8Array(await file.arrayBuffer());
  const isQ = (s: string) => /^(soru|question)/.test(plain(s.trim()));
  const isA = (s: string) => /^(cevap|yanit|answer)/.test(plain(s.trim()));
  if (/\.json$/i.test(file.name)) {
    const list = JSON.parse(new TextDecoder().decode(data));
    if (!Array.isArray(list)) return [];
    return list.flatMap((x): [string, string][] => {
      const keys = Object.keys(x ?? {});
      const q = keys.find(isQ),
        a = keys.find(isA);
      return q && a ? [[String(x[q] ?? ""), String(x[a] ?? "")]] : [];
    });
  }
  let rows: string[][];
  if (/\.xlsx$/i.test(file.name)) rows = readSheet(data);
  else {
    let text = new TextDecoder("utf-8").decode(data);
    if (text.includes("\uFFFD"))
      text = new TextDecoder("windows-1254").decode(data);
    text = text.replace(/^\uFEFF/, "");
    const first = text.split("\n", 1)[0];
    const mark = [";", "\t", ","].reduce((a, b) =>
      first.split(b).length > first.split(a).length ? b : a,
    );
    rows = [[]];
    let cell = "",
      quoted = false;
    for (let i = 0; i <= text.length; i++) {
      const c = text[i];
      if (quoted && c !== undefined) {
        if (c !== '"') cell += c;
        else if (text[i + 1] === '"') {
          cell += c;
          i++;
        } else quoted = false;
      } else if (c === '"' && !cell) quoted = true;
      else if (c === mark || c === "\n" || c === undefined) {
        rows.at(-1)!.push(cell.trim());
        cell = "";
        if (c === "\n") rows.push([]);
      } else cell += c;
    }
  }
  const head = rows.findIndex((r) => r.some(isQ) && r.some(isA));
  if (head < 0) return [];
  const q = rows[head].findIndex(isQ),
    a = rows[head].findIndex(isA);
  return rows.slice(head + 1).map((r) => [r[q] || "", r[a] || ""]);
}
export async function POST(req: NextRequest) {
  if (req.headers.get("x-staj") !== "1") return fail();
  await ready;
  // Gövde belleğe alınmadan önce boyutuna bakılır. Oturumsuz istek dosya taşımaz.
  const length = Number(req.headers.get("content-length"));
  if (!length) return fail("İstek boyutu bilinmiyor.", 411);
  if (length > (user(req) ? 32 * 1024 * 1024 : 64 * 1024))
    return fail("Gönderilen veri çok büyük.", 413);
  try {
    after(async () => {
      await flush();
      await keep();
    });
    const form = await req.formData();
    const get = (k: string) => String(form.get(k) || "").trim();
    const action = get("action"),
      id = Number(get("id")),
      note = get("note").slice(
        0,
        ["answer", "edit"].includes(action) ? 4000 : 600,
      );
    const success = NextResponse.json({ ok: true });
    const email = accounts.address(get("email"));
    const from =
      "ip:" +
      ((process.env.RENDER && req.headers.get("cf-connecting-ip")) ||
        req.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() ||
        "yerel");
    const late = "Çok fazla deneme yapıldı. 15 dakika sonra deneyin.";
    // Komisyon başkanı, kendisine verilen kodla girer.
    if (action === "chairLogin") {
      if (
        accounts.limited("kod-giris:" + from, 10, false) ||
        accounts.limited("kod-giris", 200, false)
      )
        return fail(late, 429);
      const chair = demo
        ? undefined
        : one("SELECT * FROM users WHERE coded=1 AND admin=1");
      if (!accounts.matches(chair, cleanCode(get("code")))) {
        accounts.limited("kod-giris:" + from, 10);
        accounts.limited("kod-giris", 200);
        return fail("Kod hatalı.");
      }
      return signIn(req, Number(chair!.id));
    }
    if (["login", "forgot", "register"].includes(action) && !email)
      return fail("E-posta adresinizi yazın.");
    if (action === "login") {
      run("DELETE FROM sessions WHERE expires<?", Date.now());
      // Adres başına sınır, çok hesapta aynı parolayı denemeyi de durdurur.
      if (
        accounts.limited(email, 8, false) ||
        accounts.limited("giris:" + from, 60, false)
      )
        return fail(late, 429);
      const found = one("SELECT * FROM users WHERE lower(email)=?", email);
      if (
        !accounts.matches(found, get("password")) ||
        (!demo && accounts.example(email))
      ) {
        accounts.limited(email, 8);
        accounts.limited("giris:" + from, 60);
        return fail("E-posta veya parola hatalı.");
      }
      run("DELETE FROM attempts WHERE email=?", email);
      if (accounts.awaiting(found!.id)) {
        if (!accounts.limited("kod:" + email, 5)) {
          const problem = await accounts.resend(Number(found!.id), email);
          if (problem.startsWith("Kod gönderilemedi")) return fail(problem);
        }
        return NextResponse.json({ ok: true, verify: true });
      }
      return signIn(req, Number(found!.id));
    }
    if (action === "visit" || action === "demoReset") {
      if (!guest) return fail("Demo hesabı yalnız demo alanında açılır.", 403);
      if (accounts.limited(action + ":" + from, action === "visit" ? 60 : 6))
        return fail(late, 429);
      if (action === "demoReset") {
        if (!user(req)) return fail("Tekrar giriş yapın.", 401);
        await resetGuest();
      } else await freshGuest();
      return signIn(req, get("role") === "student" ? 2 : 1);
    }
    if (
      guest &&
      [
        "register",
        "setup",
        "forgot",
        "password",
        "mailbox",
        "mailTest",
      ].includes(action)
    )
      return fail("Bu işlem demo alanında kapalı.", 403);
    if (action === "register" || action === "setup") {
      if (accounts.limited(from, 30)) return fail(late, 429);
      if (!get("informed"))
        return fail("Aydınlatma metnini okuyup işaretleyin.");
      const account = {
        name: get("name"),
        no: action === "setup" ? "" : get("no").replace(/\s/g, ""),
        email,
        password: get("password"),
        // Dışarıdan açılan hesap her zaman öğrenci hesabıdır.
        admin: Number(action === "setup"),
      };
      const made: { error?: string; id?: number; verify?: boolean } =
        action === "setup"
          ? accounts.firstChair(get("code"), account)
          : await accounts.register(account);
      if (made.error) return fail(made.error);
      return made.verify
        ? NextResponse.json({ ok: true, verify: true })
        : signIn(req, made.id!);
    }
    if (action === "forgot") {
      if (!accounts.canMail())
        return fail(
          "Bu sunucuda e-posta kapalı. Staj komisyonundan geçici parola isteyin.",
        );
      if (accounts.limited(from, 30) || accounts.limited("kod:" + email, 5))
        return fail(late, 429);
      const problem = await accounts.forgot(email);
      return problem ? fail(problem) : success;
    }
    if (action === "resend") {
      if (accounts.limited(from, 30) || accounts.limited("kod:" + email, 5))
        return fail(late, 429);
      const found = one("SELECT id FROM users WHERE lower(email)=?", email);
      // Kayıtsız ya da doğrulanmış adreste de aynı yanıt döner.
      if (!found || !accounts.awaiting(found.id)) return success;
      const problem = await accounts.resend(Number(found.id), email);
      return problem ? fail(problem) : success;
    }
    if (action === "verify" || action === "reset") {
      if (accounts.limited(from, 30)) return fail(late, 429);
      const found = one(
        "SELECT id,email,no FROM users WHERE lower(email)=?",
        email,
      );
      if (action === "reset") {
        const problem = accounts.weak(
          get("password"),
          email,
          String(found?.no || ""),
        );
        if (problem) return fail(problem);
      }
      if (
        !found ||
        !accounts.useCode(
          Number(found.id),
          action,
          get("code").replace(/\s/g, ""),
        )
      )
        return fail("Kod yanlış veya süresi dolmuş.");
      if (action === "reset") {
        accounts.setPassword(found.id, get("password"));
        run("DELETE FROM sessions WHERE uid=?", found.id);
        run("DELETE FROM attempts WHERE email=?", email);
        // Kod aynı adrese gittiği için adres de doğrulanmış olur.
        run("DELETE FROM codes WHERE uid=?", found.id);
      }
      run("UPDATE users SET verified=1 WHERE id=?", found.id);
      return signIn(req, Number(found.id));
    }
    const u = user(req);
    if (action === "ask") {
      if (!note) return fail("Bir soru yazın.");
      if ((!u || guest) && accounts.limited("soru:" + from, 120))
        return fail(late, 429);
      if (
        u &&
        Number(
          one(
            "SELECT count(*) n FROM questions WHERE owner=? AND created>datetime('now','-1 hour')",
            u.id,
          )?.n,
        ) >= 30
      )
        return fail("Bir saatte en çok 30 soru sorabilirsiniz.", 429);
      return NextResponse.json(
        await chatReply(
          note,
          u && !u.admin ? Number(u.id) : 0,
          get("thread"),
          get("previous").slice(0, 600),
        ),
      );
    }
    if (!u) return fail("Tekrar giriş yapın.", 401);
    if (action === "seen" || action === "seenAll") {
      if (!Number.isSafeInteger(id) || id < 1) return fail();
      run(
        "UPDATE notes SET seen=CURRENT_TIMESTAMP WHERE owner=? AND seen IS NULL AND id " +
          (action === "seen" ? "=" : "<=") +
          " ?",
        u.id,
        id,
      );
      return success;
    }
    if (action === "share" && u.admin === 1) {
      run("DELETE FROM advisor");
      const token = randomBytes(32).toString("hex");
      run(
        "INSERT INTO advisor VALUES(?,?)",
        accounts.sealed(token),
        Date.now() + 86400000,
      );
      return NextResponse.json({ token });
    }
    if (action === "revoke" && u.admin === 1) {
      run("DELETE FROM advisor");
      return success;
    }
    if (action === "logout") {
      run(
        "DELETE FROM sessions WHERE token=?",
        accounts.sealed(req.cookies.get(cookie)!.value),
      );
      success.cookies.delete(cookie);
      return success;
    }
    if (action === "password" && u.coded)
      return fail("Bu hesaba kodla girilir. Kod Ayarlar’dan yenilenir.");
    if (action === "password") {
      if (accounts.limited("parola:" + u.id, 8, false)) return fail(late, 429);
      if (
        !accounts.matches(
          one("SELECT salt,hash FROM users WHERE id=?", u.id),
          get("current"),
        )
      ) {
        accounts.limited("parola:" + u.id, 8);
        return fail("Şimdiki parolanız yanlış.");
      }
      const next = get("password");
      if (next === get("current"))
        return fail("Yeni parola eskisinden farklı olmalı.");
      const problem = accounts.weak(next, String(u.email), String(u.no));
      if (problem) return fail(problem);
      accounts.setPassword(u.id, next);
      run(
        "DELETE FROM sessions WHERE uid=? AND token!=?",
        u.id,
        accounts.sealed(req.cookies.get(cookie)!.value),
      );
      return NextResponse.json({
        ok: true,
        message: "Parolanız değişti. Diğer cihazlardaki oturumlar kapatıldı.",
      });
    }
    if (u.must) return fail("Önce parolanızı değiştirin.", 403);
    // Belge okuma işlemciyi yorar. Demo ziyaretçisi ve öğrenci sınırlıdır.
    if (
      (guest || !u.admin) &&
      (["summarize", "diary"].includes(action) ||
        [...form.values()].some((v) => v instanceof File && v.size)) &&
      accounts.limited("yukle:" + (guest ? from : u.id), guest ? 80 : 30)
    )
      return fail(late, 429);
    if (
      (guest || !u.admin) &&
      ["apply", "Defter"].includes(action) &&
      Number(
        one(
          "SELECT sum(length(data)) n FROM files WHERE ? OR app IN (SELECT id FROM apps WHERE owner=?)",
          Number(guest),
          u.id,
        )?.n,
      ) >
        300 * 1024 * 1024
    )
      return fail("Belge alanı doldu. Staj komisyonuna bildirin.");
    if (action === "vote" && u.admin && !research())
      return fail("Bağımsız değerlendirme için araştırma modunu açın.");
    if (action === "vote" && u.admin) {
      const row = one(
        "SELECT id FROM files WHERE app=? AND kind='Form' ORDER BY id DESC",
        id,
      );
      if (!row || Number(row.id) !== Number(get("file")))
        return fail("Belge değişmiş. Yenileyin.");
      const answers = Object.fromEntries(ids.map((k) => [k, get("v" + k)]));
      if (!Object.values(answers).every((v) => ["OK", "FAIL"].includes(v)))
        return fail("Her maddeye karar verin.");
      if (
        !run(
          "INSERT OR IGNORE INTO votes VALUES(?,?,?)",
          row.id,
          u.id,
          JSON.stringify(answers),
        ).changes
      )
        return fail("Karar zaten kaydedildi.");
      return success;
    }
    if (
      action === "version" &&
      u.admin === 1 &&
      catalog.some((item) => item.id === id)
    ) {
      const d = await readFile(form, id === 8 ? "Excel" : "Şablon");
      run(
        "INSERT INTO versions(kind,ext,data) VALUES(?,?,?)",
        id,
        d.ext,
        d.data,
      );
      return success;
    }
    if (action === "pref") {
      const channel = z
        .enum(["WEB", "EMAIL", "TELEGRAM", "PUSH"])
        .parse(get("channel"));
      const email = channel === "EMAIL" ? z.email().parse(get("email")) : "";
      if (
        (channel === "EMAIL" && !accounts.canMail()) ||
        (channel === "TELEGRAM" && !process.env.TELEGRAM_BOT_TOKEN) ||
        (channel === "PUSH" && guest)
      )
        return fail("Bu kanal için sunucu ayarı eksik.");
      if (channel === "PUSH") {
        const subscription = z
          .object({
            endpoint: z.string().max(1000).refine(trustedEndpoint),
            keys: z.object({
              p256dh: z.string().max(200),
              auth: z.string().max(100),
            }),
          })
          .parse(JSON.parse(get("subscription")));
        run(
          "INSERT OR REPLACE INTO devices VALUES(?,?,?)",
          subscription.endpoint,
          u.id,
          JSON.stringify(subscription),
        );
      }
      const code =
        channel === "TELEGRAM" ? randomBytes(12).toString("hex") : null;
      run(
        "INSERT OR REPLACE INTO preferences VALUES(?,?,?,?,?,?)",
        u.id,
        code ? "WEB" : channel,
        email,
        null,
        code,
        Date.now(),
      );
      return success;
    }
    if (action === "link") {
      const p = one("SELECT * FROM preferences WHERE owner=?", u.id);
      if (!p?.code || Number(p.created) < Date.now() - 600000)
        return fail("Eşleştirme kodu geçersiz.");
      const updates = await telegram("getUpdates", { limit: 100 });
      const chat = updates.find(
        (x: { message?: { text: string; chat: { type: string } } }) =>
          x.message?.chat.type === "private" &&
          x.message.text === "/start " + p.code,
      )?.message.chat.id;
      if (!chat) return fail("Botta /start kodunu gönderin.");
      run(
        "UPDATE preferences SET channel='TELEGRAM',chat=?,code=NULL WHERE owner=?",
        String(chat),
        u.id,
      );
      return success;
    }
    if (action === "deleteRequest" && !u.admin) {
      if (accounts.limited("parola:" + u.id, 8, false)) return fail(late, 429);
      if (
        !accounts.matches(
          one("SELECT salt,hash FROM users WHERE id=?", u.id),
          get("password"),
        )
      ) {
        accounts.limited("parola:" + u.id, 8);
        return fail("Parolanız yanlış.");
      }
      if (!privacy.official(Number(u.id))) {
        privacy.eraseUser(Number(u.id), 0, "Öğrenci kendi hesabını sildi");
        success.cookies.delete(cookie);
        return success;
      }
      if (
        run("INSERT OR IGNORE INTO erasures(owner) VALUES(?)", u.id).changes
      ) {
        tellOffice("Veri silme talebi · " + u.name);
        run(
          "INSERT INTO notes(owner,message) VALUES(?,?)",
          u.id,
          "Silme talebiniz komisyona iletildi. En geç 30 gün içinde yanıtlanır.",
        );
      }
      return NextResponse.json({
        ok: true,
        message: "Silme talebiniz komisyona iletildi.",
      });
    }
    // Yeni kod eskisini geçersiz kılar. Kodu veren kişi başkanlıktan çıkar.
    if (u.admin === 1 && action === "chairCode" && !demo) {
      const letters = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
      const code = Array.from(
        { length: 12 },
        (_, i) => (i && i % 4 === 0 ? "-" : "") + letters.charAt(randomInt(31)),
      ).join("");
      atomic(() => {
        codedChair(code);
        if (!u.coded) run("UPDATE users SET tech=1 WHERE id=?", u.id);
      });
      return NextResponse.json({ ok: true, code });
    }
    if (u.admin === 1 && action === "resume") {
      run("UPDATE users SET tech=0 WHERE id=?", u.id);
      return success;
    }
    if (u.admin === 1 && action === "staffAdd") {
      const password = accounts.temporary();
      const account = {
        name: get("name"),
        no: "",
        email,
        password,
        admin: get("role") === "chair" ? 1 : 2,
      };
      const problem = accounts.invalid(account);
      if (problem) return fail(problem);
      if (!accounts.create(account, 1, 1)) return fail(accounts.taken);
      return NextResponse.json({ ok: true, password, email });
    }
    if (u.admin === 1 && ["mailbox", "mailTest", "mailOff"].includes(action)) {
      if (accounts.limited("posta:" + u.id, 15)) return fail(late, 429);
      if (action === "mailOff") {
        run("DELETE FROM mailbox");
        return success;
      }
      let box: Box | null = mailbox();
      if (action === "mailbox") {
        const user = z.email().parse(get("user"));
        const gmail = /@(gmail|googlemail)\.com$/i.test(user);
        box = {
          user,
          host: gmail ? "smtp.gmail.com" : get("host").toLowerCase(),
          port: gmail ? 465 : Number(get("port") || 587),
          pass: gmail ? get("pass").replace(/\s/g, "") : get("pass"),
        };
        const near = box.host === "127.0.0.1";
        if (
          !box.pass ||
          !/^[a-z0-9][a-z0-9.-]{2,200}$/.test(box.host) ||
          (!near && ![465, 587].includes(box.port))
        )
          return fail("Adresi, şifreyi ve posta sunucusunu kontrol edin.");
      }
      if (!box) return fail("Önce bir e-posta hesabı bağlayın.");
      const to = String(
        u.email ||
          one("SELECT email FROM preferences WHERE owner=?", u.id)?.email ||
          "",
      );
      if (!to)
        return fail("Önce Bildirimler bölümüne kendi e-postanızı yazın.");
      try {
        await smtp(box).sendMail({
          to,
          subject: "Staj Merkezi deneme iletisi",
          text: "E-posta gönderimi çalışıyor. Bu ileti Ayarlar sayfasından gönderildi.",
        });
        // Brevo sonucu birkaç saniye sonra bildirir.
        if (!box.host && process.env.BREVO_API_KEY) {
          let fate = "";
          for (let i = 0; i < 4 && !fate; i++) {
            await new Promise((ok) => setTimeout(ok, 2000));
            fate = await mailFate(to);
          }
          if (fate && fate !== "delivered") return fail(fateText(fate));
          return NextResponse.json({
            ok: true,
            message: fate
              ? to +
                " adresine teslim edildi. Gelen kutusunda yoksa Spam klasörüne bakın."
              : "Brevo iletiyi aldı, teslim bilgisi henüz gelmedi. Bir dakika sonra gelen kutusuna ve Spam klasörüne bakın.",
          });
        }
      } catch (e) {
        return fail(mailProblem(e));
      }
      if (action === "mailbox") {
        run(
          "INSERT OR REPLACE INTO mailbox VALUES(1,?,?,?,?)",
          box.host,
          box.port,
          box.user,
          box.pass,
        );
        tellOffice("E-posta gönderimi bağlandı · " + box.user);
      }
      return NextResponse.json({
        ok: true,
        message:
          "Deneme iletisi " +
          to +
          " adresine gönderildi. Gelen kutusunu ve istenmeyenleri kontrol edin.",
      });
    }
    if (
      u.admin === 1 &&
      ["temporary", "verifyUser", "removeUser", "keepUser"].includes(action)
    ) {
      const other = one("SELECT * FROM users WHERE id=? AND id!=?", id, u.id);
      if (!other) return fail();
      if (action === "temporary" && other.coded)
        return fail("Bu hesabın kodunu “Kodu yenile” düğmesiyle değiştirin.");
      if (action === "temporary") {
        const password = accounts.temporary();
        accounts.setPassword(id, password, 1);
        run("DELETE FROM sessions WHERE uid=?", id);
        run("DELETE FROM codes WHERE uid=?", id);
        return NextResponse.json({ ok: true, password, email: other.email });
      }
      if (action === "verifyUser") {
        run("UPDATE users SET verified=1 WHERE id=?", id);
        run("DELETE FROM codes WHERE uid=?", id);
        return success;
      }
      if (action === "keepUser") {
        if (!note) return fail("Gerekçeyi yazın.");
        if (!run("DELETE FROM erasures WHERE owner=?", id).changes)
          return fail();
        run(
          "INSERT INTO notes(owner,message) VALUES(?,?)",
          id,
          "Silme talebiniz kabul edilmedi · " + note,
        );
        return success;
      }
      // Hesap, yalnız adı doğru yazılınca kalıcı olarak silinir.
      if (plain(get("name")) !== plain(String(other.name)))
        return fail("Silmek için hesap sahibinin adını aynen yazın.");
      privacy.eraseUser(id, Number(u.id), "Komisyon hesabı sildi");
      if (!syncAdvisor())
        return fail("Kayıt silindi ama danışman Excel dosyası güncellenemedi.");
      return success;
    }
    if (u.admin === 1 && action === "removeSamples" && !demo) {
      for (const x of all(
        "SELECT id FROM users WHERE email LIKE '%@example.test'",
      ))
        privacy.eraseUser(Number(x.id), Number(u.id), "Örnek kayıt silindi");
      return success;
    }
    if (u.admin === 1 && action === "retain") {
      const years = z.coerce.number().int().min(1).max(50).parse(get("years"));
      run("UPDATE settings SET retain=?", years);
      return success;
    }
    if (u.admin === 1 && action === "destroy") {
      const chosen = [...new Set(form.getAll("selected").map(Number))];
      if (get("confirm").toLocaleUpperCase("tr") !== "SİL")
        return fail("Onaylamak için SİL yazın.");
      if (!privacy.destroy(chosen, today(), Number(u.id)))
        return fail("Yalnız saklama süresi dolan kayıtlar silinebilir.");
      if (!syncAdvisor())
        return fail(
          "Kayıtlar silindi ama danışman Excel dosyası güncellenemedi.",
        );
      return success;
    }
    if (!u.admin && action === "apply") {
      const company = get("company"),
        start = get("start"),
        end = get("end"),
        paid = Number(!!get("paid")),
        abroad = Number(!!get("abroad"));
      if (
        !get("consent") ||
        !get("read") ||
        !company ||
        company.length > 100 ||
        !z.iso.date().safeParse(start).success ||
        !z.iso.date().safeParse(end).success ||
        end <= start
      )
        return fail("Onayları, firmayı ve tarih sırasını kontrol edin.");
      // Kamu kurumunda ve devlet katkısı istenmeyen stajda EK-2 doldurulmaz.
      const free = paid && !!get("noEk2");
      const why =
        new Date(start).getUTCDay() !== 1 ? get("why").slice(0, 300) : "";
      const docs = await Promise.all(
        (paid && !free ? ["Form", "Excel", "Ek-2"] : ["Form", "Excel"]).map(
          (k) => readFile(form, k),
        ),
      );
      const { hashes, ...result } = await inspect(
        docs[0].data,
        docs[0].ext,
        today(),
        (h) => !!one("SELECT app FROM images WHERE hash=? AND app!=?", h, id),
        demo && !!get("demo"),
      );
      const mismatch =
        "readStart" in result &&
        ((parseDate(result.readStart || "") &&
          parseDate(result.readStart || "") !== start) ||
          (parseDate(result.readEnd || "") &&
            parseDate(result.readEnd || "") !== end) ||
          (/^(e|evet|h|hayır)$/i.test(result.readPaid || "") &&
            Number(/^e/i.test(result.readPaid || "")) !== paid) ||
          (/^(e|evet|h|hayır)$/i.test(result.readAbroad || "") &&
            Number(/^e/i.test(result.readAbroad || "")) !== abroad));

      const account = String(
        one("SELECT no FROM users WHERE id=?", u.id)?.no || "",
      );
      const otherStudent =
        "readNo" in result &&
        /^\d{12}$/.test(result.readNo || "") &&
        result.readNo !== account;
      // Yalnız hazır eğitim formu EK-3 kontrolünden muaftır.
      const table = !("readNo" in result)
        ? []
        : checkEk3(readEk3(docs[1].data), { no: account, start, end, paid });
      Object.assign(result, { ek3: table });
      return atomic(() => {
        let app = id;
        if (id) {
          if (
            !one(
              "SELECT id FROM apps WHERE id=? AND owner=? AND status IN ('error','revise')",
              id,
              u.id,
            )
          )
            return fail();
        } else
          app = Number(
            run("INSERT INTO apps(owner) VALUES(?)", u.id).lastInsertRowid,
          );
        run(
          "UPDATE apps SET company=?,start=?,end=?,paid=?,abroad=?,insured=0,consent=CURRENT_TIMESTAMP,report=? WHERE id=?",
          company,
          start,
          end,
          paid,
          abroad,
          JSON.stringify(result),
          app,
        );
        docs.forEach((d) => save(app, d));
        hashes.forEach((h) => run("INSERT INTO images VALUES(?,?)", app, h));
        const stop =
          result.overall === "FAIL" ||
          result.excluded ||
          mismatch ||
          otherStudent ||
          table.length > 0;
        if (!stop) tellOffice("Yeni başvuru · " + u.name);
        advance(
          app,
          stop ? "error" : "review",
          (mismatch
            ? "Başvuruda girdiğin tarih, ücret veya yurt dışı bilgisi formdakinden farklı. "
            : "") +
            (otherStudent
              ? "Formdaki öğrenci numarası hesabındaki numarayla aynı değil. "
              : "") +
            table.map((t) => t + " ").join("") +
            result.checks
              .map((c) => c.message_to_student)
              .filter(Boolean)
              .join(" ") +
            (why ? " Pazartesi başlamama gerekçesi: " + why : "") +
            (free
              ? " EK-2 yüklenmedi, iş yeri kamu kurumu ya da devlet katkısı istemiyor."
              : ""),
        );
        return success;
      });
    }
    if (u.admin === 1 && action === "address") {
      run("UPDATE settings SET address=?", z.email().parse(get("address")));
      return success;
    }
    if (u.admin === 1 && action === "term") {
      const t = {
        ...Object.fromEntries(
          Object.keys(term(0)).map((k) => [k, get(k).slice(0, 10)]),
        ),
        year: Number(get("year")),
      } as ReturnType<typeof term>;
      const problem = termError(t);
      if (problem) return fail(problem);
      run(
        "INSERT OR REPLACE INTO terms(year,open,fall,school0,school1,feast0,feast1,book,exam) VALUES(?,?,?,?,?,?,?,?,?)",
        t.year,
        t.open,
        t.fall,
        t.school0,
        t.school1,
        t.feast0,
        t.feast1,
        t.book,
        t.exam,
      );
      applyTerms([t]);
      return NextResponse.json({
        ok: true,
        message:
          t.year +
          " takvimi kaydedildi. Planlayıcı, ön kontrol ve asistan bunu kullanıyor.",
      });
    }
    if (u.admin === 1 && action === "research") {
      run("UPDATE settings SET research=?", Number(get("on") === "on"));
      return success;
    }
    if (u.admin === 1 && action === "importQA") {
      const file = form.get("Arşiv");
      if (!(file instanceof File) || !file.size || file.size > 5_000_000)
        return fail("En çok 5 MB’lık bir XLSX, CSV veya JSON dosyası seçin.");
      const pairs = await archiveRows(file);
      if (!pairs.length)
        return fail("Dosyada “soru” ve “cevap” sütunları bulunamadı.");
      const result = importArchive(pairs);
      return NextResponse.json({
        ok: true,
        message:
          result.added +
          " yeni soru-cevap eklendi, " +
          result.changed +
          " kayıt güncellendi. Asistan artık bunları kaynak olarak kullanıyor.",
      });
    }
    if (u.admin === 1 && action === "sendOffice") {
      const selected = [...new Set(form.getAll("selected").map(Number))];
      const rows = (
        all(
          select + "WHERE status='approved' AND abroad=0",
        ) as unknown as RecordRow[]
      ).filter((r) => selected.includes(r.id));
      const address = z
        .email()
        .parse(one("SELECT address FROM settings")?.address);
      if (!selected.length || selected.length !== rows.length)
        return fail("Onaylı ve henüz gönderilmemiş kayıtları seçin.");
      if (address.endsWith(".test"))
        return fail(
          "Önce Ayarlar → Staj bürosu bölümüne e-posta adresini yazın.",
        );
      const locked = atomic(() => {
        if (
          selected.some((i) => one("SELECT app FROM delivery WHERE app=?", i))
        )
          return false;
        selected.forEach((i) => run("INSERT INTO delivery VALUES(?)", i));
        return true;
      });
      if (!locked) return fail("Gönderim zaten işleniyor.");
      try {
        const receipt = await smtp().sendMail({
          to: address,
          subject: "Yaz stajı sigorta girişleri · " + rows.length + " öğrenci",
          text:
            "Merhaba,\n\nStaj başvurusu komisyonca onaylanan " +
            rows.length +
            " öğrencinin bilgileri EK-3 düzeninde ektedir. Sigorta işlemlerinin yapılmasını rica ederiz.\n\nBilgisayar Mühendisliği Staj Komisyonu",
          attachments: [
            {
              filename: "staj-burosu-ek-3.xlsx",
              content: Buffer.from(officeFile(rows)),
            },
          ],
        });
        if (!receipt.accepted.length) throw Error();
      } catch (e) {
        selected.forEach((i) => run("DELETE FROM delivery WHERE app=?", i));
        return fail(mailProblem(e) + " Kayıtların durumu değişmedi.");
      }
      atomic(() =>
        selected.forEach((i) => advance(i, "sent", "", Number(u.id))),
      );
      return success;
    }
    if (u.admin === 1 && action === "simulate") {
      const ids = [...new Set(form.getAll("selected").map(Number))];
      return atomic(() => {
        if (
          !ids.length ||
          !ids.every((i) =>
            one(
              "SELECT id FROM apps WHERE id=? AND status='approved' AND abroad=0 AND id NOT IN (SELECT app FROM delivery)",
              i,
            ),
          )
        )
          return fail();
        ids.forEach((i) =>
          advance(
            i,
            "sent",
            demo ? "Demo gönderimi · e-posta çıkmadı" : "",
            Number(u.id),
          ),
        );
        return success;
      });
    }
    if (
      u.admin === 1 &&
      ["answer", "confirm", "wrong", "edit"].includes(action)
    ) {
      if (!review(id, action, note, get("shared") === "on", get("version")))
        return fail("Yanıtı kontrol edin. Değişmiş bir kaydı tekrar açın.");
      if (action !== "wrong")
        reviewSimilar(id, form.getAll("also").map(Number), note);
      return success;
    }
    if (["summarize", "diary"].includes(action) && decides(u)) {
      const f = one(
        "SELECT id,data FROM files WHERE app=? AND kind='Defter' ORDER BY id DESC",
        id,
      );
      if (!f) return fail();
      try {
        const buffer = Buffer.from(f.data as Uint8Array);
        const done = action === "summarize" ? knownSummary(buffer) : "";
        if (done) {
          run("INSERT OR REPLACE INTO books VALUES(?,?)", id, done);
          return success;
        }
        const app = one("SELECT start,end FROM apps WHERE id=?", id)!;
        const period = { start: String(app.start), end: String(app.end) };
        const result = await (action === "diary" ? readDiary : summarize)(
          buffer,
          period,
        );
        if (
          f.id !==
          one(
            "SELECT max(id) AS id FROM files WHERE app=? AND kind='Defter'",
            id,
          )?.id
        )
          return fail("Defter değişti.");
        run(
          "INSERT OR REPLACE INTO books VALUES(?,?)",
          id,
          JSON.stringify(result),
        );
        return success;
      } catch {
        return fail(
          "Defter okunamadı. Sayfalar çok silik olabilir, defteri açıp elle inceleyin.",
        );
      }
    }
    // Toplu tarama: fişteki numaraya göre doğru öğrencinin kaydını bulur.
    if (action === "slipAuto" && decides(u)) {
      const doc = await readFile(form, "Sicil");
      const read = await scanSlip(doc.data, doc.ext).catch(() => null);
      const who = read
        ? slipOwner(read.runs)
        : { no: "", dates: [], official: false };
      const fits = all(
        select +
          "WHERE status IN ('active','book','redo','accepted','finalized','done','rejected','objected') AND (? OR no=?)",
        Number(!!id),
        who.no || "-",
      ).filter((r) => !id || r.id === id);
      const exact = fits.filter(
        (r) => r.start === who.dates?.[0] && r.end === who.dates?.[1],
      );
      const r = exact.length === 1 ? exact[0] : fits.length === 1 ? fits[0] : 0;
      if (!r)
        return NextResponse.json({
          ok: true,
          unmatched: !who.no
            ? "Öğrenci numarası okunamadı."
            : fits.length
              ? "Bu öğrencinin birden çok stajı var."
              : who.no + " numarası için uygun bir staj kaydı yok.",
        });
      const app = Number(r.id);
      // Bölümün soru-cevabı: defter teslim edilmeden sicil fişi kabul edilmez.
      if (r.status === "active")
        return NextResponse.json({
          ok: true,
          unmatched:
            r.name + " defterini henüz yüklemedi. Fiş defterden sonra alınır.",
        });
      const result = read
        ? readSlip(
            read.runs,
            { no: String(r.no), start: String(r.start), end: String(r.end) },
            read.signed,
          )
        : {
            grades: [],
            flags: ["Fiş otomatik okunamadı, belgeyi açıp inceleyin."],
            source: "Yerel OCR",
          };
      return atomic(() => {
        if (
          all("SELECT data FROM files WHERE app=? AND kind='Sicil'", app).some(
            (f) => doc.data.equals(Buffer.from(f.data as Uint8Array)),
          )
        )
          return NextResponse.json({
            ok: true,
            name: r.name,
            flags: ["Bu tarama daha önce yüklenmişti, tekrar eklenmedi."],
          });
        if (!r.received) {
          run("UPDATE apps SET received=1 WHERE id=?", app);
          advance(
            app,
            r.status as Stage,
            "Mühürlü sicil zarfı teslim alındı.",
            Number(u.id),
          );
        }
        save(app, doc);
        run(
          "INSERT OR REPLACE INTO slips VALUES(?,?)",
          app,
          JSON.stringify(result),
        );
        return NextResponse.json({
          ok: true,
          name: r.name,
          flags: result.flags,
        });
      });
    }
    let bookId = 0;
    let corrections = "";
    if (action === "return" && decides(u)) {
      const b = one(
        "SELECT id,data FROM files WHERE app=? AND kind='Defter' ORDER BY id DESC LIMIT 1",
        id,
      );
      if (!b || !note) return fail("Defter ve düzeltme gerekçesi gerekli.");
      bookId = Number(b.id);
      const total = (
        await PDFDocument.load(b.data as Uint8Array)
      ).getPageCount();
      const pages = get("pages")
        .split(",")
        .map((x) => x.trim());
      if (
        pages.length > 100 ||
        pages.some(
          (x) =>
            !/^\d+(-\d+)?$/.test(x) ||
            +x.split("-")[0] < 1 ||
            +x.split("-")[0] > +x.split("-").at(-1)! ||
            +x.split("-").at(-1)! > total,
        )
      )
        return fail(
          "Defter " + total + " sayfa. Sayfa numarası veya aralık girin.",
        );
      corrections =
        "Düzeltilecek sayfalar (" + pages.join(", ") + ") · " + note;
    }
    const doc = ["Defter", "Onay", "Sicil"].includes(action)
      ? await readFile(form, action)
      : action === "inspect" &&
          decides(u) &&
          (form.get("Denetim") as File)?.size
        ? await readFile(form, "Denetim")
        : null;
    // Sicil fişi gizlidir. Notlar yalnız komisyonun gördüğü tabloda durur.
    let slipText = "";
    if (doc && action === "Sicil" && decides(u)) {
      const a = one(select + "WHERE apps.id=?", id);
      if (!a) return fail();
      try {
        slipText = JSON.stringify(
          await slip(doc.data, doc.ext, {
            no: String(a.no),
            start: String(a.start),
            end: String(a.end),
          }),
        );
      } catch {
        slipText = JSON.stringify({
          grades: [],
          flags: ["Fiş otomatik okunamadı, belgeyi açıp inceleyin."],
          source: "Yerel OCR",
        });
      }
    }
    return atomic(() => {
      const r = one("SELECT * FROM apps WHERE id=?", id);
      if (!r || (!u.admin && r.owner !== u.id)) return fail();
      if (u.admin && !decides(u)) return fail();
      const move = (s: Stage, n = "") => {
        advance(id, s, n, Number(u.id));
        return success;
      };
      const is = (...s: string[]) => s.includes(String(r.status));
      if (!u.admin) {
        // Başvuru, komisyon belgelerini açana kadar geri çekilebilir.
        if (action === "withdraw" && is("error", "revise", "review")) {
          if (is("review") && one("SELECT app FROM access WHERE app=?", id))
            return fail(
              "Komisyon incelemeye başladı. Vazgeçmek için komisyona yazın.",
            );
          tellOffice("Başvuru geri çekildi · " + u.name);
          privacy.eraseApp(id);
          return success;
        }
        if (action === "appeal" && is("error")) {
          tellOffice("Ön kontrole itiraz · " + u.name);
          return move("appeal", note);
        }
        if (
          action === "Defter" &&
          doc &&
          is("active", "redo") &&
          String(r.end) < today()
        ) {
          save(id, doc);
          run("DELETE FROM books WHERE app=?", id);
          tellOffice("Defter yüklendi · " + u.name);
          return move("book");
        }
        // Öğrenci stajdan önce e-Devlet’teki işe giriş bildirgesine bakar.
        if (
          ["insured", "uninsured"].includes(action) &&
          is("active") &&
          !r.abroad &&
          String(r.end) >= today()
        ) {
          const yes = action === "insured";
          run("UPDATE apps SET insured=? WHERE id=?", yes ? 1 : 2, id);
          run(
            "INSERT INTO events(app,message) VALUES(?,?)",
            id,
            yes
              ? "Öğrenci işe giriş bildirgesini gördü."
              : "Öğrenci işe giriş bildirgesini göremediğini bildirdi.",
          );
          if (!yes && r.insured !== 2)
            tellOffice("İşe giriş bildirgesi görünmüyor · " + u.name);
          return success;
        }
        const o = one("SELECT * FROM outcomes WHERE app=?", id);
        if (action === "object" && note && is("rejected") && o) {
          if (o.objected) return fail("Bu sonuca daha önce itiraz edildi.");
          if (today() > appealDue(String(o.at)))
            return fail("Beş iş günlük itiraz süresi doldu.");
          run(
            "UPDATE outcomes SET objection=?,objected=? WHERE app=?",
            note,
            today(),
            id,
          );
          tellOffice("Staj sonucuna itiraz · " + u.name);
          return move("objected", note);
        }
        return fail();
      }
      if (
        action === "requestOriginal" &&
        note &&
        !is("done", "finalized", "rejected")
      ) {
        if (
          !run(
            "INSERT OR IGNORE INTO originals(app,reason) VALUES(?,?)",
            id,
            note,
          ).changes
        )
          return fail("Önceki talep açık.");
        return move(r.status as Stage, "Belge aslı istendi · " + note);
      }
      if (
        action === "originalReceived" &&
        run("DELETE FROM originals WHERE app=?", id).changes
      )
        return move(r.status as Stage, "Belge aslı komisyona teslim edildi.");
      const pendingOriginal = one("SELECT app FROM originals WHERE app=?", id);
      // Ekranda açık duran eski belgeye bakılarak karar verilmez.
      if (
        ["approve", "reject", "accept", "return"].includes(action) &&
        get("seen") &&
        get("seen") !==
          String(one("SELECT max(id) n FROM files WHERE app=?", id)?.n)
      )
        return fail(
          "Siz bakarken bu kayda yeni belge eklendi. Sayfayı yenileyip yeni belgeyi inceleyin.",
          409,
        );
      if (pendingOriginal && ["approve", "finalize"].includes(action))
        return fail("Önce belge aslının teslimini kaydedin.");
      if (is("review", "appeal")) {
        if (
          action === "approve" &&
          r.report &&
          JSON.parse(String(r.report)).excluded
        )
          return fail("Dönem içi belge yaz stajına alınamaz.");
        if (action === "approve") return move("approved");
        if (action === "reject" && note) return move("revise", note);
      }
      // Yönerge md. 7/f: bölüm başkanı onayıyla başka öğretim elemanının görüşü.
      if (
        action === "opinion" &&
        !is("error", "revise") &&
        note &&
        get("allowed") === "on"
      ) {
        const name = get("name").slice(0, 120);
        if (!name) return fail("Görüş veren öğretim elemanını yazın.");
        run(
          "INSERT INTO opinions(app,who,name,note) VALUES(?,?,?,?)",
          id,
          u.id,
          name,
          note,
        );
        return success;
      }
      // Yönerge md. 7/h: tahrifat ve usulsüzlük. Öğrenci bu kaydı görmez.
      if (action === "incident" && note && !is("error", "revise")) {
        if (one("SELECT id FROM incidents WHERE app=? AND result IS NULL", id))
          return fail("Bu kayıt için açık bir usulsüzlük incelemesi var.");
        run(
          "INSERT INTO incidents(app,who,reason) VALUES(?,?,?)",
          id,
          u.id,
          note,
        );
        return success;
      }
      if (action === "incidentClose" && note) {
        if (
          !run(
            "UPDATE incidents SET result=? WHERE app=? AND result IS NULL",
            note,
            id,
          ).changes
        )
          return fail();
        return success;
      }
      if (
        ["finalize", "transfer"].includes(action) &&
        one("SELECT id FROM incidents WHERE app=? AND result IS NULL", id)
      )
        return fail("Açık usulsüzlük incelemesi var. Önce sonucunu yazın.");
      // Yönerge md. 7/ç: denetim raporu yalnız komisyonda görünür.
      if (
        action === "inspect" &&
        is("active", "book", "redo", "accepted", "objected")
      ) {
        const day = get("day"),
          inspector = get("inspector").slice(0, 120),
          result = get("result");
        if (
          !z.iso.date().safeParse(day).success ||
          day < String(r.start) ||
          day > String(r.end) ||
          day > today()
        )
          return fail("Denetim günü staj tarihleri içinde ve geçmişte olmalı.");
        if (!inspector || !note || !["yes", "no"].includes(result))
          return fail("Denetleyen kişiyi, sonucu ve açıklamayı girin.");
        run(
          "INSERT INTO inspections(app,day,inspector,positive,note,who) VALUES(?,?,?,?,?,?)",
          id,
          day,
          inspector,
          Number(result === "yes"),
          note,
          u.id,
        );
        if (doc) save(id, doc);
        return success;
      }
      if (
        action === "finalize" &&
        one(
          "SELECT positive FROM inspections WHERE app=? ORDER BY id DESC LIMIT 1",
          id,
        )?.positive === 0
      )
        return fail(
          "Son denetleme raporu olumsuz. Stajı reddedin veya yeni bir rapor ekleyin.",
        );
      if (action === "refuse" && is("book", "accepted")) {
        const days = Number(get("days") || "x");
        if (!note || !Number.isInteger(days) || days < 0 || days > 19)
          return fail("Kabul edilen gün sayısını (0–19) ve gerekçeyi girin.");
        run(
          "INSERT OR REPLACE INTO outcomes(app,days,reason,at) VALUES(?,?,?,?)",
          id,
          days,
          note,
          today(),
        );
        return move(
          "rejected",
          (days
            ? days + " iş günü kabul, " + (20 - days) + " iş günü ret"
            : "Tamamı ret") +
            " · " +
            note,
        );
      }
      if (["objectionYes", "objectionNo"].includes(action) && is("objected")) {
        if (!note) return fail("İtiraz kararının gerekçesini yazın.");
        run("UPDATE outcomes SET answer=? WHERE app=?", note, id);
        return action === "objectionYes"
          ? move("accepted", "İtiraz kabul edildi · " + note)
          : move("rejected", "İtiraz kabul edilmedi · " + note);
      }
      // Yurt dışı stajda büro ve SGK adımı yoktur, bölüm onayı yeterlidir.
      if (
        action === "Onay" &&
        doc &&
        (is("sent") || (is("approved") && r.abroad))
      ) {
        save(id, doc);
        return move("active");
      }
      if (is("book", "accepted", "redo", "active")) {
        if (action === "receive" && is("active"))
          return fail("Öğrenci defterini yüklemeden sicil fişi kabul edilmez.");
        if (action === "receive" && !r.received) {
          run("UPDATE apps SET received=1 WHERE id=?", id);
          return move(r.status as Stage, "Mühürlü sicil zarfı teslim alındı.");
        }
      }
      if (
        action === "Sicil" &&
        doc &&
        r.received &&
        is(
          "book",
          "accepted",
          "redo",
          "active",
          "finalized",
          "done",
          "rejected",
          "objected",
        )
      ) {
        save(id, doc);
        run("INSERT OR REPLACE INTO slips VALUES(?,?)", id, slipText);
        return success;
      }
      if (is("book") && action === "accept") return move("accepted");
      if (
        is("book") &&
        action === "return" &&
        corrections &&
        one(
          "SELECT MAX(id) AS latest FROM files WHERE app=? AND kind='Defter'",
          id,
        )?.latest === bookId
      )
        return move("redo", corrections);
      if (is("accepted") && action === "finalize" && r.received)
        return move("finalized");
      if (is("finalized") && action === "transfer" && r.received) {
        if (!syncAdvisor(id))
          return fail(
            "Danışman Excel dosyası güncellenemedi. Klasörü ve dosya izinlerini kontrol edip tekrar aktarın.",
          );
        return move("done");
      }
      return fail();
    });
  } catch (e) {
    // Yalnız hata türü yazılır, form içeriği günlüğe düşmez.
    console.error("İstek işlenemedi:", e instanceof Error ? e.name : "Hata");
    return fail(
      "Alanları ve dosya biçimini kontrol edin. Dosya başına sınır 5 MB.",
    );
  }
}
