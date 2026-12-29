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
  // Her staj tek satırda, belgeleri yeniden eskiye durur.
  const byApp = new Map<number, typeof list>();
  for (const f of list) byApp.set(f.r.id, [...(byApp.get(f.r.id) || []), f]);
  const groups = [...byApp];
  return (
    <>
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
          <small role="status">
            {groups.length} staj · {list.length} belge
          </small>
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
                <th>Belgeler</th>
              </tr>
            </thead>
            <tbody>
              {groups.slice(0, limit).map(([id, docs]) => (
                <tr key={id}>
                  <td>
                    {docs[0].r.name}
                    <small>{docs[0].r.no}</small>
                  </td>
                  <td>
                    {docs[0].r.company}
                    <small>
                      {docs[0].r.start.split("-").reverse().join(".")} –{" "}
                      {docs[0].r.end.split("-").reverse().join(".")}
                    </small>
                  </td>
                  <td>
                    <ul className="docs">
                      {docs.map((f, i) => (
                        <li key={f.id}>
                          <a target="_blank" href={"/api?file=" + f.id}>
                            {fileNames[f.kind] || f.kind}
                          </a>
                          <small>
                            {f.created ? localTime(f.created) : "—"}
                            {docs.findIndex((x) => x.kind === f.kind) < i &&
                              " · eski sürüm"}
                          </small>
                        </li>
                      ))}
                    </ul>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!list.length && <p>Bu ölçütlerde belge yok.</p>}
        {groups.length > limit && (
          <button className="light" onClick={() => more(limit + 60)}>
            Daha fazla göster
          </button>
        )}
      </article>
    </>
  );
}
