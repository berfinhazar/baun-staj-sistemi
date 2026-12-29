import { useState } from "react";
import { ids as rules, labels, type Check } from "../lib/rules";
import knowledge from "../lib/knowledge.json";
import type { RecordRow } from "../lib/shared";
import { AuditList, localTime } from "./Workspace";
export type FileRow = {
  id: number;
  kind: string;
  ext: string;
  created: string | null;
};
export const fileNames: Record<string, string> = {
  Form: "EK-1 kabul formu",
  Excel: "EK-3 bilgi tablosu",
  "Ek-2": "EK-2 ücret formu",
  Onay: "İmzalı onay belgesi",
  Defter: "Staj defteri",
  Sicil: "Sicil fişi",
  Denetim: "Denetleme raporu",
};
const verdicts: Record<string, string> = {
  PASS: "Ön kontrol temiz",
  FAIL: "Düzeltme gerekiyor",
  EXCLUDED: "Kapsam dışı belge",
  NEEDS_HUMAN: "Komisyonun bakması gereken alanlar var",
};
// Karar için önemli olan maddeler. Doğru çıkanlar tam raporda kalır.
export function Findings({ r }: { r: RecordRow }) {
  if (!r.report) return null;
  const report = JSON.parse(r.report) as {
    checks: Check[];
    ek3?: string[];
    overall: string;
  };
  const list = report.checks.filter((c) => c.status !== "OK");
  return (
    <ul className="findings">
      {report.ek3?.map((t) => (
        <li key={t} className="FAIL">
          {t}
        </li>
      ))}
      {list
        .sort((a, b) => a.status.localeCompare(b.status))
        .map((c) => (
          <li key={c.id} className={c.status}>
            <b>
              {c.id}. {c.name}
            </b>{" "}
            {c.evidence.replace("Koşul sağlanmadı. ", "")}
          </li>
        ))}
      {!list.length && !report.ek3?.length && (
        <li className="OK">25 maddenin tamamı kurala uygun.</li>
      )}
    </ul>
  );
}
export function FilesAndHistory({ r }: { r: RecordRow }) {
  return (
    <>
      <ul className="fileList">
        {(JSON.parse(r.files) as FileRow[]).map((f) => (
          <li key={f.id}>
            <a target="_blank" href={"/api?file=" + f.id}>
              {fileNames[f.kind] || f.kind}
            </a>{" "}
            <small>
              {f.ext.toUpperCase()}
              {f.created && " · " + localTime(f.created)}
            </small>
          </li>
        ))}
      </ul>
      {(
        JSON.parse(r.history) as { at: string; message: string; who?: string }[]
      ).map((e, i) => (
        <p className="event" key={i}>
          <time>{localTime(e.at)}</time>
          {e.message}
          {e.who && <small> · {e.who}</small>}
        </p>
      ))}
    </>
  );
}
function Preview({ r }: { r: RecordRow }) {
  const form = (JSON.parse(r.files) as FileRow[]).find(
    (f) => f.kind === "Form",
  );
  if (!form) return null;
  return (
    <div>
      <a href={"/api?file=" + form.id} target="_blank">
        EK-1 belgesini yeni sekmede aç ↗
      </a>
      {form.ext === "pdf" && (
        <iframe title="EK-1 önizleme" src={"/api?file=" + form.id} />
      )}
      {["jpeg", "jpg"].includes(form.ext) && (
        <img width="100%" alt="EK-1" src={"/api?file=" + form.id} />
      )}
    </div>
  );
}
export function Audit({ r }: { r: RecordRow }) {
  const report = r.report ? JSON.parse(r.report) : null;
  if (!report) return <p>Bu başvurunun ön kontrol raporu yok.</p>;
  return (
    <section className="audit">
      <Preview r={r} />
      <div>
        <h4>{verdicts[report.overall] || "Denetim sonucu"}</h4>
        <p>
          {report.source} · Yükleme{" "}
          {String(report.uploaded).split("-").reverse().join(".")}
        </p>
        {report.extra && <p>{report.extra}</p>}
        {!!r.comparison?.length && (
          <p className="result">
            {["Uyumlu", "Farklı", "Uzlaşma yok", "Belirsiz"]
              .map(
                (x) =>
                  x + " " + r.comparison.filter((c) => c.result === x).length,
              )
              .join(" · ")}
          </p>
        )}
        <AuditList checks={report.checks} comparison={r.comparison} />
      </div>
    </section>
  );
}
export function Ballot({
  r,
  submit,
}: {
  r: RecordRow;
  submit: (e: React.FormEvent<HTMLFormElement>) => void;
}) {
  const [done, count] = useState(0);
  return (
    <section className="audit">
      <Preview r={r} />
      <form
        onSubmit={submit}
        onChange={(e) => {
          const form = new FormData(e.currentTarget);
          count(rules.filter((k) => !!form.get("v" + k)).length);
        }}
      >
        <h4>Bağımsız değerlendirme</h4>
        <p>
          Kaydettikten sonra kararlar kilitlenir. Diğer üye de bitirince
          karşılaştırma açılır.
        </p>
        <input type="hidden" name="file" value={r.file} />
        <div className="voteProgress" role="status">
          <b>
            {done} / {rules.length} karar
          </b>
          <progress max={rules.length} value={done} />
        </div>
        {rules.map((k) => (
          <label key={k}>
            <details>
              <summary>
                {k} · {labels[k]}
              </summary>
              <p>{knowledge.find((x) => x[2] === "EK-1 md. " + k)?.[1]}</p>
            </details>
            <select
              aria-label={k + " · " + labels[k]}
              name={"v" + k}
              required
              defaultValue=""
            >
              <option value="">Karar seçin</option>
              <option value="OK">Doğru</option>
              <option value="FAIL">Yanlış</option>
            </select>
          </label>
        ))}
        <button>25 kararı kaydet</button>
      </form>
    </section>
  );
}
