import { createTransport } from "nodemailer";
import { one, all, run, guest } from "./db";
import { named, personal } from "./chat";
import { push } from "./push";
import knowledge from "./knowledge.json" with { type: "json" };
import { faq, stages, type Stage } from "./shared";
import { calendar, windows, work, nextDay } from "./rules";
export type Box = { host: string; port: number; user: string; pass: string };
// Ayarlar’dan girilen hesap, sunucu dosyasındakinin yerine geçer.
export function mailbox() {
  if (guest) return null;
  const box = one("SELECT host,port,user,pass FROM mailbox");
  if (box) return { ...(box as unknown as Box), fixed: false };
  const from = process.env.MAIL_FROM?.trim();
  return (process.env.SMTP_URL?.trim() || brevo()) && from
    ? { user: from, host: "", port: 0, pass: "", fixed: true }
    : null;
}
// SMTP kapıları kapalı sunucularda ileti Brevo'nun HTTPS arayüzünden gider.
const brevo = () => process.env.BREVO_API_KEY?.trim();
const askBrevo = (path: string, init: RequestInit = {}) =>
  fetch("https://api.brevo.com/v3/" + path, {
    ...init,
    headers: { "api-key": brevo()!, "Content-Type": "application/json" },
    signal: AbortSignal.timeout(20000),
  });
async function refused(res: Response) {
  const why = (await res.json().catch(() => ({}))) as {
    code?: string;
    message?: string;
  };
  const code =
    res.status !== 401
      ? "BREVO"
      : /\bIP\b/.test(why.message || "")
        ? "BREVO_IP"
        : "BREVO_KEY";
  return Object.assign(Error("Brevo"), { code });
}
// Brevo, doğrulanmamış gönderenin iletisini kabul edip sonra düşürebilir.
// Bu yüzden gönderen, ilk iletiden önce sorulur.
const confirmed = new Set<string>();
export async function senderReady(from = mailbox()?.user || "") {
  const own = from.toLowerCase();
  if (!brevo() || confirmed.has(own)) return;
  const res = await askBrevo("senders");
  if (res.status === 401) throw await refused(res);
  if (!res.ok) return;
  const { senders = [] } = (await res.json()) as {
    senders?: { email: string; active: boolean }[];
  };
  const found = senders.find((s) => s.email.toLowerCase() === own);
  // Alan adı doğrulanmışsa adres listede olmayabilir, ücretsiz postada bu olmaz.
  const free = /@(gmail|googlemail|outlook|hotmail|yahoo|icloud)\./.test(own);
  if (found ? !found.active : free)
    throw Object.assign(Error("Gönderen"), { code: "BREVO_SENDER" });
  confirmed.add(own);
}
const receipts = new Map<string, string>();
// Son iletinin Brevo'daki sonucu. Bilinmiyorsa boş döner.
export async function mailFate(to: string) {
  const id = receipts.get(to.toLowerCase());
  if (!id || !brevo()) return "";
  const res = await askBrevo(
    "smtp/statistics/events?limit=20&messageId=" + encodeURIComponent(id),
  ).catch(() => null);
  if (!res?.ok) return "";
  const { events = [] } = (await res.json().catch(() => ({}))) as {
    events?: { event: string }[];
  };
  const seen = events.map((e) => e.event);
  if (seen.includes("delivered")) return "delivered";
  return (
    seen.find((e) =>
      /^(error|blocked|invalid|spam|unsubscribed|bounces|hardBounces|softBounces|deferred)$/.test(
        e,
      ),
    ) || ""
  );
}
export const fateText = (fate: string) =>
  fate === "deferred" || fate === "softBounces"
    ? "Alıcının posta sunucusu iletiyi şimdilik bekletiyor. Biraz sonra yeniden deneyin."
    : fate === "error"
      ? "Brevo iletiyi göndermedi. Gönderen adresi ve hesabın gönderim iznini Brevo’dan kontrol edin."
      : "İleti bu adrese teslim edilemedi. Adresi kontrol edin veya başka bir adres kullanın.";
async function viaBrevo(from: string, mail: Mail) {
  await senderReady(from);
  const res = await askBrevo("smtp/email", {
    method: "POST",
    body: JSON.stringify({
      sender: { email: from, name: "Staj Merkezi" },
      to: [{ email: mail.to }],
      subject: mail.subject,
      textContent: mail.text,
      ...(mail.attachments && {
        attachment: mail.attachments.map((a) => ({
          name: a.filename,
          content: a.content.toString("base64"),
        })),
      }),
    }),
  });
  if (!res.ok) throw await refused(res);
  const { messageId } = (await res.json().catch(() => ({}))) as {
    messageId?: string;
  };
  if (receipts.size > 500) receipts.clear();
  if (messageId) receipts.set(mail.to.toLowerCase(), messageId);
  return { accepted: [mail.to] };
}
type Mail = {
  to: string;
  subject: string;
  text: string;
  attachments?: { filename: string; content: Buffer }[];
};
export function smtp(box: Box | null = mailbox()) {
  if (!box) throw Error("SMTP");
  const near = /^(127\.0\.0\.1|localhost)$/.test(box.host);
  const wait = { connectionTimeout: 10000, greetingTimeout: 10000 };
  const post = box.host
    ? createTransport({
        host: box.host,
        port: box.port,
        secure: box.port === 465,
        // Şifre, şifrelenmemiş bağlantıdan gönderilmez.
        requireTLS: !near,
        auth: { user: box.user, pass: box.pass },
        socketTimeout: 20000,
        ...wait,
      })
    : process.env.SMTP_URL?.trim()
      ? createTransport(process.env.SMTP_URL)
      : null;
  return {
    async sendMail(mail: Mail): Promise<{ accepted: unknown[] }> {
      // Örnek kayıtların adreslerine gerçek ileti çıkmaz.
      if (/\.test$/i.test(mail.to.trim())) throw Error("Örnek adres");
      if (!post) return viaBrevo(box.user, mail);
      return post.sendMail({ from: box.user, ...mail });
    },
  };
}
export function mailProblem(e: unknown) {
  const code = (e as { code?: string }).code || "";
  if (code === "BREVO_KEY") return "Brevo anahtarı geçersiz.";
  if (code === "BREVO_IP")
    return "Brevo bu sunucunun IP adresini engelliyor. Brevo’da Security bölümünden IP engelini kapatın.";
  if (code === "BREVO_SENDER")
    return "Gönderen adres Brevo’da doğrulanmamış. Brevo’da Senders bölümünden doğrulayın, sonra yeniden deneyin.";
  if (code === "BREVO")
    return "Brevo iletiyi kabul etmedi. Gönderen adres Brevo’da doğrulanmış olmalı.";
  if (code === "EAUTH")
    return "Posta sunucusu şifreyi kabul etmedi. Gmail’de normal hesap şifresi değil, 16 haneli uygulama şifresi gerekir.";
  if (["ECONNECTION", "ETIMEDOUT", "EDNS", "ESOCKET", "ETLS"].includes(code))
    return "Posta sunucusuna güvenli bağlantı kurulamadı. Sunucu adını ve internet bağlantısını kontrol edin.";
  return "E-posta gönderilemedi. Adresi ve gönderim ayarlarını kontrol edin.";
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
// Dış kanala yalnız sonuç cümlesi gider. Ad, firma, gerekçe ve soru metni gitmez.
const outside: Partial<Record<Stage, string>> = {
  error:
    "Staj evraklarınızda eksiklikler tespit edilmiştir. Evrakları düzeltip tekrar yükleyiniz.",
  revise:
    "Staj evraklarınızda eksiklikler tespit edilmiştir. Evrakları düzeltip tekrar yükleyiniz.",
  review: "Staj başvurunuz komisyona ulaşmıştır.",
  appeal: "İtirazınız komisyona ulaşmıştır.",
  approved: "Staj evraklarınız doğru olarak onaylanmıştır.",
  sent: "Bilgileriniz sigorta işlemleri için staj bürosuna gönderilmiştir.",
  active: "Komisyonun imzaladığı staj onay belgeniz hazırdır.",
  book: "Staj defteriniz komisyona ulaşmıştır.",
  redo: "Staj defterinizde düzeltme istenmiştir. Defteri yeniden yükleyiniz.",
  accepted: "Staj defteriniz kabul edilmiştir.",
  finalized: "Stajınız onaylanmıştır.",
  rejected: "Staj değerlendirme sonucunuz açıklanmıştır.",
};
export function outsideText(message: string) {
  const end = " Ayrıntılar için panelinize giriş yapın.";
  const own: [RegExp, string][] = [
    [/^Komisyon sorunuzu yanıtladı\./, "Sorunuz cevaplanmıştır."],
    [/^Komisyon verilen yanıtı doğruladı\./, "Size verilen yanıt doğrudur."],
    [
      /^Önceki yanıt (?:eksikti|yanlış)/,
      "Size verilen yanıt komisyonca düzeltilmiştir.",
    ],
    [/^Yanıt bekleyen soru · /, "Yanıt bekleyen yeni bir soru var."],
    [/^Yeni soru · /, "Yeni bir soru soruldu. Asistan yanıtladı."],
    [/^Asistan sorunuzu yanıtladı\./, "Sorunuz cevaplanmıştır."],
    [
      /^Asistan en yakın bilgiyi buldu\./,
      "Sorunuz komisyona iletildi. Asistanın bulduğu en yakın bilgi aşağıdadır.",
    ],
    [
      / · Staj süreciniz staj komisyonu tarafından tamamlanmıştır\./,
      "Staj süreciniz staj komisyonu tarafından tamamlanmıştır. Danışmanınızın not girişi beklenmektedir.",
    ],
    [/ · Belge aslı istendi · /, "Komisyon bir belgenizin aslını istemiştir."],
    [
      / · Belge aslı komisyona teslim edildi\.$/,
      "Belgenizin aslı komisyona ulaşmıştır.",
    ],
    [
      / · Mühürlü sicil zarfı teslim alındı\.$/,
      "Sicil zarfınız komisyona ulaşmıştır.",
    ],
  ];
  const found = own.find(([re]) => re.test(message))?.[1];
  if (found) return found + end;
  const stage = (Object.keys(outside) as Stage[]).find((s) =>
    (message + " · ").includes(" · " + stages[s] + " · "),
  );
  return (
    (stage && outside[stage]
      ? outside[stage]
      : "Staj Merkezi’nde yeni bir bildiriminiz var.") + end
  );
}
// E-postaya yanıt metni de girer. Soru metni girmez. Kişisel bilgi sezilen yanıt yalnız panelde kalır.
export function letter(owner: number, message: string) {
  const text = outsideText(message);
  const answer = /^(?:Asistan |Komisyon |Önceki yanıt )/.test(message)
    ? message.split("” · ").slice(1).join("” · ")
    : "";
  const home = process.env.STAJ_HOME_URL?.trim();
  return {
    subject: /soru/i.test(text)
      ? /^Yeni soru|^Yanıt bekleyen/.test(message)
        ? "Staj Merkezi · Yeni soru"
        : /iletildi/.test(text)
          ? "Staj Merkezi · Sorunuz iletildi"
          : "Staj Merkezi · Sorunuz yanıtlandı"
      : "Staj Merkezi",
    text:
      text +
      (answer && !personal(answer) && !named(owner, answer)
        ? "\n\nYanıt\n" +
          answer +
          (message.startsWith("Asistan")
            ? "\n\nBu yanıtı yapay zekâ destekli asistan verdi, komisyon henüz doğrulamadı."
            : "")
        : "") +
      (home ? "\n\n" + home : ""),
  };
}
export async function flush() {
  // Hesap bağlı değilken biriken iletiler sonradan topluca gitmez.
  if (!mailbox())
    run(
      "DELETE FROM outbox WHERE state='pending' AND channel='EMAIL' AND note IN (SELECT id FROM notes WHERE owner NOT IN (SELECT owner FROM preferences))",
    );
  for (const row of all(
    "SELECT o.note,o.channel,n.owner,n.message,COALESCE(NULLIF(p.email,''),u.email) AS email,p.chat FROM outbox o JOIN notes n ON o.note=n.id JOIN users u ON u.id=n.owner LEFT JOIN preferences p ON n.owner=p.owner WHERE COALESCE(p.channel,'EMAIL')=o.channel AND o.state='pending' LIMIT 20",
  )) {
    if (
      !run(
        "UPDATE outbox SET state='sending' WHERE note=? AND state='pending'",
        row.note,
      ).changes
    )
      continue;
    const text = outsideText(String(row.message));
    try {
      if (row.channel === "EMAIL")
        await smtp().sendMail({
          to: String(row.email),
          ...letter(Number(row.owner), String(row.message)),
        });
      else if (row.channel === "PUSH") await push(Number(row.owner), text);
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
export const outsideReply = "Lütfen stajla ilgili bir soru sorun.";
export function internshipTopic(text: string) {
  return /staj|defter|sicil|ek ?[123]|sigorta|sgk|basvuru|komisyon|excel|imza|cumartesi|firma|kase|evrak|belge|danisman|ucret|is gunu|isyeri|is yeri|isveren|mesai|calis|muhendis|teslim|yukle|zorunlu|buro|dilekce|devamsiz|muaf|mulakat|yonerge|form|okul|fakulte|ogrenci|universite|rapor|onay|izin|tatil|kurum|sirket|bolum|suresi|donem/.test(
    normalize(text),
  );
}
export function clearlyUnrelated(text: string) {
  const key = normalize(text).replace(/\s+/g, " ");
  if (/^\s*\d+\s*[+*×÷/-]\s*\d+\s*(?:kaç|nedir|=)?[? ]*$/iu.test(text))
    return true;
  if (/\b(?:staj disi|stajla ilgisiz|stajla alakasiz)\b/.test(key)) return true;
  if (internshipTopic(key)) return false;
  return /\b(imei|hava (?:durumu|nasil|kac derece)|yagmur yag|futbol|galatasaray|fenerbahce|besiktas mac|mac (?:skoru|sonucu|kac|ne zaman)|burc yorum|fal bak|kripto para|bitcoin|dolar (?:kuru|kac)|euro kac|altin kac|(?:film|dizi|kitap|oyun|muzik) oner|sarki (?:soyle|yaz)|(?:fikra|masal|espri) anlat|(?:siir|hikaye|kod) yaz|(?:yemek|pizza|kek|makarna|menemen|pasta|corba) (?:tarifi|nasil)|bugun ne yesem|(?:baskenti|cumhurbaskani) (?:neresi|kim|ne)|kac yasindasin|en sevdigin renk)/.test(
    key,
  );
}
export function asksForStart(text: string) {
  const key = normalize(text);
  return (
    /\ben erken\b.*(?:basla|staj)|(?:staj|basla).*\ben erken\b|(?:ne zaman|hangi (?:gun|tarih)\w*) (?:staj\w* )?basla|baslangic tarihi\w* (?:ne zaman|hangi)|(?:ilk is gunu|staj takvimi)\b/.test(
      key,
    ) && !/basvuru|gecik|kacir|gonderme|gec(ti|mis)|yetisme/.test(key)
  );
}

export function lateApplication(text: string, previous = "") {
  const clean = (s: string) =>
    normalize(s)
      .replace(/\bba[is]vur|\bbasur/g, "basvur")
      .replace(/tatrih|tairh|trih/g, "tarih");
  const key = clean(text),
    prior = clean(previous);
  const late = (s: string) =>
    !/\b(?:gecti|doldu|bitti|kapandi|gecmis) mi\b|gecmis basvuru|basvuru gecmisi/.test(
      s,
    ) &&
    /\b(?:gecti(?:$| |yse)|gecmis(?:$| |se)|kacir|yetisemed|yetistiremed|geciktim|doldu|dolmus|kapandi|kapanmis|sona erdi|suresi bitti|basvuru\w* bitti|gec basvur|gec kald)/.test(
      s,
    );
  const application = (s: string) =>
    /basvur|son (?:gun|tarih)|kayit suresi|(?:evrak|belge).*?(?:sure|tarih|teslim)/.test(
      s,
    );
  if (
    /defter|sicil|itiraz|sinav|mezuniyet/.test(key) &&
    !key.includes("basvur")
  )
    return "";
  const follow =
    /^(?:peki |simdi |o zaman |yani )?(?:nasil basvur|ne yap|kime yaz|ne yaz|hala basvur|basvurabilir|nereye basvur)/.test(
      key,
    );
  if (
    !(
      late(key) &&
      (application(key) ||
        (application(prior) && /tarih|sure|son gun/.test(key)))
    ) &&
    !(follow && late(prior) && application(prior))
  )
    return "";
  const delayed =
    /gonderme|gelme|yollama|iletme|vermedi|ulasma|bekliyor|gonderileme/.test(
      key + " " + prior,
    );
  const reason = delayed
    ? "İşyerinden beklediğim belgeler zamanında ulaşmadığı için başvuru süresini kaçırdım."
    : "Staj başvuru süresini kaçırdım.";
  return (
    "Başvuru süresi geçtiyse ilk adım, bölümün staj komisyonuna bugün yazıp geç başvuru kabul edilip edilmediğini sormak. Rehberde otomatik bir ek süre belirtilmiyor." +
    (delayed
      ? " Belgeleri beklemeden komisyona yaz. İşyerinden de belgeleri ne zaman gönderebileceğini yazılı olarak iste."
      : "") +
    "\n\nPlanladığın başlangıç tarihini ve varsa eksik belgeleri belirt. Yaz stajında belgelerin normalde başlangıçtan en az 20 takvim günü önce yüklenmesi gerekiyor. Geç başvuru mümkün değilse, başlangıcı erteleyerek yeniden başvurup başvuramayacağını sor." +
    "\n\nKomisyona şöyle yazabilirsin\n“Merhaba, " +
    reason +
    " Planladığım başlangıç tarihi [tarih]. Geç başvuru yapabilir miyim? Mümkünse belgelerimi hangi yolla iletmeliyim? Mümkün değilse başlangıç tarihini değiştirerek yeniden başvurabilir miyim?”" +
    "\n\nNormal teslim süresi · EK-1 md. 21"
  );
}

export function retrieve(q: string, prior: string[][] = []) {
  const key = normalize(q),
    tokens = words(q);
  if (clearlyUnrelated(q)) return outsideReply;
  const exact = prior.find(([a]) => normalize(a) === key);
  if (exact) return exact[1] + " · Komisyon";
  const rule = key.match(/(?:madde|kural|md)\s*(\d+)/);
  if (rule) {
    const item = knowledge.find((x) => x[2] === "EK-1 md. " + rule[1]);
    if (item) return item[1] + " · " + item[2];
    if (rule[1] === "23" || rule[1] === "24")
      return "23 iptal edildi, 24 belge türü denetimiyle birleştirildi. · EK-1 md. 0";
  }
  const date = key.match(/\b(202\d)\b/);
  const late = lateApplication(q);
  if (late) return late;
  if (asksForStart(key)) {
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
  if (answer) return answer;
  return "";
}
