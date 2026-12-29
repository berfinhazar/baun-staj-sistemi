import { useState, type FormEvent } from "react";
import { bookDue, resultsDue, term, windows } from "../lib/rules";
const show = (s: string) => s.split("-").reverse().join(".");
// Başkan yeni yılın takvimini kod değişmeden girer.
export function Terms({
  submit,
}: {
  submit: (
    action: string,
    id?: number,
  ) => (e: FormEvent<HTMLFormElement>) => void;
}) {
  const years = Object.keys(windows).map(Number);
  const waiting = years.find((y) => !windows[y][1]);
  const [year, pick] = useState(waiting || Math.max(...years));
  const t = term(year);
  const day = (name: keyof typeof t, label: string, required = false) => (
    <label className="short">
      {label}
      <input
        type="date"
        name={name}
        defaultValue={String(t[name])}
        required={required}
      />
    </label>
  );
  const due = t.fall ? bookDue(year + "-08-01") : "",
    results = resultsDue(year + "-08-01");
  return (
    <article className="wide">
      <h3>Akademik takvim</h3>
      <p>
        Öğrenci İşleri yeni takvimi yayımlayınca tarihleri buraya yazın.
        Planlayıcı, ön kontrol, defter son günü ve asistan bu tarihleri
        kullanır.
      </p>
      <form key={JSON.stringify(t)} onSubmit={submit("term")}>
        <label className="short">
          Yaz dönemi
          <select
            name="year"
            value={year}
            onChange={(e) => pick(Number(e.target.value))}
          >
            {[...years, Math.max(...years) + 1].map((y) => (
              <option key={y} value={y}>
                {y}
                {!windows[y] ? " · yeni" : !windows[y][1] ? " · eksik" : ""}
              </option>
            ))}
          </select>
        </label>
        <div className="termGrid">
          {day("open", "Staj en erken", true)}
          {day("fall", "Güz yarıyılı başlangıcı")}
          {day("feast0", "Kurban Bayramı ilk gün", true)}
          {day("feast1", "Kurban Bayramı son gün", true)}
          {day("school0", "Yaz okulu ilk gün")}
          {day("school1", "Yaz okulu sınavları son gün")}
          {day("book", "Defter son günü (ilan edildiyse)")}
          {day("exam", "Güz yarıyıl sonu sınavları")}
        </div>
        {t.fall && (
          <p className="hint">
            {year} yazı için defter son günü {show(due)}
            {results && ", sonuçların en geç açıklanacağı gün " + show(results)}
            .
          </p>
        )}
        <button>Takvimi kaydet</button>
      </form>
    </article>
  );
}
