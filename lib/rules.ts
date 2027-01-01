export const windows: Record<number, [string, string]> = {
  2023: ["2023-07-08", "2023-10-01"],
  2024: ["2024-06-15", "2024-09-08"],
  2025: ["2025-06-21", "2025-09-21"],
  2026: ["2026-07-15", "2026-09-13"],
  2027: ["2027-07-03", ""],
};
const feasts: Record<number, [string, string]> = {
  2023: ["06-27", "07-01"],
  2024: ["06-15", "06-19"],
  2025: ["06-05", "06-09"],
  2026: ["05-26", "05-30"],
  2027: ["05-15", "05-19"],
};
// Güz yarıyıl sonu sınavlarının ilk günü. Staj sonuçlarının son günü bundan çıkar.
const autumn: Record<number, string> = { 2026: "2027-01-04" };
export const iso = (d: Date) => d.toISOString().slice(0, 10);
export const nextDay = (s: string) => iso(new Date(Date.parse(s) + 86400000));
export function work(s: string, sat: boolean) {
  const day = new Date(s).getUTCDay(),
    md = s.slice(5),
    range = feasts[+s.slice(0, 4)];
  if (
    !day ||
    (day === 6 && !sat) ||
    ["07-15", "08-30", "10-29"].includes(md) ||
    (range && md >= range[0] && md <= range[1])
  )
    return 0;
  // Arife ve 28 Ekim gibi yarım günler tam iş günü sayılır (bölüm staj sistemi).
  return 1;
}
export function calendar(start: string, sat = false, n = 20) {
  if (
    !start ||
    !Number.isInteger(n) ||
    n < 1 ||
    n > 365 ||
    !windows[+start.slice(0, 4)]
  )
    return "";
  let end = start;
  for (let remaining = n; remaining > 0; end = nextDay(end)) {
    remaining -= work(end, sat);
    if (remaining <= 0) return end;
  }
  return "";
}
export function windowCheck(start: string, end: string, sat: boolean) {
  const year = +start.slice(0, 4),
    w = windows[year];
  if (!w) return { ok: null, reason: "Bu yılın takvimi yok." };
  if (
    start < w[0] ||
    (w[1] && end > w[1]) ||
    end.slice(0, 4) !== start.slice(0, 4) ||
    end <= start
  )
    return {
      ok: false,
      reason: "Tarihler yaz stajı aralığı dışında veya sırası hatalı.",
    };
  let n = 0;
  for (let s = start; s <= end; s = nextDay(s)) n += work(s, sat);
  return {
    ok: n !== 20 ? false : w[1] ? true : null,
    reason:
      n +
      " iş günü sayıldı. Gereken süre 20 iş günü." +
      (!w[1] ? " Güz başlangıcı henüz bilinmiyor." : ""),
  };
}
const lower = (s: string) => s.trim().toLocaleLowerCase("tr");
const months =
  "ocak şubat mart nisan mayıs haziran temmuz ağustos eylül ekim kasım aralık".split(
    " ",
  );
export function parseDate(s: string) {
  const m = lower(s).match(/^(\d{1,2})([./-]|\s+)(\d{1,2}|\p{L}+)\2(\d{4})$/u);
  // Ayraç nokta, eğik çizgi veya tiredir. Boşluk yalnız yazıyla ayda geçerlidir.
  if (!m || (!m[2].trim() && /^\d/.test(m[3]))) return "";
  const month = Number(m[3]) || months.indexOf(m[3]) + 1;
  const d = new Date(Date.UTC(+m[4], month - 1, +m[1]));
  return d.getUTCMonth() + 1 === month &&
    d.getUTCDate() === +m[1] &&
    d.getUTCFullYear() === +m[4]
    ? iso(d)
    : "";
}
const filled = (v: string) => !["", "-", "–", "—", "yok"].includes(lower(v));
const email = (s: string) => /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(s);
function phone(v: string, mobile = false) {
  return v.split(mobile ? /$^/ : /[,;/\n]+/).some((x) => {
    const p = x.replace(/[\s()-]/g, "").replace(/^(\+90|90|0)/, "");
    return mobile
      ? /^5\d{9}$/.test(p)
      : /^(?:[2345]\d{9}|850\d{7}|444\d{4})$/.test(p);
  });
}
function person(s: string, boss = false) {
  const parts = (
    boss
      ? s.replace(
          /^(?:(?:prof|doç|dr|öğr|gör|arş|üyesi|yrd|müh|mühendisi?|uzm|yük|bilg?|elk|mak|av)(?:\.\s*|\s+)|y\.\s*(?=(?:müh|mim)))+/iu,
          "",
        )
      : s
  )
    .normalize("NFC")
    .trim()
    .split(/\s+/);
  return (
    parts.length >= 2 &&
    parts.some((p) => !p.endsWith(".")) &&
    parts.every((p) => /^\p{L}{2,}$/u.test(p) || (boss && /^\p{L}\.$/u.test(p)))
  );
}
export function identity(raw: string, nation: string) {
  const m = raw.match(/^([1-9]\d{10})(?:\s*\/\s*([\p{L}. ]+))?$/u);
  if (!m || (m[1].startsWith("99") && !filled(nation) && !filled(m[2] || "")))
    return false;
  const a = [...m[1]].map(Number);
  return (
    ((a.slice(0, 9).reduce((v, x, i) => v + x * (i % 2 ? -1 : 7), 0) % 10) +
      10) %
      10 ===
      a[9] && a.slice(0, 10).reduce((v, x) => v + x, 0) % 10 === a[10]
  );
}
export const labels = [
  "Belge türü",
  "Öğrenci numarası",
  "Ad soyad",
  "Kimlik ve uyruk",
  "Öğrenci e-postası ve cep telefonu",
  "Firma adı",
  "Faaliyet alanı",
  "Firma telefonu",
  "Firma e-postası",
  "Çalışan sayısı",
  "Mühendis sayısı ve alanı",
  "Yurt dışı",
  "Tarih sırası",
  "Cumartesi",
  "Ücret",
  "Yetkili adı soyadı",
  "Görev unvanı",
  "Yetkili e-postası",
  "Yetkili telefonu",
  "Islak kaşe",
  "Yetkili imzası",
  "Onay ve teslim",
  "Öğrenci imzası",
  "",
  "",
  "Form başlığı",
  "Staj dönemi ve süresi",
];
export const ids = labels.flatMap((v, i) => (v ? [i] : []));
export type Fields = Record<string, string>;
export type Check = {
  id: number;
  name: string;
  status: "OK" | "FAIL" | "UNCERTAIN";
  evidence: string;
  message_to_student: string;
};
export function evaluate(
  f: Fields,
  uploaded: string,
  source: string,
  extra = "",
) {
  const checks: Check[] = [];
  const value = (k: string) => f[k]?.trim() ?? "?";
  function add(id: number, keys: string, pass: boolean | null, reason: string) {
    const missing = keys.split(" ").some((k) => value(k) === "?");
    const status =
      missing || pass === null ? "UNCERTAIN" : pass ? "OK" : "FAIL";
    const evidence = missing
      ? "Alan güvenle okunamadı. Komisyon incelemeli."
      : status === "FAIL"
        ? "Koşul sağlanmadı. " + reason
        : status === "OK"
          ? "Koşul sağlandı. " + reason
          : reason;
    checks.push({
      id,
      name: labels[id],
      status,
      evidence,
      message_to_student: status === "FAIL" ? labels[id] + " · " + reason : "",
    });
  }
  const yn = (k: string) =>
    ["e", "evet", "h", "hayır"].includes(lower(value(k)));
  const yes = (k: string) => ["e", "evet"].includes(lower(value(k)));
  const begin = parseDate(value("start")),
    end = parseDate(value("end")),
    approval = parseDate(value("approval"));
  const no = value("no");
  const excluded =
    (value("corner") === "EK-1A" && value("title") !== "summer") ||
    (value("title") === "term" && value("corner") !== "EK-1");
  add(
    0,
    "corner title",
    value("corner") === "EK-1" && value("title") === "summer",
    excluded
      ? "EK-1A dönem içi formu çalışma kapsamı dışında."
      : "Sağ üstte EK-1 ve başlıkta Zorunlu Staj Kabul Formu (Yaz stajı) birlikte bulunmalı.",
  );
  add(
    1,
    "no",
    /^\d{4}13709\d{3}$/.test(no) &&
      +no.slice(0, 4) >= 2015 &&
      +no.slice(0, 4) <= +uploaded.slice(0, 4),
    "YYYY13709NNN biçimi ve 2015 ile yükleme yılı arasında giriş yılı gerekir.",
  );
  add(
    2,
    "name",
    person(value("name")),
    "En az iki kelime ve her kelimede en az iki harf gerekir.",
  );
  add(
    3,
    "tc" +
      (value("tc").startsWith("99") && !value("tc").includes("/")
        ? " nation"
        : ""),
    identity(value("tc"), value("nation")),
    "11 hane, kontrol basamakları ve 99 ile başlayan numaralarda uyruk gerekir.",
  );
  add(
    4,
    "mail mobile",
    email(value("mail")) && phone(value("mobile"), true),
    "Geçerli e-posta ve 5 ile başlayan cep telefonu birlikte gerekir.",
  );
  for (const [id, k] of [
    [5, "company"],
    [6, "sector"],
    [16, "role"],
  ] as const)
    add(
      id,
      k,
      filled(value(k)),
      "Alan veya ilgili kaşe üzerinde bilgi bulunmalı.",
    );
  for (const [id, k] of [
    [7, "companyTel"],
    [8, "companyMail"],
    [17, "bossMail"],
    [18, "bossTel"],
  ] as const) {
    const v = value(k),
      stamp = k + "Stamp",
      empty = !filled(v);
    const ext = id === 18 && /^(?:dahili\s*:?\s*)?\d{1,6}$/i.test(v);
    const ok = empty
      ? filled(value(stamp))
      : k.endsWith("Mail")
        ? email(v)
        : phone(v) ||
          (ext &&
            (filled(value("companyTel")) || filled(value("companyTelStamp"))));
    add(
      id,
      k +
        (empty
          ? " " + stamp
          : ext && !filled(value("companyTel"))
            ? " companyTel companyTelStamp"
            : ""),
      ok,
      empty
        ? "Boş alanda ilgili kaşede aynı iletişim bilgisi gerekir."
        : ext
          ? "Dahili numara için firma telefonu gerekir."
          : k.endsWith("Mail")
            ? "Tek @, noktalı alan adı ve boşluksuz adres gerekir."
            : "10 haneli sabit, cep, 850 veya 7 haneli 444 numarası gerekir.",
    );
  }
  add(
    9,
    "workers",
    value("workers") === "yes",
    "Rakamla veya yazıyla sıfırdan büyük çalışan sayısı gerekir.",
  );
  add(
    10,
    "engineers",
    value("engineers") === "yes",
    "Pozitif mühendis sayısı ve mühendislik alanı birlikte gerekir.",
  );
  for (const [id, k] of [
    [11, "abroad"],
    [13, "sat"],
    [14, "paid"],
  ] as const)
    add(id, k, yn(k), "E, H, Evet veya Hayır yazılmalı.");
  add(
    12,
    "start end",
    !!begin && !!end && begin < end,
    "Gün, ay, yıl sırasıyla iki geçerli tarih ve başlangıçtan sonra bitiş gerekir.",
  );
  add(
    15,
    "boss",
    person(value("boss"), true),
    "Ad soyad gerekli. Unvan ve noktalı baş harf kabul edilir.",
  );
  for (const [id, k] of [
    [19, "seal"],
    [20, "bossSign"],
    [22, "studentSign"],
  ] as const) {
    const mark = value(k);
    add(
      id,
      k,
      mark === "wet"
        ? extra
          ? null
          : true
        : ["absent", "pasted", "dry", "wrong", "digital"].includes(mark)
          ? false
          : null,
      (
        {
          wet: "Islak iz bulgusu. " + extra,
          absent: "İz bulunamadı.",
          pasted: "Yapıştırılmış görüntü bulgusu.",
          dry: "Islak iz koşulu sağlanmadı.",
          wrong: "İlgili kutuda değil.",
          trace:
            "Kutuda iz var. Islak olduğunu ve yapıştırılmadığını komisyon kontrol etmeli.",
          digital:
            "Dosya taranmış bir kâğıt değil, ıslak iz bulunamaz. Formu yazdırıp imzalatın, ardından tarayıp PDF veya JPG olarak yükleyin.",
        } as Fields
      )[mark] || "İz kesin değerlendirilemedi.",
    );
  }
  const gap = (Date.parse(begin) - Date.parse(uploaded)) / 86400000;
  add(
    21,
    "approval start",
    !!approval && approval <= uploaded && gap >= 20,
    "Onay yüklemeden sonra olamaz. Başlangıca en az 20 takvim günü kalmalı. " +
      (Number.isFinite(gap) ? gap + " gün." : "Tarih geçersiz."),
  );
  add(
    25,
    "code first revision revDate page",
    value("code") === "KDYS.FR.0296" &&
      value("first") === "19.03.2025" &&
      value("page") === "1/1" &&
      ((value("revision") === "00" && !filled(value("revDate"))) ||
        (value("revision") === "01" && value("revDate") === "08.07.2026")),
    "KDYS.FR.0296 · 19.03.2025 · 1/1 · 00 ve boş tarih veya 01 ve 08.07.2026 gerekir.",
  );
  // Cumartesi alanı ayrı maddedir (13). Okunamadığında iki olasılık da denenir.
  const satKnown = value("sat") !== "?";
  const win = windowCheck(begin, end, yes("sat"));
  const other = satKnown ? win : windowCheck(begin, end, true);
  const twenty = /^20(\s*(iş\s*)?gün\p{L}*)?$/u.test(lower(value("days")));
  add(
    26,
    "days start end",
    !twenty || !begin || !end ? false : win.ok === other.ok ? win.ok : null,
    "Formda 20 gün yazmalı ve tarihler arasında tam 20 iş günü olmalı. " +
      win.reason +
      (satKnown ? "" : " Cumartesi alanı okunamadı."),
  );
  checks.sort((a, b) => a.id - b.id);
  return {
    source,
    uploaded,
    excluded,
    overall: verdict(checks, excluded),
    checks,
  };
}
export function verdict(checks: Check[], excluded: boolean) {
  if (excluded) return "EXCLUDED";
  if (checks.some((c) => c.status === "FAIL")) return "FAIL";
  return checks.some((c) => c.status === "UNCERTAIN") ? "NEEDS_HUMAN" : "PASS";
}
export function compare(checks: Check[], a: Fields, b: Fields) {
  return checks.map((c) => ({
    id: c.id,
    result:
      !a[c.id] || !b[c.id]
        ? "Bekliyor"
        : a[c.id] !== b[c.id]
          ? "Uzlaşma yok"
          : c.status === "UNCERTAIN"
            ? "Belirsiz"
            : a[c.id] === c.status
              ? "Uyumlu"
              : "Farklı",
  }));
}

// Karara etki etmeyen, yönerge ve el kitabından gelen hatırlatmalar.
// Yaz okulu aralıkları sınav günlerini de kapsar (yönerge md. 6).
export const summerSchool: Record<number, [string, string]> = {
  2026: ["2026-07-27", "2026-09-02"],
  2027: ["2027-07-19", "2027-08-25"],
};
// Yaz stajı başvurusunun açıldığı ve kapandığı gün. Son günü komisyon belirler.
export const applying: Record<number, [string, string]> = {
  2027: ["2027-06-01", "2027-07-16"],
};
export function uploadBy(start: string) {
  const last = iso(new Date(Date.parse(start) - 20 * 86400000));
  const close = applying[+start.slice(0, 4)]?.[1];
  return close && close < last ? close : last;
}
export function advice(start: string, end: string) {
  const notes: string[] = [];
  if (!start) return notes;
  if (new Date(start).getUTCDay() !== 1)
    notes.push(
      "Staj pazartesi günü başlamalı. Başka bir gün seçildiyse gerekçesi yazılmalı.",
    );
  const school = summerSchool[+start.slice(0, 4)];
  if (school && end && start <= school[1] && end >= school[0])
    notes.push(
      "Tarihler yaz okuluyla çakışıyor. Yaz okulundan ders alan öğrenci bu tarihlerde staj yapamaz.",
    );
  return notes;
}
// Yönerge md. 7/ğ: sonuçlar, defterin teslim edildiği yarıyılın
// sınavlarından en geç 15 gün önce açıklanır.
export function resultsDue(end: string) {
  const exam = autumn[+end.slice(0, 4)];
  return exam ? iso(new Date(Date.parse(exam) - 15 * 86400000)) : "";
}
// Komisyonun Ayarlar’dan girdiği yıllık takvim, kayıtlı takvimin yerine geçer.
export type Term = {
  year: number;
  open: string;
  fall: string;
  school0: string;
  school1: string;
  feast0: string;
  feast1: string;
  book: string;
  exam: string;
};
export const term = (year: number): Term => ({
  year,
  open: windows[year]?.[0] || "",
  fall: windows[year]?.[1] ? nextDay(windows[year][1]) : "",
  school0: summerSchool[year]?.[0] || "",
  school1: summerSchool[year]?.[1] || "",
  feast0: feasts[year] ? year + "-" + feasts[year][0] : "",
  feast1: feasts[year] ? year + "-" + feasts[year][1] : "",
  book: announced[year] || "",
  exam: autumn[year] || "",
});
export function termError(t: Term) {
  const day = /^\d{4}-\d{2}-\d{2}$/;
  const own = [t.open, t.fall, t.school0, t.school1, t.feast0, t.feast1];
  if (!Number.isInteger(t.year) || t.year < 2023 || t.year > 2100)
    return "Yıl geçersiz.";
  if (
    [...own, t.book, t.exam].some(
      (d) =>
        d && (!day.test(d) || isNaN(Date.parse(d)) || iso(new Date(d)) !== d),
    )
  )
    return "Tarihlerden biri geçersiz.";
  if (own.some((d) => d && +d.slice(0, 4) !== t.year))
    return (
      "Yaz, bayram ve güz başlangıcı tarihleri " + t.year + " yılında olmalı."
    );
  if (!t.open) return "Yaz stajının başlayabileceği ilk günü girin.";
  if (!t.feast0 || !t.feast1 || t.feast1 < t.feast0)
    return "Kurban Bayramı’nın ilk ve son gününü sırasıyla girin.";
  if (!!t.school0 !== !!t.school1 || t.school1 < t.school0)
    return "Yaz okulunun ilk ve son gününü birlikte ve sırasıyla girin.";
  if (t.fall && t.fall <= t.open)
    return "Güz başlangıcı yaz döneminden sonra olmalı.";
  if ((t.book || t.exam) && !t.fall) return "Önce güz başlangıcını girin.";
  if ((t.book && t.book < t.fall) || (t.exam && t.exam <= t.fall))
    return "Defter son günü ve güz sınavları güz başlangıcından sonra olmalı.";
  return "";
}
export function applyTerms(list: Term[]) {
  for (const t of list) {
    const y = t.year;
    windows[y] = [
      t.open,
      t.fall ? iso(new Date(Date.parse(t.fall) - 86400000)) : "",
    ];
    feasts[y] = [t.feast0.slice(5), t.feast1.slice(5)];
    if (t.school0) summerSchool[y] = [t.school0, t.school1];
    else delete summerSchool[y];
    if (t.book) announced[y] = t.book;
    else delete announced[y];
    if (t.exam) autumn[y] = t.exam;
    else delete autumn[y];
  }
}
// Bölüm bir yaz için son gün ilan ettiyse o geçerlidir. ceng.balikesir.edu.tr/staj
const announced: Record<number, string> = { 2026: "2026-10-30" };
// Yönerge md. 7/d: defter, stajı izleyen yarıyılın ilk 30 günü içinde teslim edilir.
export function bookDue(end: string) {
  const year = +end.slice(0, 4),
    close = windows[year]?.[1];
  if (announced[year]) return announced[year];
  // Güz, yaz aralığının ertesi günü başlar. 30. gün bu günden 29 gün sonradır.
  return close ? iso(new Date(Date.parse(close) + 30 * 86400000)) : "";
}
export function bookNote(end: string, day: string) {
  const due = bookDue(end);
  if (!due)
    return "Defter, güz yarıyılının ilk 30 günü içinde teslim edilir. Güz başlangıcı açıklanınca son gün burada görünür.";
  const shown = due.split("-").reverse().join(".");
  return day > due
    ? "Defterin son teslim günü " +
        shown +
        " idi. Yönerge geciken defterin kabul edilmeyeceğini yazar. Son kararı komisyon verir."
    : "Defterin son teslim günü " + shown + ".";
}
// Komisyona yönergeden hatırlatmalar. Kararı değiştirmez.
type Period = { start: string; end: string };
export function concerns(
  r: Period & { no: string; status: string },
  others: Period[],
  today: string,
) {
  const notes = advice(r.start, r.end);
  const count = (sat: boolean) => {
    let n = 0;
    for (let s = r.start; s <= r.end && n <= 200; s = nextDay(s))
      n += work(s, sat);
    return n;
  };
  if (r.start.slice(0, 4) <= r.no.slice(0, 4))
    notes.push(
      "Öğrenci ilk bahar yarıyılını tamamlamadan staj yapamaz (yönerge md. 4).",
    );
  if (r.start <= r.end && count(false) !== 20 && count(true) === 20)
    notes.push(
      "Süre cumartesilerle doluyor. Ek onay gerekmez, iş yerinin cumartesi çalıştığı sicil fişinde de yazmalı.",
    );
  if (others.some((o) => o.start <= r.end && o.end >= r.start))
    notes.push("Öğrencinin bu tarihlerle çakışan başka bir staj kaydı var.");
  if (others.length >= 3)
    notes.push(
      "Öğrencinin " +
        others.length +
        " staj kaydı daha var. Toplam süre en çok 60 iş günüdür (yönerge md. 5).",
    );
  const left = Math.round((Date.parse(r.start) - Date.parse(today)) / 86400000);
  if (left >= 0 && left < 10)
    notes.push(
      "Başlangıca " +
        left +
        " gün kaldı. Sigorta işlemleri en az 10 gün önce bitmeliydi (yönerge md. 7).",
    );
  return notes;
}
export const exams: Record<number, { final: string; resit: string }> = {
  2023: { final: "05.06–16.06.2023", resit: "03.07–07.07.2023" },
  2024: { final: "29.05–04.06.2024", resit: "10.06–14.06.2024" },
  2025: { final: "23.05–01.06.2025", resit: "16.06–20.06.2025" },
  2026: { final: "17.06–30.06.2026", resit: "08.07–14.07.2026" },
  2027: { final: "10.06–18.06.2027", resit: "28.06–02.07.2027" },
};
// Yönerge md. 7/ğ: sonuca itiraz süresi, ilanı izleyen beş iş günüdür.
export function appealDue(at: string) {
  let day = at;
  for (let n = 0; n < 5;) {
    day = nextDay(day);
    // Yarım gün de iş günüdür. Yılbaşı, 23 Nisan, 1 ve 19 Mayıs düşülür.
    if (
      work(day, false) &&
      !["01-01", "04-23", "05-01", "05-19"].includes(day.slice(5))
    )
      n++;
  }
  return day;
}
