import { createTransport } from "nodemailer";
import { one, all, run } from "./db";
import knowledge from "./knowledge.json" with { type: "json" };
import { faq } from "./shared";
import { calendar, windows, work, nextDay } from "./rules";
export function smtp() {
  if (!process.env.SMTP_URL || !process.env.MAIL_FROM) throw Error("SMTP");
  return createTransport(process.env.SMTP_URL);
}
export async function telegram(method: string, payload: object) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) throw Error("Token");
  const r = await fetch("https://api.telegram.org/bot" + token + "/" + method, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(8000),
  });
  const json = await r.json();
  if (!json.ok) throw Error("Telegram");
  return json.result;
}
export async function flush() {
  for (const row of all(
    "SELECT o.note,o.channel,p.email,p.chat FROM outbox o JOIN notes n ON o.note=n.id JOIN preferences p ON n.owner=p.owner AND o.channel=p.channel WHERE o.state='pending' LIMIT 20",
  )) {
    if (
      !run(
        "UPDATE outbox SET state='sending' WHERE note=? AND state='pending'",
        row.note,
      ).changes
    )
      continue;
    const text =
      "Staj Merkezi’nde yeni bir bildiriminiz var. Ayrıntılar için panelinize giriş yapın.";
    try {
      if (row.channel === "EMAIL")
        await smtp().sendMail({
          from: process.env.MAIL_FROM,
          to: String(row.email),
          subject: "Staj Merkezi",
          text,
        });
      else await telegram("sendMessage", { chat_id: row.chat, text });
      run("UPDATE outbox SET state='sent' WHERE note=?", row.note);
    } catch {
      run("UPDATE outbox SET state='failed' WHERE note=?", row.note);
    }
  }
}
const normalize = (s: string) =>
  s
    .toLocaleLowerCase("tr")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replaceAll("ı", "i")
    .replace(/[^a-z0-9 ]/g, " ")
    .trim();
const words = (s: string) => [
  ...new Set(
    normalize(s)
      .split(/\s+/)
      .filter(
        (w) =>
          w.length > 2 &&
          !["icin", "staj", "bir", "nasil", "ben", "benim", "hangi"].includes(
            w,
          ),
      )
      .map((w) => w.slice(0, 5)),
  ),
];
export function retrieve(q: string, prior: string[][] = []) {
  const key = normalize(q),
    tokens = words(q);
  const exact = prior.find(([a]) => normalize(a) === key);
  if (exact) return exact[1] + " · Komisyon";
  const rule = key.match(/(?:madde|kural|md)\s*(\d+)/);
  if (rule) {
    const item = knowledge.find((x) => x[2] === "EK-1 md. " + rule[1]);
    if (item) return item[1] + " · " + item[2];
    if (rule[1] === "23" || rule[1] === "24")
      return "23 iptal edildi, 24 belge türü denetimiyle birleştirildi. · EK-1 md. 0";
  }
  if (/imei|yemek tarifi|futbol|hava durumu/.test(key))
    return "Bu konu staj kapsamı dışındadır.";
  const date = key.match(/\b(202\d)\b/);
  if (
    /staj|basla|bitis/.test(key) &&
    /erken|zaman basla|tarih|baslayabil/.test(key)
  ) {
    if (!date)
      return "Hangi yaz dönemi için soruyorsunuz? Örneğin “2026 stajına en erken ne zaman başlayabilirim?”";
    const year = +date[1],
      range = windows[year];
    if (!range) return "";
    const sat = /cumartesi (evet|dahil|calisiyorum)/.test(key);
    let first = range[0];
    while (!work(first, sat)) first = nextDay(first);
    return (
      "Takvime göre ilk iş günü " +
      first +
      ", 20. iş günü " +
      calendar(first, sat) +
      ". Cumartesi " +
      (sat ? "dahil." : "hariç.") +
      " Teslimi en az 20 gün önce yapın. " +
      (!range[1] ? "Güz başlangıcı henüz bilinmiyor. " : "") +
      "· EK-1 md. 21, 26"
    );
  }
  const sources = [
    ...prior.map(([a, b]) => [a, b, "Komisyon"]),
    [
      "Yurt içi toplam staj süresi kaç gün",
      "Fakülte genelinde yurt içi toplamı 40–60 iş günüdür. Bu EK-1 denetimi tek bir 20 günlük yaz stajını kapsar.",
      "Fakülte yönergesi md. 5, EK-1 md. 26",
    ],
    ["Staj kaç iş günü sürer", "Yaz stajı 20 iş günüdür.", "EK-1 md. 26"],
    [
      "Başvuruyu kaç gün önce teslim etmeliyim",
      "Başlangıçtan en az 20 takvim günü önce yükleyin.",
      "EK-1 md. 21",
    ],
    [
      "Cumartesi sayılır mı",
      "Formda E veya Evet ise tatil olmayan cumartesiler sayılır.",
      "EK-1 md. 13, 26",
    ],
    [
      "Hangi form sürümü geçerli",
      "KDYS.FR.0296 için 00 ve boş revizyon tarihi veya 01 ve 08.07.2026 birlikte geçerlidir.",
      "EK-1 md. 25",
    ],
    ...knowledge,
    ...faq.map(([a, b], i) => [a, b, "Süreç rehberi " + (i + 1)]),
  ];
  const docs = sources.map(([a]) => words(a));
  const avg = docs.reduce((v, d) => v + d.length, 0) / docs.length;
  let best = 0,
    answer = "";
  for (const [i, [question, a, src]] of sources.entries()) {
    const d = docs[i];
    if (normalize(question) === key) return a + " · " + src;
    const matches = tokens.filter((t) => d.includes(t));
    if (
      matches.length < 2 ||
      matches.length / tokens.length < 0.66 ||
      matches.length / d.length < 0.45
    )
      continue;
    const score = matches.reduce(
      (v, t) =>
        v +
        (Math.log(
          (docs.length + 1) /
            (docs.filter((doc) => doc.includes(t)).length + 0.5),
        ) *
          2.2) /
          (1 + 1.2 * (0.25 + (0.75 * d.length) / avg)),
      0,
    );
    if (score > best) {
      best = score;
      answer = a + " · " + src;
    }
  }
  return (
    answer ||
    (/staj|defter|sicil|ek ?[12]|sigorta|basvuru|komisyon|excel|imza|cumartesi|firma|kase|evrak|belge|danisman/.test(
      key,
    )
      ? ""
      : "Bu konu staj kapsamı dışındadır.")
  );
}
export function ask(q: string, owner: number) {
  const answer = retrieve(
    q,
    all(
      "SELECT question,answer FROM questions WHERE verified=1 ORDER BY id DESC LIMIT 500",
    ).map((r) => [String(r.question), String(r.answer)]),
  );
  if (answer.includes("kapsamı dışındadır")) return answer;
  if (owner) {
    run(
      "INSERT INTO questions(owner,question,answer) VALUES(?,?,?)",
      owner,
      q,
      answer,
    );
    if (!answer)
      run("INSERT INTO notes(owner,message) VALUES(1,?)", "Yeni soru · " + q);
  }
  return (
    answer ||
    (owner
      ? "Yanıt bulunamadı. Komisyona iletildi."
      : "Yanıt bulunamadı. Komisyona iletmek için öğrenci girişi yapın.")
  );
}
