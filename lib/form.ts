import type { Fields } from "./rules";
import { elements, without } from "./xml";
// Resmî KDYS.FR.0296 düzenini etiket ve hücre konumundan okur. Model kullanmaz.
export type Run = {
  s: string;
  x: number;
  y: number;
  w: number;
  sure?: number;
};
export const plain = (s: string) =>
  [...s]
    .map((c) =>
      c
        .toLocaleLowerCase("tr")
        .normalize("NFD")
        .replace(/\p{M}/gu, "")
        .replace("ı", "i")
        .slice(0, 1),
    )
    .join("");
const tidy = (s: string) => s.normalize("NFC").replace(/\s+/g, " ").trim();

// Aynı satırdaki bitişik parçaları birleştirir. y yukarıdan aşağı artar.
export function lines(items: Run[], space = 5) {
  const out: Run[] = [];
  for (const it of items
    .filter((i) => i.s.trim())
    .sort((a, b) => a.y - b.y || a.x - b.x)) {
    const last = out.findLast(
      (r) =>
        Math.abs(r.y - it.y) < 2.5 &&
        it.x >= r.x &&
        it.x - (r.x + r.w) < space &&
        it.x - (r.x + r.w) > -4,
    );
    if (last) {
      const gap = it.x - (last.x + last.w);
      last.s += (gap > 0.8 ? " " : "") + it.s;
      last.w = it.x + it.w - last.x;
      if (it.sure !== undefined)
        last.sure = Math.min(last.sure ?? 100, it.sure);
    } else out.push({ ...it });
  }
  return out.map((r) => ({ ...r, s: tidy(r.s) }));
}
type Label = [key: string, side: 0 | 1, pattern: RegExp];
const sections: Record<string, Label[]> = {
  student: [
    ["tc", 0, /^t\.? ?c\.? kimlik no ?\/? ?uyrugu/],
    ["name", 0, /^adi soyadi/],
    ["birth", 0, /^dogum tarihi/],
    ["no", 0, /^ogrenci numarasi/],
    ["contact", 1, /^e-?posta adresi ?\/ ?telefon no/],
    ["earlier", 1, /^daha once kabul edilen( staj gun sayilari ve turleri)?/],
  ],
  company: [
    ["company", 0, /^adi(?= |$)/],
    ["sector", 0, /^faaliyet alani/],
    ["companyTel", 0, /^telefon no/],
    ["fax", 0, /^faks no/],
    ["companyMail", 0, /^e-?posta adresi/],
    ["workers", 0, /^calisan sayisi/],
    ["engineers", 0, /^muhendis sayisi( ?\(alan( belirtilmesi\))?)?/],
    ["abroad", 1, /^yurt ?disi staj\w*\??( ?\(e ?\/ ?h\))?( \(e ise.*?\))?/],
    ["start", 1, /^staj baslama tarihi/],
    ["end", 1, /^staj bitis tarihi/],
    ["days", 1, /^yapacagi staj turu ve gun sayisi/],
    ["sat", 1, /^cumartesi gunu calisiliyor mu\??( ?\(e ?\/ ?h\))?/],
    ["paid", 1, /^ucret aliyor mu\??( ?\(e ?\/ ?h\))?( ?-? ?\(\*\*\))?/],
  ],
  boss: [
    ["boss", 0, /^adi soyadi/],
    ["role", 0, /^gorev unvani/],
    ["bossMail", 0, /^e-?posta adresi/],
    ["bossTel", 0, /^telefon no/],
    ["box", 1, /^imza ?\/ ?ka\S*/],
  ],
};
const noise =
  /^(\(gun-ay-yil\)|\(?alan belirtilmesi\)|belirtilmesi\)|staj gun sayilari( ve)?|ve turleri|turleri|\(e ise ogrenci.*|sgk yaptirir\)|\(\*\*\)|-? ?\(\*\*\))$/;
const headings: [string, RegExp][] = [
  ["student", /^ogrencinin( t\.? ?c\.? kimlik.*)?$/],
  ["company", /^staj yapilan yerin( adi.*)?$/],
  ["boss", /^isveren veya yetkilinin( adi soyadi.*)?$/],
  ["approval", /^ogrencinin onayi/],
];
const numberWords =
  /^(bir|iki|uc|dort|bes|alti|yedi|sekiz|dokuz|on|yirmi|otuz|kirk|elli|altmis|yetmis|seksen|doksan|yuz|bin| )+$/;
const discipline =
  /bilgisayar|yazilim|elektr|makin|endustri|insaat|mekatronik|haberlesme|kimya|gida|harita|cevre|biyo|malzeme|metalurji|otomasyon|kontrol|jeoloji|maden|ucak|havacilik|enerji/;
const blank = (s: string) => !s || ["-", "—", "–", "yok"].includes(plain(s));

export function readForm(runs: Run[], trustBlanks: boolean) {
  const f: Fields = {};
  const box: { boss?: number[]; student?: number[] } = {};
  const text = runs.map((r) => ({ ...r, k: plain(r.s) }));
  const marks = headings.map(([name, re]) => ({
    name,
    run: text.find((r) => re.test(r.k)),
  }));
  if (marks.some((m) => !m.run))
    return {
      fields: f,
      box,
      sure: {} as Record<string, number>,
      official: false,
    };
  const at = Object.fromEntries(marks.map((m) => [m.name, m.run!.y]));

  // Başlık kutusu ve belge türü
  const corner = text.find((r) => /^ek ?- ?[1il] ?a?$/.test(r.k));
  if (corner) f.corner = corner.k.endsWith("a") ? "EK-1A" : "EK-1";
  const top = text.filter((r) => r.y < at.student);
  const whole = top.map((r) => r.k).join(" ");
  if (/kabul formu/.test(whole))
    f.title = /\(yaz staji\)/.test(whole)
      ? "summer"
      : /donem ici/.test(whole)
        ? "term"
        : "other";
  for (const [key, re] of [
    ["code", /^dokuman no/],
    ["first", /^ilk yayin( tarihi)?/],
    ["revDate", /^revizyon tarihi/],
    ["revision", /^revizyon no/],
    ["page", /^sayfa no/],
  ] as const) {
    const label = top.find((r) => re.test(r.k));
    if (!label) continue;
    const own = label.s.slice(label.k.match(re)![0].length).trim();
    f[key] =
      own ||
      top
        .filter(
          (r) => r !== label && r.x > label.x && Math.abs(r.y - label.y) < 6,
        )
        .map((r) => r.s)
        .join(" ");
    f[key] = f[key].replace(/^[\s—–|_.-]+|[\s—–|_]+$/g, "");
    if (key === "page") f[key] = f[key].replace(/\s/g, "");
    if (!trustBlanks) {
      // Küçük puntoda 1/1 çoğu zaman VI veya I/I okunur.
      if (/^(V|[1Il]\/)[1Il]$/.test(f[key]) && key === "page") f[key] = "1/1";
      if (key === "first" || key === "revDate")
        f[key] = f[key].match(/\d\d[./]\d\d[./]\d{4}/)?.[0] || "";
    }
    // Taramadaki okuma hatası formun değiştirildiği anlamına gelmez.
    const shape = {
      code: /^KDYS\.FR\.\d+$/,
      first: /^\d\d[./]\d\d[./]\d{4}$/,
      revDate: /^\d\d[./]\d\d[./]\d{4}$/,
      revision: /^\d\d$/,
      page: /^\d\/\d$/,
    }[key];
    if (!trustBlanks && !shape.test(f[key])) f[key] = "";
    if (!f[key] && !(key === "revDate" && trustBlanks)) delete f[key];
  }
  const raw: Fields = {};
  const sure: Record<string, number> = {};
  const order = ["student", "company", "boss", "approval"];
  for (const [name, labels] of Object.entries(sections)) {
    const from = at[name],
      to = at[order[order.indexOf(name) + 1]];
    // Word çıktısında bölüm başlığı ilk etiketle aynı hücrede olabilir.
    const area = text
      .filter((r) => r.y >= from - 1 && r.y < to - 1)
      .map((r) => {
        const head = r.k.match(
          /^(ogrencinin|staj yapilan yerin|isveren veya yetkilinin)( |$)/,
        );
        return head
          ? {
              ...r,
              s: r.s.slice(head[0].length),
              k: r.k.slice(head[0].length),
            }
          : r;
      })
      .filter((r) => r.k);
    const found = labels.flatMap(([key, side, re]) => {
      const candidates = area.filter((r) => re.test(r.k));
      const run = side ? candidates.at(-1) : candidates[0];
      return run ? [{ key, side, run, cut: run.k.match(re)![0].length }] : [];
    });
    const rightX = Math.min(
      ...found.filter((l) => l.side).map((l) => l.run.x),
      Infinity,
    );
    const used = new Set(found.map((l) => l.run));
    const values = new Map<string, Run[]>(found.map((l) => [l.key, []]));
    for (const l of found) {
      const rest = l.run.s.slice(l.cut).trim();
      if (rest && !noise.test(plain(rest)))
        values.get(l.key)!.push({ ...l.run, s: rest });
    }
    for (const r of area) {
      if (used.has(r) || noise.test(r.k)) continue;
      const side = r.x >= rightX - 3 ? 1 : 0;
      const near = found
        .filter((l) => l.side === side && r.x > l.run.x)
        .sort((a, b) => Math.abs(a.run.y - r.y) - Math.abs(b.run.y - r.y))[0];
      if (near && Math.abs(near.run.y - r.y) < 16)
        values.get(near.key)!.push(r);
    }
    for (const l of found) {
      sure[l.key] = Math.min(
        100,
        ...values.get(l.key)!.map((r) => r.sure ?? 100),
      );
      raw[l.key] = values
        .get(l.key)!
        .sort((a, b) => a.y - b.y || a.x - b.x)
        .map((r) => r.s)
        .join(" ")
        .replace(trustBlanks ? /^$/ : /^[\s—|;:]+|[\s—|;:]+$/g, "")
        .trim();
      if (!trustBlanks) {
        if (/mail|contact/i.test(l.key))
          raw[l.key] = raw[l.key]
            .replace(/\((?:d?D|P|Q|O|a|r?b|)(?=[a-z])|[©®]/, "@")
            .replace(/,(?=[a-z]{2,}(\s|$))/g, ".");
        if (["abroad", "sat", "paid"].includes(l.key))
          raw[l.key] =
            raw[l.key].match(/^(evet|hayır|e|h)(?=\W|$)/iu)?.[0] || "";
      }
    }
    if (name === "boss" && rightX < Infinity)
      box.boss = [rightX - 60, from, Infinity, to];
  }
  if (raw.paid) raw.paid = raw.paid.replace(/(\S)\s*-?\s*(\(\*\*\))?$/, "$1");
  const put = (key: string, value: string | undefined) => {
    if (value === undefined || (!value && !trustBlanks)) return;
    // Taramada kaybolan noktalar öğrencinin hatası sayılmaz.
    if (!trustBlanks && /^\d{1,2} \d{1,2} \d{4}$/.test(value)) return;
    f[key] = value;
  };
  for (const k of [
    "tc",
    "name",
    "no",
    "company",
    "sector",
    "companyTel",
    "companyMail",
    "abroad",
    "start",
    "end",
    "sat",
    "paid",
    "boss",
    "role",
    "bossMail",
    "bossTel",
  ])
    put(k, raw[k]);
  if (raw.tc) f.nation = "";
  if (raw.contact !== undefined) {
    const mail = raw.contact.match(/[^\s/]*@[^\s/]*/)?.[0] || "";
    put("mail", mail);
    put(
      "mobile",
      raw.contact.replace(mail, "").replace(/^[\s/,;|-]+|[\s/,;|-]+$/g, ""),
    );
  }
  if (raw.days !== undefined) {
    const n = raw.days.match(/\d+/g);
    put("days", n?.length === 1 ? n[0] : raw.days);
  }
  // Sayı ve alan açıkça okunuyorsa karar kesindir. Kalanı modele bırakılır.
  for (const k of ["workers", "engineers"]) {
    const v = raw[k];
    if (v === undefined || (!v && !trustBlanks)) continue;
    const p = plain(v),
      n = p.match(/\d+/);
    const positive = n
      ? Number(n[0]) > 0
      : numberWords.test(p.replace(/\(.*|[a-z]*(muhendis).*/, "").trim());
    if (blank(v)) f[k] = "no";
    else if (k === "workers") {
      if (n || positive) f[k] = positive ? "yes" : "no";
    } else if (n || positive)
      f[k] =
        positive && discipline.test(p)
          ? "yes"
          : !positive || /^[\d\s]+$/.test(p)
            ? "no"
            : "?";
  }
  // Öğrenci onayı sol sütundadır. Sağdaki tarih komisyona aittir.
  const committee = text.find((r) => /bolum staj komisyon/.test(r.k));
  const limit = committee && committee.x > 60 ? committee.x : Infinity;
  const bottom =
    text.find((r) => r.y > at.approval && /^not ?:/.test(r.k))?.y ?? Infinity;
  const approval = text.filter(
    (r) => r.y >= at.approval && r.y < bottom && r.x < limit - 3,
  );
  const dated = approval
    .map((r) => r.k + "\n" + r.s)
    .find((v) => /(^|\s)tarih ?:/.test(v.split("\n")[0]));
  if (dated) {
    const [k, s] = dated.split("\n");
    const start = k.search(/(^|\s)tarih ?:/);
    const line = approval.find((r) => r.s === s)!;
    let value = s
      .slice(start)
      .replace(/^\s*tarih ?:/iu, "")
      .trim();
    const sign = plain(value).search(/imza ?:/);
    if (sign >= 0) value = value.slice(0, sign).trim();
    if (!value)
      value = approval
        .filter(
          (r) =>
            r !== line &&
            Math.abs(r.y - line.y) < 6 &&
            r.x > line.x &&
            !/^imza/.test(r.k),
        )
        .map((r) => r.s)
        .join(" ");
    put("approval", value);
  }
  box.student = [-Infinity, at.approval, limit, bottom];
  sure.mail = sure.mobile = sure.contact ?? 100;
  sure.nation = 100;
  return { fields: f, box, sure, official: true };
}

// DOCX hücrelerini aynı ayrıştırıcının kullandığı konumlara yerleştirir.
export function docxRuns(header: string, body: string) {
  const runs: Run[] = [];
  let y = 0;
  const decode = (xml: string) =>
    tidy(
      without(xml, "w:instrText")
        .replace(/<w:(?:tab|br)[^<>]*\/>|<\/w:p>/g, " ")
        .replace(/<[^<>]+>/g, "")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"')
        .replace(/&amp;/g, "&"),
    );
  for (const xml of [header, body]) {
    const paragraphs = (part: string) => {
      for (const p of part.split("</w:p>")) {
        const s = decode(p);
        if (s) runs.push({ s, x: 0, y: (y += 40), w: 100 });
      }
    };
    let at = 0;
    for (const row of elements(xml, "w:tr")) {
      paragraphs(xml.slice(at, row.from));
      at = row.to;
      y += 40;
      elements(row.body, "w:tc").forEach((c, i) => {
        const s = decode(c.body);
        if (s) runs.push({ s, x: i * 200, y, w: 100 });
      });
    }
    paragraphs(xml.slice(at));
  }
  return runs;
}
