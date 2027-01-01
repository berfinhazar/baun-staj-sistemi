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
// Asistanın kaynağı: bölüm staj sistemindeki soru-cevaplar (30.12.2026). Sayfada listelenmez.
export const official = [
  [
    "Staj defterini teslim etmek zorunda mıyım, nasıl teslim ederim?",
    "Evet, staj defterini teslim etmek zorunludur. Doldurduğunuz defterin bütün sayfalarını eksiksiz ve okunaklı biçimde tarayın, tek bir PDF dosyası yapıp sisteme yükleyin. Defterin kâğıt halini yalnız komisyon isterse getirirsiniz. Yaz stajında teslim süresi, güz yarıyılı başladıktan sonraki 30 gündür. Dönem içi stajda süre, staj bittikten sonraki 30 gündür. Defterinizi teslim etmeden sicil fişiniz kabul edilmez, bu yüzden önce defteri yükleyin.",
  ],
  [
    "Sicil fişi zarfında kaşe veya mühür şart mı, imza yeter mi?",
    "Kaşe veya mühür şarttır, yalnız imza yeterli değildir. İş yeri sicil fişini zarfa koyup kapattıktan sonra zarfın kapandığı yerin üzerine kaşe ya da mühür basar. Bunun nedeni, zarfın size verildikten sonra açılmadığını göstermektir. Zarfı iş yerinden alırken kapağında kaşe veya mühür olduğunu kontrol edin.",
  ],
  [
    "Erasmus stajı zorunlu staj yerine geçer mi?",
    "Evet, Erasmus kapsamında yaptığınız staj zorunlu stajınızdan sayılabilir. Bunun için staja gitmeden önce Erasmus stajınızın bilgilerini Staj Komisyonuna bildirip onay almanız gerekir. Onaydan sonraki işlemler diğer stajlarla aynıdır. Staj defterinizi siz doldurursunuz, sicil fişini iş yeri doldurur. İkisini de aynı şekilde teslim edersiniz.",
  ],
  [
    "Belgede tarama uygulamasının logosu olması sorun mu?",
    "Hayır, telefonla tarama yapan uygulamaların sayfaya eklediği logo, belgenin okunmasını engellemiyorsa sorun olmaz. Logo bir yazının, imzanın veya kaşenin üzerine geliyorsa sayfayı yeniden tarayın.",
  ],
  [
    "Belgeleri tarayıcıyla mı taramalıyım, fotoğraf çeksem olur mu?",
    "İkisi de olur, tarayıcı kullanmanız ya da telefonla fotoğraf çekmeniz fark etmez. Önemli olan belgenin okunaklı yüklenmesidir. Göndermeden önce dosyayı açıp yazıların, imzaların ve kaşelerin net göründüğünü kontrol edin.",
  ],
  [
    "Yalnız stajım kaldı, ne zaman staj yapabilirim?",
    "Mezuniyet için gereken diğer şartları tamamladıysanız ve yalnız stajınız kaldıysa yıl boyunca istediğiniz zaman staj yapabilirsiniz. Yaz dönemini beklemeniz gerekmez. Staj yapmak için ders seçimi yapmanız da gerekmez.",
  ],
  [
    "Sicil fişi zarfını öğrenci işleri mi mühürler?",
    "Hayır, zarfı öğrenci işleri mühürlemez. Sicil fişini iş yeri doldurur, zarfı da iş yeri kapatıp kaşeler veya mühürler. Siz kapalı zarfı açmadan komisyona teslim edersiniz.",
  ],
  [
    "Haftada iki günüm boş, dönem içinde staj yapabilir miyim?",
    "Hayır, haftada iki gün dönem içi staj için yeterli değildir. Dönem içinde yapılan staj haftada en az üç gün olmalıdır. Haftada en az üç gününüz staja uygun değilse stajınızı yaz döneminde yapabilirsiniz.",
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
