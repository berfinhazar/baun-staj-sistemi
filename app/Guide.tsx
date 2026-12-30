import {
  BadgeCheck,
  BookOpen,
  Briefcase,
  Building2,
  CalendarDays,
  FileDown,
  FileSignature,
  GraduationCap,
  Mail,
  NotebookPen,
  PenLine,
  ScanLine,
  ShieldCheck,
  Stamp,
  Table2,
  Upload,
  UserCheck,
  type LucideIcon,
} from "lucide-react";
import {
  applying,
  exams,
  nextDay,
  summerSchool,
  uploadBy,
  windows,
  work,
} from "../lib/rules";
import { season } from "../lib/assistant";
import { documentURL } from "../lib/catalog";
import type { RecordRow, Stage } from "../lib/shared";
type Step = [
  icon: LucideIcon,
  title: string,
  text: string,
  who: string,
  docs?: [number, string][],
];
const phases: [string, Step[]][] = [
  [
    "Hazırlan",
    [
      [
        BookOpen,
        "Kuralları oku",
        "Yönergeyi ve el kitabını baştan sona incele.",
        "Öğrenci",
        [
          [16, "Yönerge"],
          [17, "El kitabı"],
        ],
      ],
      [
        CalendarDays,
        "Tarihini planla",
        "20 iş günü seç. Pazartesi başla, tatilleri ve sınavları hesaba kat.",
        "Öğrenci",
      ],
      [
        Building2,
        "Staj yerini bul",
        "Alanında çalışan sorumlu bir mühendis bulunmalı.",
        "Öğrenci",
        [[15, "Zorunluluk belgesi"]],
      ],
      [
        FileDown,
        "Formları indir",
        "EK-1 ve EK-3 herkese, EK-2 ücretli stajda gerekir.",
        "Öğrenci",
        [
          [0, "EK-1"],
          [8, "EK-3"],
          [9, "EK-2"],
        ],
      ],
    ],
  ],
  [
    "Evrakı tamamla",
    [
      [
        PenLine,
        "EK-1’i doldur",
        "Telefon, e-posta, tarih ve E/H alanlarını boş bırakma.",
        "Öğrenci",
      ],
      [
        Stamp,
        "Firmaya onaylat",
        "Kaşe ve yetkili imzası ıslak olmalı, resim olarak eklenmemeli.",
        "Firma",
      ],
      [
        FileSignature,
        "Kendin imzala",
        "Öğrencinin onayı kutusuna tarihi yaz ve imzala.",
        "Öğrenci",
      ],
      [
        Table2,
        "EK-3’ü doldur",
        "Sigorta girişin bu tablodaki bilgilerle yapılır.",
        "Öğrenci",
      ],
      [
        Upload,
        "Tara ve yükle",
        "Belgeleri başlangıçtan en az 20 gün önce sisteme yükle.",
        "Öğrenci",
      ],
    ],
  ],
  [
    "Onay ve sigorta",
    [
      [
        ScanLine,
        "Ön kontrolü gör",
        "25 madde hemen denetlenir. Hata varsa düzelt ya da itiraz et.",
        "Sistem",
      ],
      [
        UserCheck,
        "Komisyon onayını bekle",
        "Sonuç bildirim olarak gelir. Onaydan sonra formun ıslak imzalı aslını bölüm sekreterliğine ver.",
        "Komisyon",
      ],
      [
        Mail,
        "Büroya iletilir",
        "Staj bürosu sigorta girişini yapar.",
        "Staj bürosu",
      ],
      [
        ShieldCheck,
        "Sigortanı kontrol et",
        "Onay belgeni indir. Başlamadan 3 gün önce e-Devlet’te işe giriş bildirgene bak.",
        "Öğrenci",
      ],
    ],
  ],
  [
    "Stajı bitir",
    [
      [
        Briefcase,
        "Stajını yap",
        "Her gün için en az bir defter sayfası doldur.",
        "Öğrenci",
        [
          [14, "Defter kapağı"],
          [10, "Defter sayfaları"],
        ],
      ],
      [
        NotebookPen,
        "Defteri yükle",
        "İşyerine onaylat, tek PDF olarak tara. Güz yarıyılının ilk 30 günü içinde yükle.",
        "Öğrenci",
      ],
      [
        BadgeCheck,
        "Sicil fişini teslim et",
        "Zarfın kapağını iş yeri kaşeler. Defterini yükledikten sonra zarfı elden ver.",
        "Firma, öğrenci",
        [[11, "Sicil fişi"]],
      ],
      [
        GraduationCap,
        "Notun girilsin",
        "Komisyon stajı onaylar, danışmanın OBS’ye notu girer.",
        "Danışman",
      ],
    ],
  ],
];
const place: Record<Stage, number> = {
  error: 10,
  revise: 9,
  review: 11,
  appeal: 11,
  approved: 12,
  sent: 12,
  active: 14,
  book: 15,
  redo: 15,
  accepted: 16,
  finalized: 17,
  rejected: 16,
  objected: 16,
  done: 18,
};
export function Guide({ row }: { row?: RecordRow }) {
  const current = row ? place[row.status] : 0;
  let n = 0;
  return (
    <section id="rehber" className="route">
      <h2>17 adımda yaz stajı</h2>
      <p>
        Staj yeri aramaktan not girişine kadar izleyeceğin yol.
        {current > 0 &&
          (current > 17
            ? " Son stajının bütün adımları tamamlandı."
            : " " + row!.company + " başvurun " + current + ". adımda.")}
      </p>
      <div className="phases">
        {phases.map(([title, list]) => (
          <div key={title}>
            <h3>{title}</h3>
            <ol start={n + 1}>
              {list.map(([Icon, name, text, who, docs]) => {
                n++;
                return (
                  <li
                    key={name}
                    data-done={n < current}
                    aria-current={n === current ? "step" : undefined}
                  >
                    <i>
                      <Icon size={19} aria-hidden />
                    </i>
                    <div>
                      <h4>
                        {n}. {name}
                      </h4>
                      <p>{text}</p>
                      <small>
                        {who}
                        {docs?.map(([id, label]) => (
                          <a key={id} download href={documentURL(id)}>
                            {label} ↓
                          </a>
                        ))}
                      </small>
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        ))}
      </div>
    </section>
  );
}
const show = (s: string) => s.split("-").reverse().join(".");
export function KeyDates({ today }: { today: string }) {
  const year = season(today),
    w = windows[year],
    school = summerSchool[year];
  let first = w[0];
  while (!work(first, false) || new Date(first).getUTCDay() !== 1)
    first = nextDay(first);
  const deadline = uploadBy(first);
  const list: [string, string][] = [
    ["Yarıyıl sonu sınavları", exams[year]?.final],
    ["Bütünleme sınavları", exams[year]?.resit],
    ...(applying[year]
      ? [
          ["Başvuru dönemi", applying[year].map(show).join(" – ")] as [
            string,
            string,
          ],
        ]
      : []),
    ["İlk pazartesi başlangıcı", show(first)],
    ["Bu başlangıç için son yükleme", show(deadline)],
    ...(school
      ? [
          [
            "Yaz okulu ve sınavları",
            show(school[0]) + " – " + show(school[1]),
          ] as [string, string],
        ]
      : []),
    [
      "Stajın bitebileceği son gün",
      w[1] ? show(w[1]) : "Güz takvimi bekleniyor",
    ],
  ];
  return (
    <section className="keyDates">
      <h2>
        <CalendarDays aria-hidden />
        {year} yazı
      </h2>
      <dl>
        {list
          .filter(([, v]) => v)
          .map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
      </dl>
      <a target="_blank" href="https://oidb.balikesir.edu.tr/akademik-takvim">
        Akademik takvim ↗
      </a>
    </section>
  );
}
