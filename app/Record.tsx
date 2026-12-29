import type { FormEvent, ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { advice, bookNote } from "../lib/rules";
import { stages, type RecordRow } from "../lib/shared";
import {
  Audit,
  Ballot,
  FilesAndHistory,
  Findings,
  type FileRow,
} from "./Audit";
const date = (v: string) => v.split("-").reverse().join(".");
export function Record({
  r,
  member,
  research,
  open,
  toggle,
  selected,
  select,
  send,
  submit,
  file,
}: {
  r: RecordRow;
  member: boolean;
  research: boolean;
  open: boolean;
  toggle: () => void;
  selected: boolean;
  select: (on: boolean) => void;
  send: (action: string, id?: number) => void;
  submit: (
    action: string,
    id?: number,
  ) => (e: FormEvent<HTMLFormElement>) => void;
  file: (kind: string, r: RecordRow) => ReactNode;
}) {
  const s = r.status;
  const files = JSON.parse(r.files) as FileRow[];
  const summary = r.summary ? JSON.parse(r.summary) : null;
  const button = (action: string, title: string, light = false) => (
    <button
      className={light ? "light" : undefined}
      onClick={() => send(action, r.id)}
    >
      {title}
    </button>
  );
  const vote = (member || research) && !r.voted;
  const a = r.audit;
  const flags = (a?.fail || 0) + (r.ek3?.length || 0);
  const decision = (yes: string, no: string) => (
    <div className="decide">
      {button(yes, yes === "approve" ? "Başvuruyu onayla" : "Defteri kabul et")}
      <form className="uploadLine" onSubmit={submit(no, r.id)}>
        {no === "return" && (
          <label className="short">
            PDF sayfaları
            <input name="pages" required placeholder="Örn. 2, 4-6" />
          </label>
        )}
        <label>
          Düzeltme gerekçesi
          <input
            name="note"
            required
            placeholder={
              no === "return"
                ? "Bu sayfaları neden kabul etmiyorsunuz?"
                : "Öğrenci neyi düzeltmeli?"
            }
          />
        </label>
        <button className="light">Düzeltme iste</button>
      </form>
    </div>
  );
  return (
    <article className="record" data-status={s} data-open={open}>
      <div className="recordHead">
        {!member && (
          <input
            type="checkbox"
            aria-label={r.name + " başvurusunu seç"}
            disabled={s !== "approved"}
            checked={selected}
            onChange={(e) => select(e.target.checked)}
          />
        )}
        <button
          className="recordToggle"
          aria-expanded={open}
          onClick={toggle}
          aria-label={r.name + " · " + r.company + " · " + stages[s]}
        >
          <div>
            <b>{r.name}</b>
            <small>{r.no}</small>
          </div>
          <div>{r.company}</div>
          <div>
            {date(r.start)} – {date(r.end)}
            <small>{r.paid ? "Ücretli" : "Ücretsiz"}</small>
          </div>
          <div>
            {a ? (
              <i
                className={
                  "chip " +
                  (flags || a.excluded ? "bad" : a.unsure ? "look" : "good")
                }
              >
                {a.excluded
                  ? "Kapsam dışı"
                  : flags
                    ? flags + " hata"
                    : a.unsure
                      ? a.unsure + " alan incelenecek"
                      : "Temiz"}
              </i>
            ) : (
              <i className="chip">{vote ? "Kararınız bekleniyor" : "—"}</i>
            )}
          </div>
          <div>
            <i className="chip state">{stages[s]}</i>
          </div>
          <ChevronDown size={18} aria-hidden />
        </button>
      </div>
      {open && (
        <div className="recordBody">
          {vote ? (
            <Ballot r={r} submit={submit("vote", r.id)} />
          ) : (
            <>
              {["review", "appeal"].includes(s) && a && (
                <>
                  <h4>Ön kontrolde öne çıkanlar</h4>
                  <Findings r={r} />
                  {advice(r.start, r.end).map((n) => (
                    <p className="hint" key={n}>
                      {n}
                    </p>
                  ))}
                </>
              )}
              <details>
                <summary>Denetim raporu ve EK-1 önizleme · 25 madde</summary>
                <Audit r={r} />
              </details>
            </>
          )}
          {!member && (
            <>
              {["review", "appeal"].includes(s) &&
                decision("approve", "reject")}
              {s === "approved" && (
                <p>
                  Büroya göndermek için bu kaydı ve diğer onaylı kayıtları
                  listeden seçin.
                </p>
              )}
              {s === "sent" && (
                <>
                  <h4>İmzalı onay belgesi</h4>
                  <p>
                    İmzaladığınız EK-1’i taratıp yükleyin. Öğrenciye bildirim
                    gider ve belgeyi firmasına gösterebilir.
                  </p>
                  {file("Onay", r)}
                </>
              )}
              {files.some((f) => f.kind === "Defter") && (
                <section>
                  <h4>Staj defteri</h4>
                  <p className="hint">
                    {bookNote(
                      r.end,
                      // İlk teslim esas alınır, düzeltme gecikme sayılmaz.
                      files
                        .filter((f) => f.kind === "Defter")
                        .map((f) => (f.created || "").slice(0, 10))
                        .sort()[0],
                    )}
                  </p>
                  <div className="row">
                    {button("summarize", "Yapay zekâ özeti çıkar")}
                    {button("diary", "Günlük kayıtlarını çıkar", true)}
                    <a
                      target="_blank"
                      href={
                        "/api?file=" +
                        files.find((f) => f.kind === "Defter")!.id
                      }
                    >
                      Defteri aç ↗
                    </a>
                  </div>
                  <small>
                    Özet kurum içi modelle üretilir. Günlük kayıtları, metin
                    içeren PDF’ten modelsiz alınır.
                  </small>
                  {summary && (
                    <div className="result">
                      <b>
                        {summary.source && (
                          <>
                            {summary.source}
                            <br />
                          </>
                        )}
                        {summary.pages} sayfa · {summary.coverage}
                      </b>
                      <ol>
                        {summary.notes.map((n: string, i: number) => (
                          <li key={i}>{n}</li>
                        ))}
                      </ol>
                      Kontrol notları ·{" "}
                      {summary.flags.join(" · ") ||
                        "Uyarı yok. Kaynak belgeyi doğrulayın."}
                    </div>
                  )}
                  {s === "book" && decision("accept", "return")}
                </section>
              )}
              {[
                "active",
                "book",
                "accepted",
                "redo",
                "finalized",
                "done",
              ].includes(s) && (
                <section>
                  <h4>Sicil fişi</h4>
                  {r.received ? (
                    <>
                      <p>
                        Zarf elden alındı. Taramasını yüklerseniz arşivde kalır.
                      </p>
                      {file("Sicil", r)}
                    </>
                  ) : (
                    button("receive", "Mühürlü zarfı teslim aldım")
                  )}
                </section>
              )}
              {s === "accepted" &&
                !!r.received &&
                button("finalize", "Stajı onayla")}
              {s === "finalized" &&
                button("transfer", "Danışman tablosuna aktar")}
              <div className="panels">
                <details>
                  <summary>Belgeler ve işlem geçmişi</summary>
                  <FilesAndHistory r={r} />
                </details>
                {r.originalRequest ? (
                  <div className="warning">
                    <b>Belge aslı bekleniyor</b>
                    <p>{r.originalRequest}</p>
                    {button("originalReceived", "Belge aslını teslim aldım")}
                  </div>
                ) : (
                  !["done", "finalized"].includes(s) && (
                    <details>
                      <summary>Belge aslı iste</summary>
                      <form
                        className="uploadLine"
                        onSubmit={submit("requestOriginal", r.id)}
                      >
                        <label>
                          Belge, gerekçe ve teslim yeri
                          <input name="note" required />
                        </label>
                        <button>Öğrenciye bildir</button>
                      </form>
                    </details>
                  )
                )}
              </div>
            </>
          )}
        </div>
      )}
    </article>
  );
}
