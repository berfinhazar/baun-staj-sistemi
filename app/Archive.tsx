import { useState } from "react";
import type { RecordRow } from "../lib/shared";
import { fileNames, type FileRow } from "./Audit";
import { localTime } from "./Workspace";
// Defter, sicil fişi ve diğer evrakı yıllar sonra da bulmak için tek liste.
export function Archive({ rows }: { rows: RecordRow[] }) {
  const [query, find] = useState(""),
    [kind, pick] = useState(""),
    [year, choose] = useState(""),
    [limit, more] = useState(60);
  const all = rows.flatMap((r) =>
    (JSON.parse(r.files) as FileRow[]).map((f) => ({ ...f, r })),
  );
  const years = [...new Set(rows.map((r) => r.start.slice(0, 4)))]
    .sort()
    .reverse();
  const text = query.trim().toLocaleLowerCase("tr");
  const list = all.filter(
    (f) =>
      (!kind || f.kind === kind) &&
      (!year || f.r.start.startsWith(year)) &&
      [f.r.name, f.r.no, f.r.company]
        .join(" ")
        .toLocaleLowerCase("tr")
        .includes(text),
  );
  return (
    <>
      <div className="dashboardTitle">
        <h2>Belge arşivi</h2>
      </div>
      <article className="archive">
        <div className="row tools">
          <input
            type="search"
            aria-label="Arşivde ara"
            placeholder="Öğrenci, numara veya firma"
            value={query}
            onChange={(e) => find(e.target.value)}
          />
          <select
            aria-label="Belge türü"
            value={kind}
            onChange={(e) => pick(e.target.value)}
          >
            <option value="">Tüm belgeler</option>
            {Object.entries(fileNames).map(([k, title]) => (
              <option key={k} value={k}>
                {title} ({all.filter((f) => f.kind === k).length})
              </option>
            ))}
          </select>
          <select
            aria-label="Staj yılı"
            value={year}
            onChange={(e) => choose(e.target.value)}
          >
            <option value="">Tüm yıllar</option>
            {years.map((y) => (
              <option key={y}>{y}</option>
            ))}
          </select>
          <small role="status">{list.length} belge</small>
        </div>
        <div
          className="tableWrap"
          tabIndex={0}
          role="region"
          aria-label="Belgeler"
        >
          <table>
            <thead>
              <tr>
                <th>Öğrenci</th>
                <th>Firma</th>
                <th>Belge</th>
                <th>Yüklenme</th>
              </tr>
            </thead>
            <tbody>
              {list.slice(0, limit).map((f) => (
                <tr key={f.id}>
                  <td>
                    {f.r.name}
                    <small>{f.r.no}</small>
                  </td>
                  <td>{f.r.company}</td>
                  <td>
                    <a target="_blank" href={"/api?file=" + f.id}>
                      {fileNames[f.kind] || f.kind}
                    </a>
                  </td>
                  <td>{f.created ? localTime(f.created) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!list.length && <p>Bu ölçütlerde belge yok.</p>}
        {list.length > limit && (
          <button className="light" onClick={() => more(limit + 60)}>
            Daha fazla göster
          </button>
        )}
      </article>
    </>
  );
}
