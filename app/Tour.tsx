// Sistemi ilk kez açan hocaya kısa yol. Her adım ilgili kaydı açar.
export function Tour({
  show,
  nav,
  student,
}: {
  show: (filter: string, id: number) => void;
  nav: (tab: string) => void;
  student: () => void;
}) {
  const steps: [string, string, () => void][] = [
    [
      "Başvuruyu incele",
      "25 maddelik ön kontrol ve EK-1 yan yana. Onaylayın veya düzeltme isteyin.",
      () => show("review", 12),
    ],
    [
      "İtiraza bak",
      "Sistem imzayı bulamadı, öğrenci itiraz etti. Karar sizde.",
      () => show("appeal", 13),
    ],
    [
      "Büroya toplu gönder",
      "Onaylıları seçin, tek EK-3 Excel’iyle gönderin.",
      () => show("approved", 0),
    ],
    [
      "Defter özetine bak",
      "19 sayfalık taranmış defterin özeti hazır. Kabul edin ya da sayfa numarasıyla geri çevirin.",
      () => show("book", 4),
    ],
    [
      "Stajı onayla, aktar",
      "Son onaydan sonra danışman tablosuna gider.",
      () => show("accepted", 6),
    ],
    [
      "Soruları yanıtla",
      "Asistanın yanıtlarını doğrulayın, benzer soruları birlikte yanıtlayın.",
      () => nav("Sorular"),
    ],
    [
      "Öğrenci olarak bak",
      "Öğrencinin başvurusu, bildirimleri ve asistan.",
      student,
    ],
  ];
  return (
    <details className="tour" open>
      <summary>10 dakikada tüm süreç</summary>
      <ol>
        {steps.map(([title, text, go]) => (
          <li key={title}>
            <button className="link" onClick={go}>
              {title}
            </button>
            <small>{text}</small>
          </li>
        ))}
      </ol>
    </details>
  );
}
