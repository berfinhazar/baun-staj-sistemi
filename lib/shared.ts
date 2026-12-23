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
  done: "Danışman notu bekleniyor",
};
export type Stage = keyof typeof stages;
export type RecordRow = {
  id: number;
  owner: number;
  name: string;
  no: string;
  company: string;
  start: string;
  end: string;
  paid: number;
  status: Stage;
  received: number;
  report: string;
  files: string;
  history: string;
  file: number;
  voted: boolean;
  summary?: string;
  comparison: { id: number; result: string }[];
};
export type Question = {
  id: number;
  question: string;
  answer: string;
  verified: number;
};
export type View = {
  versions?: { id: number; kind: number; created: string; ext: string }[];
  mail?: boolean;
  bot?: boolean;
  pref?: { email: string; channel: string; code?: string; linked: number };
  user?: { name: string; admin: number };
  rows: RecordRow[];
  questions: Question[];
  address: string;
  notes: string[];
  today: string;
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
export const faq = [
  [
    "Ücretli staj için hangi belgeler gerekli?",
    "Başvuru formu, Excel ve Ek-2 yükleyin.",
  ],
  [
    "Ücretsiz staj için hangi belgeler gerekli?",
    "Başvuru formu ve Excel yeterli.",
  ],
  ["Ek-2 ne zaman gerekir?", "Ücret alacaksanız Ek-2 ekleyin."],
  ["Başvurumu kim inceler?", "Son kararı staj komisyonu verir."],
  [
    "Staj sicil fişini nasıl teslim ederim?",
    "Mühürlü zarfı komisyona elden verin.",
  ],
  [
    "Defteri ne zaman yüklerim?",
    "Staj bitiş tarihinden sonraki gün yükleyebilirsiniz.",
  ],
  [
    "Staj defteri hangi formatta olmalı?",
    "Defterinizi tarayarak PDF olarak yükleyin.",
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
  ["Sicil fişini sisteme kim yükler?", "Komisyon isterse taramayı arşivler."],
  [
    "Başvurum reddedildi, ne yapmalıyım?",
    "Notu okuyup belgeleri düzelterek yeniden gönderin.",
  ],
  [
    "Başvuru formunu nereden indiririm?",
    "Bilgi merkezindeki örnek belgeleri açın.",
  ],
  ["Excel gerekli mi?", "Ücretli ve ücretsiz başvurularda gerekir."],
  [
    "Örnek tarih hesabı nasıl yapılır?",
    "Başlangıç dahil sayılır. Pazar ve tatiller atlanır. Cumartesi için formdaki seçim uygulanır.",
  ],
];
