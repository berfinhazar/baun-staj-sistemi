import type { Term } from "./rules";
export const stages = {
  error: "Ön kontrolde eksik",
  review: "Komisyon incelemesinde",
  appeal: "İtiraz iletildi",
  revise: "Düzeltme bekleniyor",
  approved: "Başvuru onaylandı",
  sent: "Büroya iletildi",
  active: "Onay belgesi hazır",
  book: "Defter incelemede",
  redo: "Defter düzeltilecek",
  accepted: "Defter kabul edildi",
  finalized: "Staj onaylandı, aktarım bekleniyor",
  done: "Danışman notu bekleniyor",
  rejected: "Staj reddedildi",
  objected: "Sonuca itiraz incelemede",
};
export type Stage = keyof typeof stages;
export const guidance: Record<Stage, string> = {
  error:
    "Denetim raporunu incele. Belgeyi düzeltip tekrar gönder veya hatalı bir tespit varsa itiraz et.",
  review:
    "Komisyon başvurunu inceliyor. Kararı bildirimlerinden takip edebilirsin.",
  appeal: "İtirazın komisyona ulaştı. Değerlendirme sonucunu bekle.",
  revise:
    "Komisyonun düzeltme gerekçesini işlem geçmişinden oku ve belgelerini güncelle.",
  approved: "Komisyon başvurunu onayladı. Staj bürosuna iletilmesini bekle.",
  sent: "Başvurun staj bürosuna iletildi. Stajdan önce işe giriş bildirgeni kontrol et.",
  active:
    "Onay belgeni indir. Staj bitiminden sonraki gün defterini tek PDF olarak yükle.",
  book: "Defterin inceleniyor. İş yerinin kaşelediği sicil zarfını komisyona elden ver.",
  redo: "Komisyonun belirttiği sayfaları düzeltip defteri yeniden yükle.",
  accepted: "Defterin kabul edildi. Sicil fişinin teslim durumunu kontrol et.",
  finalized:
    "Komisyon stajını onayladı. Danışman listesine aktarım bekleniyor.",
  done: "Staj işlemlerin tamamlandı. Notunu OBS üzerinden takip edebilirsin.",
  rejected:
    "Komisyon stajının tamamını veya bir bölümünü kabul etmedi. Gerekçe ve itiraz süresi başvuru kartında yazıyor.",
  objected: "İtirazın komisyona ulaştı. Karar bildirimlerine gelecek.",
};
export type RecordRow = {
  id: number;
  owner: number;
  name: string;
  no: string;
  company: string;
  start: string;
  end: string;
  paid: number;
  abroad: number;
  insured?: number;
  opinions?: { id: number; at: string; name: string; note: string }[];
  incidents?: {
    id: number;
    at: string;
    reason: string;
    result: string | null;
  }[];
  verified?: number;
  slip?: string;
  inspections?: {
    id: number;
    day: string;
    inspector: string;
    positive: number;
    note: string;
  }[];
  outcome?: {
    days: number;
    reason: string;
    at: string;
    due: string;
    objection?: string;
    objected?: string;
    answer?: string;
  };
  status: Stage;
  received: number;
  originalRequest?: string;
  report: string;
  files: string;
  history: string;
  file: number;
  audit?: { fail: number; unsure: number; overall: string; excluded: boolean };
  ek3?: string[];
  concerns?: string[];
  voted: boolean;
  summary?: string;
  comparison: { id: number; result: string }[];
};
export type Question = {
  id: number;
  question: string;
  answer: string;
  verified: number;
  thread: string;
  student: string;
  studentNo: string;
  status: string;
  created: string;
  updated: string;
  original: string;
  origin: string;
  version: number;
  shared: number;
};
export type View = {
  chatModel?: string;
  versions?: { id: number; kind: number; created: string; ext: string }[];
  mail?: boolean;
  bot?: boolean;
  pref?: { email: string; channel: string; code?: string; linked: number };
  user?: {
    name: string;
    no: string;
    email: string;
    admin: number;
    must: number;
    verified: number;
    tech?: number;
    coded?: number;
  };
  demo?: boolean;
  setup?: boolean;
  lead?: boolean;
  official?: boolean;
  erasure?: string;
  mailbox?: { user: string; fixed: boolean };
  accounts?: {
    id: number;
    name: string;
    no: string;
    email: string;
    admin: number;
    verified: number;
    tech?: number;
    coded?: number;
    created: string;
    apps: number;
  }[];
  guest?: boolean;
  terms?: Term[];
  results?: { due: string; n: number }[];
  home?: string;
  demoUrl?: string;
  live?: boolean;
  coded?: boolean;
  samples?: number;
  retain?: number;
  expired?: {
    id: number;
    name: string;
    no: string;
    company: string;
    end: string;
  }[];
  erasures?: {
    id: number;
    name: string;
    no: string;
    at: string;
    due: string;
  }[];
  destructions?: { at: string; what: string }[];
  rows: RecordRow[];
  questions: Question[];
  address: string;
  notes: string[];
  inbox?: {
    id: number;
    message: string;
    created: string | null;
    seen: string | null;
    thread: string | null;
    channel: string | null;
    state: string | null;
  }[];
  unread?: number;
  today: string;
  research?: boolean;
  access?: { at: string; who: string; student: string; what: string }[];
  pushKey?: string;
};
export const templates = [
  "Örnek başvuru",
  "İmzasız form",
  "Karışık revizyon",
  "Ters tarihler",
  "Yapıştırılmış kaşe",
  "Eksik numara",
  "Yetkili imzasız",
  "Mühendis alanı yok",
  "Örnek Excel",
  "Ek-2",
  "Staj defteri",
  "Sicil fişi",
  "EK-1A dönem içi",
  "Fazla iş günü",
];
// Kesin yanıt bulunmadığında en yakın bilginin öncesine ve sonrasına yazılır.
export const nearly = (answer: string) =>
  "Sorunuzun kesin yanıtını kaynaklarda bulamadım. En yakın bilgi şöyle.\n\n" +
  answer +
  "\n\nBu bilgi durumunuza tam uymayabilir.";
export const forwarded =
  " Sorunuzu komisyona da ilettim, yanıt gelince bildirim alacaksınız.";
// Bölüm staj sistemindeki soru-cevaplar (staj.civa.gen.tr/bilgi, 30.12.2026).
export const official = [
  [
    "Staj defterini teslim etmek zorunda mıyım, nasıl teslim ederim?",
    "Evet. Defteri eksiksiz ve okunaklı tarayıp tek PDF olarak yükleyin. Fiziksel defter yalnız istenirse verilir. Yaz stajında son gün, güz yarıyılının 30. günüdür. Defter teslim edilmeden sicil fişi kabul edilmez.",
  ],
  [
    "Sicil fişi zarfında kaşe veya mühür şart mı, imza yeter mi?",
    "Zarfın kapandığı yere kaşe veya mühür vurulmalıdır. Yalnız imza yetmez.",
  ],
  [
    "Erasmus stajı zorunlu staj yerine geçer mi?",
    "Evet. Gitmeden önce staj komisyonuna bilgi verip onay alın. Defteri ve sicil fişini diğer stajlardaki gibi teslim edin.",
  ],
  [
    "Belgede tarama uygulamasının logosu olması sorun mu?",
    "Hayır. Logo belgenin okunmasını engellemiyorsa sorun olmaz.",
  ],
  [
    "Belgeleri tarayıcıyla mı taramalıyım, fotoğraf çeksem olur mu?",
    "İkisi de olur. Önemli olan belgenin okunaklı olmasıdır.",
  ],
  [
    "Yalnız stajım kaldı, ne zaman staj yapabilirim?",
    "Yıl boyunca istediğiniz zaman yapabilirsiniz. Bunun için ders kaydı gerekmez.",
  ],
  [
    "Sicil fişi zarfını kim mühürler?",
    "İş yeri kaşeler ya da mühürler. Öğrenci işleri mühürlemez.",
  ],
  [
    "Dönem içinde haftada iki gün staj yapabilir miyim?",
    "Hayır. Dönem içinde staj haftada en az üç gün olmalıdır.",
  ],
];
export const faq = [
  [
    "Ücretli staj için hangi belgeler gerekli?",
    "EK-1 yaz stajı kabul formu, EK-3 Excel tablosu ve EK-2 belgelerini doldurup yükleyin.",
  ],
  [
    "Ücretsiz staj için hangi belgeler gerekli?",
    "EK-1 yaz stajı kabul formu ve EK-3 Excel tablosu yeterli.",
  ],
  [
    "Ek-2 ne zaman gerekir?",
    "Ücret alacaksanız ve iş yeri devlet katkısı isteyecekse EK-2 belgesini doldurun. Kamu kurumunda gerekmez.",
  ],
  ["Başvurumu kim inceler?", "Son kararı staj komisyonu verir."],
  [
    "Staj sicil fişini nasıl teslim ederim?",
    "Staj sicil fişi işveren tarafından doldurulur. Zarfın kapandığı yeri iş yeri kaşeler veya mühürler, yalnız imza yetmez. Defterinizi yükledikten sonra zarfı komisyona elden verin.",
  ],
  [
    "Defteri ne zaman yüklerim?",
    "Staj bitiş tarihinden sonraki gün yükleyebilirsiniz. Son gün, stajı izleyen güz yarıyılının 30. günüdür. Bölüm o yaz için ayrı bir tarih ilan ederse o tarih geçerlidir.",
  ],
  [
    "Staj defteri hangi formatta olmalı?",
    "Staj defteri kapağı ve staj defteri iç sayfaları için iki ayrı Word dosyası var. Doldurduğunuz defteri tek PDF olarak tarayıp yükleyin.",
  ],
  [
    "İmzam görülmedi, ne yapmalıyım?",
    "Ön kontrol sonucunda İtiraz et seçeneğini kullanın.",
  ],
  ["Başvuru durumunu nereden izlerim?", "Panelinizdeki işlem geçmişini açın."],
  [
    "Sigortamı nasıl kontrol ederim?",
    "Staja başlamadan önce e-Devlet işe giriş bildirgenizi kontrol edin.",
  ],
  ["Notumu kim girer?", "Danışmanınız OBS üzerinden not girişi yapar."],
  [
    "Onay belgesini nereden alırım?",
    "Komisyon yükleyince başvuru ayrıntılarından indirebilirsiniz.",
  ],
  [
    "Defter reddedilirse ne olur?",
    "Komisyon notuna göre düzeltip yeniden yükleyin.",
  ],
  ["Staj bürosuna kim gönderir?", "Komisyon onaylı kayıtları toplu gönderir."],
  [
    "Aktar ne demek?",
    "Komisyonun tamamladığı staj danışman tablosuna eklenir.",
  ],
  [
    "Sicil fişini sisteme kim yükler?",
    "Staj sicil fişi elden teslim edilir. Komisyon isterse taramayı arşivler.",
  ],
  [
    "Başvurum reddedildi, ne yapmalıyım?",
    "Notu okuyup belgeleri düzelterek yeniden gönderin.",
  ],
  [
    "Başvuru formunu nereden indiririm?",
    "Yaz stajı için EK-1 yaz stajı kabul formu indirin. Dönem içi stajda EK-1A kullanılır. Bu sistem yalnız yaz stajı başvurularını değerlendirir.",
  ],
  [
    "Excel gerekli mi?",
    "EK-3 Excel tablosu hem ücretli hem ücretsiz başvurularda gerekir.",
  ],
  [
    "Örnek tarih hesabı nasıl yapılır?",
    "Başlangıç dahil sayılır. Pazar ve tatiller atlanır. Cumartesi için formdaki seçim uygulanır.",
  ],
  [
    "Stajın zorunlu olduğunu firmaya nasıl belgelendiririm?",
    "Staj zorunluluk belgesi dosyasını indirip firmaya iletebilirsiniz.",
  ],
  [
    "Staj kurallarını nereden okuyabilirim?",
    "Staj yönergesi genel esasları, staj el kitabı ise bölümde izlenecek adımları açıklar.",
  ],
  [
    "Staj defteri şablonlarını nereden indirebilirim?",
    "Staj defteri kapağı ve staj defteri iç sayfaları dosyalarını ayrı ayrı indirin.",
  ],
  [
    "Dönem içi staj ile yaz stajı için hangi formu kullanırım?",
    "Dönem içinde EK-1A, yaz döneminde EK-1 kullanılır. Bu panel yalnız yaz stajını denetler.",
  ],
  [
    "Staj bürosuna sigortayla ilgili nasıl ulaşabilirim?",
    "Sigorta, tarih değişikliği, rapor ve EK-2 için mfstaj@balikesir.edu.tr adresine yazın.",
  ],
];
