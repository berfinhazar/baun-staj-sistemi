import { writeFileSync, renameSync, unlinkSync } from "node:fs";
import { readFile as readDocument } from "node:fs/promises";
import path from "node:path";
import { catalog } from "../../lib/catalog";
import { NextRequest, NextResponse } from "next/server";
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { all, one, run, atomic, advance, ready } from "../../lib/db";
import { samples, spreadsheet } from "../../lib/documents";
import { type RecordRow, type Stage } from "../../lib/shared";

import { inspect, notebook, readDiary } from "../../lib/vision";
import { concerns, ids, compare, parseDate } from "../../lib/rules";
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
import { flush, smtp, telegram } from "../../lib/services";
import { PDFDocument } from "pdf-lib";
import { after } from "next/server";
export const runtime = "nodejs";
const fail = (message = "İşlem bu aşamada yapılamaz.", status = 400) =>
  NextResponse.json({ error: message }, { status });
const select = "SELECT apps.*,name,no FROM apps JOIN users ON users.id=owner ";
function user(req: NextRequest) {
  return one(
    "SELECT users.id,name,admin FROM sessions JOIN users ON uid=users.id WHERE token=? AND expires>?",
    req.cookies.get("staj")?.value || "",
    Date.now(),
  );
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
        key,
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
          today: today(),
          rows: [],
          notes: [],
          questions: [],
        });
  if (q.has("file")) {
    const f = one(
      "SELECT data,ext,kind,app FROM files JOIN apps ON app=apps.id WHERE files.id=? AND (?=1 OR (?=2 AND kind='Form') OR (owner=? AND kind!='Sicil'))",
      Number(q.get("file")),
      u.admin,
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
        select + "WHERE status=?",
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
  const research = !!one("SELECT research FROM settings")?.research;
  const rows = all(
    select + "WHERE ? OR owner=? ORDER BY apps.id DESC",
    u.admin,
    u.id,
  ).map((r) => {
    const files = all(
      "SELECT id,kind,ext,created FROM files WHERE app=? AND (?=1 OR (?=2 AND kind='Form') OR (kind!='Sicil' AND ?=0)) ORDER BY id DESC",
      r.id,
      u.admin,
      u.admin,
      u.admin,
    );
    const file = files.find((f) => f.kind === "Form")?.id || 0;
    const report = r.report ? JSON.parse(String(r.report)) : null;
    const votes = u.admin ? all("SELECT * FROM votes WHERE file=?", file) : [];
    const voted = votes.some((v) => v.judge === u.id);
    // Kör değerlendirme yalnız araştırma modunda başkana da uygulanır.
    const blind = u.admin && !voted && (u.admin === 2 || research);
    const comparison =
      votes.length === 2 && report && !report.excluded
        ? compare(
            report.checks,
            JSON.parse(String(votes[0].answers)),
            JSON.parse(String(votes[1].answers)),
          )
        : [];
    const history =
      blind || u.admin === 2
        ? []
        : all(
            "SELECT at,message FROM events WHERE app=? ORDER BY id DESC",
            r.id,
          );
    return {
      ...r,
      originalRequest:
        u.admin === 2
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
        u.admin === 1 &&
        ["review", "appeal", "approved", "sent"].includes(String(r.status))
          ? concerns(
              r as unknown as RecordRow,
              all(
                "SELECT start,end FROM apps WHERE owner=? AND id!=? AND status NOT IN ('error','revise')",
                r.owner,
                r.id,
              ) as { start: string; end: string }[],
              today(),
            )
          : undefined,
      history: JSON.stringify(history),
      summary:
        u.admin === 1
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
      research,
      pushKey: u.admin === 2 ? undefined : pushKey(),
      mail: !!(process.env.SMTP_URL && process.env.MAIL_FROM),
      bot: !!process.env.TELEGRAM_BOT_TOKEN,
      today: today(),
      user: u,
      rows,
      access: office
        ? all(
            "SELECT at,who.name AS who,what,(SELECT s.name FROM apps JOIN users s ON s.id=owner WHERE apps.id=access.app) AS student FROM access JOIN users who ON who.id=access.who ORDER BY access.id DESC LIMIT 50",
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
  try {
    after(async () => {
      await flush();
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
    if (action === "login") {
      const email = get("email").slice(0, 200);
      run("DELETE FROM attempts WHERE until<?", Date.now());
      run("DELETE FROM sessions WHERE expires<?", Date.now());
      if (Number(one("SELECT n FROM attempts WHERE email=?", email)?.n) >= 8)
        return fail("Çok fazla deneme yapıldı. 15 dakika sonra deneyin.", 429);
      const u = one("SELECT * FROM users WHERE email=?", email);
      // Kayıtsız adreste de aynı süre harcanır, hesabın varlığı anlaşılmaz.
      const hash = scryptSync(
        get("password").slice(0, 200),
        String(u?.salt || "-"),
        32,
      );
      if (!u || !timingSafeEqual(hash, u.hash as Uint8Array)) {
        run(
          "INSERT INTO attempts VALUES(?,1,?) ON CONFLICT(email) DO UPDATE SET n=n+1,until=excluded.until",
          email,
          Date.now() + 900000,
        );
        return fail("E-posta veya parola hatalı.");
      }
      run("DELETE FROM attempts WHERE email=?", email);
      const token = randomBytes(32).toString("hex");
      run(
        "INSERT INTO sessions VALUES(?,?,?)",
        token,
        u.id,
        Date.now() + 28800000,
      );
      success.cookies.set("staj", token, {
        httpOnly: true,
        sameSite: "strict",
        secure:
          req.nextUrl.protocol === "https:" ||
          req.headers.get("x-forwarded-proto") === "https",
        path: "/",
        maxAge: 28800,
      });
      return success;
    }
    const u = user(req);
    if (action === "ask") {
      if (!note) return fail("Bir soru yazın.");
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
      run("INSERT INTO advisor VALUES(?,?)", token, Date.now() + 86400000);
      return NextResponse.json({ token });
    }
    if (action === "revoke" && u.admin === 1) {
      run("DELETE FROM advisor");
      return success;
    }
    if (action === "logout") {
      run("DELETE FROM sessions WHERE token=?", req.cookies.get("staj")!.value);
      success.cookies.delete("staj");
      return success;
    }
    if (
      action === "vote" &&
      u.admin === 1 &&
      !one("SELECT research FROM settings")?.research
    )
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
    if (u.admin === 2) return fail();
    if (
      action === "version" &&
      u.admin &&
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
        (channel === "EMAIL" && !process.env.SMTP_URL) ||
        (channel === "TELEGRAM" && !process.env.TELEGRAM_BOT_TOKEN)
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
    if (action === "deleteRequest") {
      run(
        "INSERT INTO notes(owner,message) VALUES(1,?)",
        "Veri silme talebi · " + u.name,
      );
      run(
        "INSERT INTO notes(owner,message) VALUES(?,?)",
        u.id,
        "Silme talebiniz iletildi.",
      );
      return success;
    }
    if (!u.admin && action === "apply") {
      const company = get("company"),
        start = get("start"),
        end = get("end"),
        paid = Number(!!get("paid"));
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
      const docs = await Promise.all(
        (paid ? ["Form", "Excel", "Ek-2"] : ["Form", "Excel"]).map((k) =>
          readFile(form, k),
        ),
      );
      const { hashes, ...result } = await inspect(
        docs[0].data,
        docs[0].ext,
        today(),
        (h) => !!one("SELECT app FROM images WHERE hash=? AND app!=?", h, id),
        !!get("demo"),
      );
      const mismatch =
        "readStart" in result &&
        ((parseDate(result.readStart || "") &&
          parseDate(result.readStart || "") !== start) ||
          (parseDate(result.readEnd || "") &&
            parseDate(result.readEnd || "") !== end) ||
          (/^(e|evet|h|hayır)$/i.test(result.readPaid || "") &&
            Number(/^e/i.test(result.readPaid || "")) !== paid));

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
          "UPDATE apps SET company=?,start=?,end=?,paid=?,consent=CURRENT_TIMESTAMP,report=? WHERE id=?",
          company,
          start,
          end,
          paid,
          JSON.stringify(result),
          app,
        );
        docs.forEach((d) => save(app, d));
        hashes.forEach((h) => run("INSERT INTO images VALUES(?,?)", app, h));
        advance(
          app,
          result.overall === "FAIL" ||
            result.excluded ||
            mismatch ||
            otherStudent ||
            table.length
            ? "error"
            : "review",
          (mismatch
            ? "Başvuruda girdiğin tarih veya ücret bilgisi formdakinden farklı. "
            : "") +
            (otherStudent
              ? "Formdaki öğrenci numarası hesabındaki numarayla aynı değil. "
              : "") +
            table.map((t) => t + " ").join("") +
            result.checks
              .map((c) => c.message_to_student)
              .filter(Boolean)
              .join(" "),
        );
        return success;
      });
    }
    if (u.admin && action === "address") {
      run("UPDATE settings SET address=?", z.email().parse(get("address")));
      return success;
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
    if (u.admin && action === "sendOffice") {
      const selected = [...new Set(form.getAll("selected").map(Number))];
      const rows = (
        all(select + "WHERE status='approved'") as unknown as RecordRow[]
      ).filter((r) => selected.includes(r.id));
      const address = z
        .email()
        .parse(one("SELECT address FROM settings")?.address);
      if (
        !selected.length ||
        selected.length !== rows.length ||
        address.endsWith(".test")
      )
        return fail("Adres ve seçimleri kontrol edin.");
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
          from: process.env.MAIL_FROM,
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
      } catch {
        selected.forEach((i) => run("DELETE FROM delivery WHERE app=?", i));
        return fail("SMTP teslimi doğrulanamadı. Durumlar korunuyor.");
      }
      atomic(() => selected.forEach((i) => advance(i, "sent")));
      return success;
    }
    if (u.admin && action === "simulate") {
      const ids = [...new Set(form.getAll("selected").map(Number))];
      return atomic(() => {
        if (
          !ids.length ||
          !ids.every((i) =>
            one(
              "SELECT id FROM apps WHERE id=? AND status='approved' AND id NOT IN (SELECT app FROM delivery)",
              i,
            ),
          )
        )
          return fail();
        ids.forEach((i) =>
          advance(i, "sent", "Demo gönderimi · e-posta çıkmadı"),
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
    if (["summarize", "diary"].includes(action) && u.admin === 1) {
      const f = one(
        "SELECT id,data FROM files WHERE app=? AND kind='Defter' ORDER BY id DESC",
        id,
      );
      if (!f) return fail();
      try {
        const buffer = Buffer.from(f.data as Uint8Array);
        const summary =
          action === "diary" ? readDiary(buffer) : notebook(buffer);
        const result = await summary;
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
          action === "diary"
            ? "Metin katmanında numaralı gün kayıtları bulunamadı. Taranmış PDF için yerel modeli kullanın."
            : "Özet üretilemedi. Ollama bağlantısını kontrol edin veya günlük kayıtlarını açın.",
        );
      }
    }
    let bookId = 0;
    let corrections = "";
    if (action === "return" && u.admin === 1) {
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
      : null;
    return atomic(() => {
      const r = one("SELECT * FROM apps WHERE id=?", id);
      if (!r || (!u.admin && r.owner !== u.id)) return fail();
      const move = (s: Stage, n = "") => {
        advance(id, s, n);
        return success;
      };
      const is = (...s: string[]) => s.includes(String(r.status));
      if (!u.admin) {
        if (action === "appeal" && is("error")) return move("appeal", note);
        if (
          action === "Defter" &&
          doc &&
          is("active", "redo") &&
          String(r.end) < today()
        ) {
          save(id, doc);
          run("DELETE FROM books WHERE app=?", id);
          return move("book");
        }
        return fail();
      }
      if (action === "requestOriginal" && note && !is("done", "finalized")) {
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
      if (action === "Onay" && doc && is("sent")) {
        save(id, doc);
        return move("active");
      }
      if (is("book", "accepted", "redo", "active")) {
        if (action === "receive" && !r.received) {
          run("UPDATE apps SET received=1 WHERE id=?", id);
          return move(r.status as Stage, "Mühürlü sicil zarfı teslim alındı.");
        }
      }
      if (
        action === "Sicil" &&
        doc &&
        r.received &&
        is("book", "accepted", "redo", "active", "finalized", "done")
      ) {
        save(id, doc);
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
        const folder = process.env.ADVISOR_SYNC_DIR?.trim();
        if (folder) {
          const tmp = path.join(
            folder,
            ".staj-" + randomBytes(10).toString("hex") + ".tmp",
          );
          try {
            const finished = all(
              select + "WHERE status='done' OR apps.id=? ORDER BY apps.id",
              id,
            ) as unknown as RecordRow[];
            writeFileSync(tmp, spreadsheet(finished), {
              flag: "wx",
              mode: 0o600,
            });
            renameSync(tmp, path.join(folder, "BAUN-Staj-Danisman.xlsx"));
          } catch {
            try {
              unlinkSync(tmp);
            } catch {}
            return fail(
              "Danışman Excel dosyası güncellenemedi. Klasörü ve dosya izinlerini kontrol edip tekrar aktarın.",
            );
          }
        }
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
