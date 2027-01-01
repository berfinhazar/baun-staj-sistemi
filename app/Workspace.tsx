import { useState } from "react";
import {
  Bell,
  Check,
  CheckCheck,
  Clock3,
  MessageSquareText,
  CircleAlert,
  ArrowRight,
  CalendarDays,
} from "lucide-react";
import {
  calendar,
  uploadBy,
  windowCheck,
  type Check as Item,
} from "../lib/rules";
import type { Stage, View, RecordRow } from "../lib/shared";

export function localTime(at: string) {
  return new Date(at.replace(" ", "T") + "Z").toLocaleString("tr-TR", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Istanbul",
  });
}
export function Inbox({
  v,
  mark,
  open,
}: {
  v: View;
  mark: (id: number, all?: boolean) => void;
  open: (thread: string | null) => void;
}) {
  const [only, filter] = useState(false);
  const items = v.inbox || [],
    list = items.filter((n) => !only || !n.seen);
  return (
    <article className="inbox">
      <div className="row between">
        <h2>Bildirimler</h2>
        {!!v.unread && items.length > 0 && (
          <button className="light" onClick={() => mark(items[0].id, true)}>
            <CheckCheck size={17} /> Tümünü okundu işaretle
          </button>
        )}
      </div>
      <div className="indexTabs">
        <button aria-pressed={!only} onClick={() => filter(false)}>
          Tümü
        </button>
        <button aria-pressed={only} onClick={() => filter(true)}>
          Okunmamış ({v.unread || 0})
        </button>
      </div>
      {list.map((n) => (
        <section className="notice" key={n.id} data-new={!n.seen}>
          {n.thread ? <MessageSquareText /> : <Bell />}
          <div>
            <small>
              {n.seen ? "Okundu" : "Yeni"}{" "}
              {n.created && " · " + localTime(n.created)}{" "}
              {n.channel &&
                " · " +
                  n.channel +
                  " / " +
                  ({
                    pending: "Bekliyor",
                    sent: "Gönderildi",
                    failed: "Gönderilemedi",
                  }[n.state || ""] || n.state)}
            </small>
            <p>{n.message}</p>
            <div className="row">
              {(n.thread || /yanıt|soru/i.test(n.message)) && (
                <button
                  className="light"
                  onClick={() => {
                    if (!n.seen) mark(n.id);
                    open(n.thread);
                  }}
                >
                  Yazışmaları aç <ArrowRight size={15} />
                </button>
              )}
              {!n.seen && (
                <button className="link" onClick={() => mark(n.id)}>
                  Okundu işaretle
                </button>
              )}
            </div>
          </div>
        </section>
      ))}
      {!list.length && (
        <p>{only ? "Okunmamış bildirim yok." : "Henüz bildirim yok."}</p>
      )}
      {items.length === 100 && <small>Son 100 bildirim gösteriliyor.</small>}
    </article>
  );
}
export function Journey({
  status,
  labels,
}: {
  status: Stage;
  labels: string[];
}) {
  const current = {
    error: 1,
    review: 2,
    appeal: 2,
    revise: 1,
    approved: 3,
    sent: 3,
    active: 4,
    book: 5,
    redo: 5,
    accepted: 6,
    finalized: 7,
    done: 7,
    rejected: 6,
    objected: 6,
  }[status];
  return (
    <ol className="journey" aria-label="Başvuru aşamaları">
      {labels.map((name, i) => (
        <li
          key={name}
          aria-current={i === current ? "step" : undefined}
          data-complete={i < current}
        >
          <b>
            {i < current ? <Check size={15} aria-label="Tamamlandı" /> : i + 1}
          </b>
          {name}
        </li>
      ))}
    </ol>
  );
}
export function AuditList({
  checks,
  comparison,
}: {
  checks: Item[];
  comparison: RecordRow["comparison"];
}) {
  const [filter, pick] = useState("");
  const ids = new Map(comparison.map((c) => [c.id, c.result]));
  const label = { OK: "Doğru", FAIL: "Yanlış", UNCERTAIN: "İnceleme" };
  const options = [
    ["", "Tümü"],
    ["FAIL", "Yanlış"],
    ["UNCERTAIN", "İnceleme"],
    ["OK", "Doğru"],
    ...(comparison.length
      ? [
          ["Farklı", "Farklı"],
          ["Uzlaşma yok", "Uzlaşma yok"],
        ]
      : []),
  ];
  const matches = (c: Item, f: string) =>
    !f || c.status === f || ids.get(c.id) === f;
  const visible = checks.filter((c) => matches(c, filter));
  const agreed = comparison.filter((c) =>
    ["Farklı", "Uyumlu"].includes(c.result),
  );
  return (
    <>
      <div className="auditTabs">
        {options.map(([f, title]) => (
          <button
            key={f}
            type="button"
            aria-pressed={filter === f}
            onClick={() => pick(f)}
          >
            {title} · {checks.filter((c) => matches(c, f)).length}
          </button>
        ))}
      </div>
      {comparison.length > 0 && (
        <p>
          {agreed.length
            ? agreed.filter((c) => c.result === "Uyumlu").length +
              " / " +
              agreed.length +
              " karşılaştırılabilir kararda uyum."
            : "Karşılaştırılabilir karar yok."}{" "}
          Üyelerin uzlaşmadığı ve sistemin okuyamadığı maddeler orana dahil
          edilmez.
        </p>
      )}
      {visible.map((c) => (
        <div key={c.id} className={"check " + c.status}>
          <b>
            {c.id}. {c.name} · {label[c.status]}
          </b>
          <p>{c.evidence}</p>
          {ids.get(c.id) && <strong>{ids.get(c.id)}</strong>}
        </div>
      ))}
      {!visible.length && <p>Bu grupta madde yok.</p>}
    </>
  );
}
const show = (s: string) => s.split("-").reverse().join(".");
export function Dates({
  initial,
  edit,
  include,
  today,
}: {
  initial: string;
  edit?: RecordRow;
  include: boolean;
  today: string;
}) {
  const [sat, toggle] = useState(include),
    [start, begin] = useState(edit?.start || initial),
    [end, finish] = useState(edit?.end || calendar(initial, include));
  const deadline = start ? uploadBy(start) : "";
  const result = start && end ? windowCheck(start, end, sat) : null;
  return (
    <div className="dateBox">
      <div className="row">
        <label>
          Başlangıç
          <input
            required
            name="start"
            type="date"
            value={start}
            onChange={(e) => {
              const s = e.target.value;
              begin(s);
              finish(calendar(s, sat));
            }}
          />
        </label>
        <label>
          Bitiş
          <input
            required
            name="end"
            type="date"
            value={end}
            onChange={(e) => finish(e.target.value)}
          />
        </label>
      </div>
      <label>
        <input
          type="checkbox"
          checked={sat}
          onChange={(e) => {
            toggle(e.target.checked);
            finish(calendar(start, e.target.checked));
          }}
        />{" "}
        Cumartesi çalışıyorum
      </label>
      {start && new Date(start).getUTCDay() !== 1 && (
        <label>
          Neden pazartesi başlamıyorsun?
          <input
            name="why"
            required
            maxLength={300}
            placeholder="Örn. pazartesi resmî tatil"
          />
        </label>
      )}
      <div aria-live="polite">
        {start ? (
          <>
            <b>
              <CalendarDays size={17} /> EK-1 son yükleme günü ·{" "}
              {show(deadline)}
            </b>
            {deadline < today && (
              <p className="late">
                <CircleAlert size={17} /> Son yükleme günü geçti. Geç başvuru
                için komisyonla iletişime geç. Kabul garantisi yok.
              </p>
            )}
            <p>{result?.reason || "Bitiş tarihini formdaki gibi gir."}</p>
          </>
        ) : (
          <p>
            <Clock3 size={16} /> Başlangıç seçtiğinde 20 iş gününe göre bitişi
            hesaplarız.
          </p>
        )}
      </div>
    </div>
  );
}

import { ids, labels } from "../lib/rules";
export function Statistics({ rows }: { rows: RecordRow[] }) {
  const complete = rows.filter((r) => r.comparison.length > 0);
  const counts = ids.map((id) => {
    const values = complete.map(
      (r) => r.comparison.find((c) => c.id === id)?.result,
    );
    const n = (label: string) => values.filter((x) => x === label).length;
    return [
      id,
      labels[id],
      n("Uyumlu"),
      n("Farklı"),
      n("Uzlaşma yok"),
      n("Belirsiz"),
    ];
  });
  const headers = [
    "No",
    "Madde",
    "Uyumlu",
    "Farklı",
    "Uzlaşma yok",
    "Belirsiz",
  ];
  const csv = [headers, ...counts].map((line) => line.join(";")).join("\r\n");
  return (
    <details className="stats">
      <summary>EK-1 karşılaştırma raporu · {complete.length} belge</summary>
      <p>
        Mevcut filtrelerde her başvurunun son EK-1 sürümü esas alınır. İki
        üyenin de değerlendirdiği kapsam içi belgeler sayılır. Uzlaşma olmayan
        maddeler ve belirsiz sistem kararları ayrı gösterilir.
      </p>
      {complete.length > 0 ? (
        <>
          <a
            download="EK-1-karsilastirma.csv"
            href={
              "data:text/csv;charset=utf-8," +
              encodeURIComponent("\uFEFF" + csv)
            }
          >
            Madde sayımlarını indir · CSV
          </a>
          <div tabIndex={0} role="region" aria-label="Madde sayımları">
            <table>
              <thead>
                <tr>
                  {headers.map((x) => (
                    <th key={x}>{x}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {counts.map((line) => (
                  <tr key={line[0]}>
                    {line.map((v, i) => (
                      <td key={i}>{v}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <p>Henüz karşılaştırılabilecek belge yok.</p>
      )}
    </details>
  );
}
