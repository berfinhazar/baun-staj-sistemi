import {
  advice,
  calendar,
  exams,
  iso,
  nextDay,
  parseDate,
  windowCheck,
  windows,
  work,
} from "./rules";
import { plain } from "./form";
import { guidance, official, stages, type Stage } from "./shared";
const clean = (s: string) =>
  plain(s)
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
const show = (s: string) => s.split("-").reverse().join(".");
const minus = (s: string, n: number) =>
  iso(new Date(Date.parse(s) - n * 86400000));
const weekday = (s: string) =>
  new Date(s).toLocaleDateString("tr-TR", { weekday: "long", timeZone: "UTC" });
// Planlanabilecek ilk yaz dönemi.
export const season = (today: string) =>
  Object.keys(windows)
    .map(Number)
    .find((y) => !windows[y][1] || minus(windows[y][1], 27) > today) ?? 2027;
const months =
  "ocak subat mart nisan mayis haziran temmuz agustos eylul ekim kasim aralik".split(
    " ",
  );
export function findDates(text: string, year: number) {
  const s = plain(text);
  const out: string[] = [];
  for (const m of s.matchAll(
    /\b(\d{1,2})(?:\s*[./-]\s*(\d{1,2})\s*[./-]\s*(\d{4})|\s+(ocak|subat|mart|nisan|mayis|haziran|temmuz|agustos|eylul|ekim|kasim|aralik)[a-z]*(?:\s+(\d{4}))?)/g,
  )) {
    const month = m[2] ? +m[2] : months.indexOf(m[4]) + 1;
    const d = parseDate([m[1], month, m[3] || m[5] || year].join("."));
    if (d) out.push(d);
  }
  return out;
}
function plan(start: string, sat: boolean) {
  const end = calendar(start, sat);
  if (!end)
    return (
      show(start) + " için kayıtlı akademik takvim yok. Tarihi komisyona sorun."
    );
  if (!work(start, sat))
    return (
      show(start) +
      " " +
      weekday(start) +
      " ve iş günü sayılmıyor. Başlangıç için bir iş günü seçin."
    );
  const check = windowCheck(start, end, sat);
  return [
    show(start) +
      " " +
      weekday(start) +
      " günü başlarsanız 20. iş günü " +
      show(end) +
      " " +
      weekday(end) +
      " (cumartesi " +
      (sat ? "dahil" : "hariç") +
      ").",
    check.ok === false
      ? "Bu tarihler yaz stajı dönemine uymuyor. " + span(+start.slice(0, 4))
      : "Belgelerinizi en geç " +
        show(minus(start, 20)) +
        " tarihinde yükleyin.",
    check.ok === null
      ? "Güz yarıyılı başlangıcı açıklanmadığı için sonuç kesin değil."
      : "",
    ...advice(start, end),
  ]
    .filter(Boolean)
    .join("\n");
}
function span(year: number) {
  const w = windows[year];
  if (!w) return year + " yılı için kayıtlı akademik takvim yok.";
  let first = w[0];
  while (!work(first, false)) first = nextDay(first);
  return (
    year +
    " yaz stajı dönemi " +
    show(w[0]) +
    (w[1]
      ? " – " + show(w[1]) + "."
      : " tarihinde başlar. Bitiş, güz yarıyılı takvimi açıklanınca kesinleşir.") +
    " İlk iş günü " +
    show(first) +
    "."
  );
}
export function dateAnswer(text: string, today: string) {
  const key = clean(text);
  const year = +(key.match(/\b(20\d{2})\b/)?.[1] || season(today));
  const dates = findDates(text, year);
  const sat = /cumartesi(?:leri)? (?:de )?(?:dahil|calis|evet)/.test(key);
  const source = " · Akademik takvim, EK-1 md. 21, 26";
  if (/\b(final|butunleme|but|yariyil sonu|sinav)/.test(key) && !dates.length) {
    if (!/ne zaman|hangi|tarih|takvim/.test(key)) return "";
    const e = exams[year];
    return e
      ? year +
          " bahar yarıyıl sonu sınavları " +
          e.final +
          ", bütünleme sınavları " +
          e.resit +
          ". Yaz stajı bütünlemeden sonra başlar. Diğer sınavlar için Öğrenci İşleri takvimine bakın. · Akademik takvim"
      : "";
  }
  if (dates.length >= 2) {
    const [a, b] = dates;
    const check = windowCheck(a, b, sat);
    return (
      [
        show(a) +
          " – " +
          show(b) +
          (check.ok === false
            ? " yaz stajı için uygun değil. "
            : check.ok
              ? " uygun. "
              : " şimdilik uygun görünüyor. ") +
          check.reason,
        check.ok === false && calendar(a, sat) && work(a, sat)
          ? "Aynı gün başlarsanız 20. iş günü " + show(calendar(a, sat)) + "."
          : "Belgeleri en geç " + show(minus(a, 20)) + " tarihinde yükleyin.",
        ...advice(a, b),
      ].join("\n") + source
    );
  }
  if (
    dates.length === 1 &&
    /tatil mi|calisilir mi|sayilir mi|is gunu mu/.test(key)
  ) {
    const d = dates[0],
      n = windows[+d.slice(0, 4)] ? work(d, false) : -1;
    if (n < 0) return "";
    return (
      show(d) +
      " " +
      weekday(d) +
      (n === 1
        ? ". Takvimde iş günü olarak sayılır."
        : n
          ? ". Yarım iş günü sayılır."
          : ". Staj süresine sayılmaz.") +
      source
    );
  }
  if (
    dates.length === 1 &&
    /basla|bit|son (?:gun|basvuru|tarih)|en gec|kac gun|uygun|olur mu/.test(key)
  )
    return plan(dates[0], sat) + source;
  if (
    /hangi (?:tarih|gun|ay)|tarih aralig|(?:staj )?(?:donemi|takvimi) (?:ne zaman|nedir)|tarihler(?:i)? ne|ne zaman staj yap/.test(
      key,
    ) &&
    /staj|yaz/.test(key) &&
    !/basvur|teslim|yukle|defter|sicil|erken/.test(key)
  )
    return span(year) + " Süre 20 iş günüdür." + source;
  return "";
}
export type Status = {
  company: string;
  status: Stage;
  start: string;
  end: string;
  received: number;
};
export const asksStatus = (text: string) => {
  const key = clean(text);
  return (
    /(?:staj\w*|basvuru\w*|evrak\w*|belge\w*|defter\w*) (?:ne (?:oldu|durumda|asamada|alemde)|onaylandi mi|kabul (?:edildi|oldu) mu|tamam mi|incelendi mi|hangi asamada|sonuclandi mi)/.test(
      key,
    ) || /(?:basvuru|staj)\w* (?:durumu|son durumu)(?: ne\w*)?$/.test(key)
  );
};
export function statusAnswer(rows: Status[]) {
  if (!rows.length)
    return "Kayıtlı bir başvurunuz yok. Panelden “Yeni başvuru” ile başlayabilirsiniz. · Başvuru kaydınız";
  return (
    rows
      .slice(0, 3)
      .map(
        (r) =>
          r.company +
          " (" +
          show(r.start) +
          " – " +
          show(r.end) +
          ")\nDurum: " +
          stages[r.status] +
          ".\n" +
          (r.status === "accepted" && r.received
            ? "Sicil fişin alındı. Komisyonun son onayını bekle."
            : guidance[r.status]),
      )
      .join("\n\n") + " · Başvuru kaydınız"
  );
}
// Yönerge ve el kitabından, denetim kurallarının kapsamadığı konular.
// “soru-cevap” kaynaklılar bölümün staj.civa.gen.tr sayfasındaki yanıtlardır.
const civa = "Bölüm staj sistemi, soru-cevap";
const rules = "Bölüm staj sistemi, kurallar";
const facts: [RegExp, string, string][] = [
  [
    /(?:zarf|sicil).*ogrenci isleri|ogrenci isleri.*(?:zarf|sicil)|zarf\w* kim (?:kapat|muhur|kase)/,
    official[6][1],
    civa,
  ],
  [
    /(?:zarf|sicil).*(?:kase|muhur|damga|imza|ogrenci isleri|kim kapat)|(?:kase|muhur|imza).*(?:zarf|sicil)/,
    official[1][1],
    civa,
  ],
  [
    /(?:once|defter).*(?:sicil|zarf).*(?:once|defter|teslim|ver)|(?:sicil|zarf).*(?:once|defter)/,
    "Önce defterinizi tek PDF olarak yükleyin. Defter teslim edilmeden sicil fişi kabul edilmez. Ardından kaşeli zarfı elden verin.",
    civa,
  ],
  [
    /defter.*(?:fiziksel|elden|kagit|cikti|basili|aslini|orijinal|getir)|(?:fiziksel|basili|kagit) defter/,
    "Hayır, defteri elden getirmeniz gerekmez. Bütün sayfalarını eksiksiz ve okunaklı biçimde tarayıp tek PDF olarak sisteme yüklemeniz yeterlidir. Defterin kâğıt halini yalnız komisyon isterse getirirsiniz, bu yüzden atmayın.",
    civa,
  ],
  [
    /defter.*(?:nasil|zorun).*(?:teslim|yukle|ver)|defter.*teslim.*(?:nasil|zorun)/,
    official[0][1],
    civa,
  ],
  [
    /camscanner|filigran|(?:tara|uygulama)\w*.*logo|logo.*(?:tara|uygulama|belge|sorun)/,
    official[3][1],
    civa,
  ],
  [
    /(?:foto|telefon\w* (?:cek|tara)|kamera).*(?:belge|evrak|form|defter|yukle|olur|tara)|(?:belge|evrak|form|defter)\w* .*(?:foto|telefonla|tarayici)|tarayici\w* .*(?:sart|zorun|gerek|lazim|foto)/,
    official[4][1] +
      " Formu PDF ya da JPG, defteri tek PDF olarak yükleyin. Formda imza ve kaşe kâğıda ıslak atılmış olmalıdır.",
    civa,
  ],
  [
    /(?:form|evrak|belge)\w* (?:asl|orijinal)|(?:islak imzali|orijinal) (?:form|evrak|belge)|sekreterlig/,
    "Başvurunuz onaylandıktan sonra formun ıslak imzalı aslını bölüm sekreterliğine verin. Onay olmadan staja başlanmaz.",
    rules,
  ],
  [
    /dekont|(?:ek ?2|issizlik fonu|devlet katkisi).*(?:gonder|teslim|mail|e ?posta|ne zaman)/,
    "EK-2’yi başvuruda sisteme yükleyin. Staj bitince EK-2’yi ücret dekontuyla mfstaj@balikesir.edu.tr adresine e-postayla da gönderin. Dekont gönderilmezse iş yerine devlet katkısı ödenmez.",
    rules,
  ],
  [
    /(?=.*(?:15 temmuz|30 agustos|29 ekim|bayram|resmi tatil))(?=.*(?:fazla|ekstra|uza|ekle|telafi|eksil|eksik|bir gun daha|kac gun))/,
    "Hayır, fazladan staj yapmazsınız. Resmî tatil iş günü sayılmaz, toplam yine 20 iş günüdür. Hafta içine gelen her tatil günü için bitiş tarihi bir iş günü ileri kayar. Örneğin 15 Temmuz stajınızın arasındaysa o gün çalışmazsınız ve staj bir iş günü geç biter. EK-1’e bu bitiş tarihini yazın, staj planlayıcı tarihi hesaplar.",
    "EK-1 md. 26, Yönerge md. 5/a",
  ],
  [
    /pazartesi/,
    "Staj pazartesi günü başlar. Başka bir gün başlayacaksanız başvuruda gerekçesini yazın, kararı komisyon verir.",
    "Staj el kitabı, " + civa,
  ],
  [
    /yaz okul|yaz ogretim/,
    "Yaz okulundan ders alan öğrenci, yaz okulu dersleri ve sınavları sürerken staj yapamaz. Ders almıyorsanız yaz okulu tarihleri sizi etkilemez.",
    "Staj yönergesi md. 6",
  ],
  [
    /kac (?:tane |adet )?staj|toplam (?:kac|staj)|kac kez staj|ikinci staj|2 staj/,
    "Bölümde 20’şer iş günlük iki zorunlu staj vardır, toplam 40 iş günü. Birincisi için 2. sınıfın, ikincisi için 3. sınıfın yazı önerilir. Her staj için ayrı kabul formu doldurulur.",
    "Staj el kitabı",
  ],
  [
    /rapor\w* (?:al|gun)|raporlu|hastalan|hasta ol/,
    "Raporunuzu aldığınız gün komisyona bildirin ve mfstaj@balikesir.edu.tr adresine de gönderin. Onaylı rapordaki iş günleri staja sayılmaz, bu günleri sonradan tamamlarsınız.",
    rules,
  ],
  [
    /basvur\w* (?:en son |en gec )?ne zaman\b(?! basla)|basvur\w*.*(?:ne zaman (?:acil|bit|kapan)|acildi mi|acik mi|kapandi mi|son (?:gun|tarih))/,
    "Yaz stajı başvurusu 1 Haziran’da açılır. 2027 yazı için başvuru dönemi 01.06.2027 – 16.07.2027’dir, son günü her yıl komisyon belirler. Belgenizi başlangıçtan en az 20 gün önce de yüklemiş olmalısınız. Dönem içi stajda başvuru her ayın 10’una kadar yapılır.",
    rules + ", EK-1 md. 21",
  ],
  [
    /basvuru\w*.*geri cek|geri cek.*basvuru/,
    "Komisyon incelemeye başlayana kadar başvurunuzu panelinizdeki “Başvuruyu geri çek” bölümünden geri çekebilirsiniz. İnceleme başladıysa komisyona yazın.",
    rules,
  ],
  [
    /cumartesi.*(?:onay|izin|sayil|calis|dahil)/,
    "İş yeri cumartesi çalışıyorsa cumartesiler de iş günü sayılır, ayrıca onay almanız gerekmez. Bunu EK-1’de “E” yazarak belirtin. İş yeri de sicil fişinde cumartesi çalıştığını yazmalıdır.",
    rules + ", EK-1 md. 13",
  ],
  [
    /arife|28 ekim|yarim gun/,
    "Arife ve 28 Ekim gibi yarım günler tam iş günü sayılır. Resmî ve dinî bayram günleri sayılmaz.",
    rules,
  ],
  [
    /(?:iki|2) staj\w* (?:defter|birlikte|ayni anda)|defterleri birlikte/,
    "İki stajın defterini birlikte teslim edebilirsiniz. Her defter kendi süresi içinde verilmelidir.",
    rules,
  ],
  [
    /kamu.*ek ?2|ek ?2.*(?:kamu|sart|zorunlu|gerek)/,
    "EK-2, ücretli stajda iş yeri devlet katkısı isteyecekse doldurulur. Kamu kurumlarında EK-2 gerekmez.",
    rules,
  ],
  [
    /gonullu/,
    "Bölümde gönüllü staj olanağı yoktur. Yalnız zorunlu staj yapılır.",
    "Staj el kitabı",
  ],
  [
    /defter.*(?:en gec|son tarih|son gun|kac (?:ay|gun) icinde|teslim suresi)/,
    "Defteri staj bitiş tarihinden sonraki gün yükleyebilirsiniz. Defter, stajı izleyen yarıyılın ilk 30 günü içinde teslim edilir. Bölüm, 2026 yazındaki stajlar için son günü 30.10.2026 olarak ilan etti. 2027 yazının son günü güz takvimi açıklanınca belli olur.",
    "Staj yönergesi md. 7, Bölüm staj sayfası",
  ],
  [
    /defter.*(?:kac sayfa|sayfa sayisi|her gun)/,
    "Her staj günü için en az bir sayfa doldurulur. Her sayfayı işyeri sorumlusu imzalar ve kaşeler.",
    "Staj el kitabı",
  ],
  [
    /defter.*(?:punto|yazi tipi|font)/,
    "Defter 12 punto Arial, Calibri, Tahoma veya Times New Roman ile yazılır. Fotoğraf, ekran görüntüsü ve kod eklenebilir.",
    "Staj el kitabı",
  ],
  [
    /vlog|video/,
    "El kitabı en az 10 dakikalık bir staj videosu ister. Stajın başından, ortasından ve sonundan, izin verilen bölümlerde çekilir. Bağlantısı ve kare kodu defterin son sayfasına eklenir.",
    "Staj el kitabı",
  ],
  [
    /(?:yurt ?disi|erasmus).*(?:sigorta|sgk)|(?:sigorta|sgk).*yurt ?disi/,
    "Yurt dışı stajında fakülte SGK girişi yapmaz, bölüm onayı yeterlidir. Sigortayı kendiniz yaptırırsınız.",
    "Staj el kitabı, EK-1",
  ],
  [
    /erasmus/,
    official[2][1] + " Fakülte yurt dışı stajında sigorta yaptırmaz.",
    civa + ", Yönerge md. 5/b",
  ],
  [
    /yurt ?disi/,
    "Yurt dışında staj yapabilirsiniz. Süre ve onay kuralları yurt içiyle aynıdır, EK-1’deki yurt dışı alanına E yazılır. Fakülte sigorta yaptırmaz.",
    "Staj yönergesi md. 5",
  ],
  [
    /(?:muhendis|sorumlu).*(?:yok|olmayan|sart|zorunlu|gerek)|hangi (?:firma|sirket|isyeri|is yeri)|nerede staj|staj yeri (?:nasil|sart)/,
    "İşyerinde yazılım veya donanım alanında bilgisayar mühendisliği faaliyeti yürütülmeli ve bilgisayar/yazılım mühendisi ya da bu alanda çalışan sorumlu bir mühendis bulunmalıdır. Uygunluğa staj komisyonu karar verir.",
    "Staj el kitabı",
  ],
  [
    /mezun|okul uza|dersim kalmadi|(?:sadece|yalniz\w*|tek) staj\w* (?:kal|var)/,
    official[5][1] +
      " Devam zorunluluğu olmayan dersi kalanlar sınav dönemleri dışında yapabilir. Defterinizi hemen teslim edip hızlı değerlendirme isteyebilirsiniz.",
    "Staj el kitabı, " + civa,
  ],
  [
    /hafta(?:da|nin) (?:2|iki) (?:bos )?gun/,
    official[7][1] +
      " Staj günlerinde devam zorunlu dersiniz olmamalıdır. Bu stajda EK-1A kullanılır, bu sistem yalnız yaz stajını alır.",
    "Staj el kitabı, " + civa,
  ],
  [
    /donem ici.*(?:kac gun|yap|sart|bos gun|gunum)|haftada (?:1|2|3|bir|iki|uc) (?:bos )?gun/,
    "Dönem içinde staj haftada en az üç gün olmalıdır, haftada iki gün yeterli değildir. O günlerde devam zorunlu dersiniz olmamalıdır. Bu stajda EK-1A kullanılır, bu sistem yalnız yaz stajını alır.",
    "Staj el kitabı, " + civa,
  ],
  [
    /vazgec|iptal|tarih\w* degis/,
    "Tarih değişikliği veya vazgeçme halinde en az 5 gün önceden dilekçeyle fakülteye bilgi verin: mfstaj@balikesir.edu.tr. Komisyona da geçerli gerekçenizi yazın. Kabul edilirse yeni form ve yeni onay gerekir.",
    "EK-1, öğrencinin onayı, " + rules,
  ],
  [
    /itiraz.*(?:sonuc|degerlendirme)|degerlendirme\w*.*itiraz/,
    "Staj değerlendirme sonucuna, ilan tarihinden itibaren beş iş günü içinde bölüm başkanlığına dilekçeyle itiraz edilir.",
    "Staj yönergesi md. 7",
  ],
];
export function officialAnswer(text: string) {
  const same = official.find(([q]) => clean(q) === clean(text));
  return same ? same[1] + " · " + civa : "";
}
export function factAnswer(text: string) {
  const key = clean(text);
  const hit = facts.find(([re]) => re.test(key));
  return hit ? hit[1] + " · " + hit[2] : "";
}
