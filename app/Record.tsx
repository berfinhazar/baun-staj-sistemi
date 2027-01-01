import type { FormEvent, ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { bookNote } from "../lib/rules";
import type { Slip } from "../lib/slip";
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
  chair,
  research,
  open,
  toggle,
  selected,
  selectable,
  select,
  send,
  submit,
  file,
  today,
}: {
  r: RecordRow;
  member: boolean;
  today: string;
  chair: boolean;
  research: boolean;
  open: boolean;
  toggle: () => void;
  selected: boolean;
  selectable: boolean;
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
  const slip = r.slip ? (JSON.parse(r.slip) as Slip) : null;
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
  const incident = r.incidents?.find((x) => !x.result);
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
        {chair && (
          <input
            type="checkbox"
            aria-label={r.name + " başvurusunu seç"}
            disabled={!selectable}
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
            <small>
              {r.paid ? "Ücretli" : "Ücretsiz"}
              {!!r.abroad && " · Yurt dışı"}
            </small>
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
            {incident && <i className="chip bad">Usulsüzlük incelemesi</i>}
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
                </>
              )}
              {r.concerns?.map((n) => (
                <p className="hint" key={n}>
                  {n}
                </p>
              ))}
              {r.insured === 2 && r.end >= today && (
                <p className="hint">
                  Öğrenci işe giriş bildirgesini e-Devlet’te göremediğini
                  bildirdi. Staj bürosuna sorun.
                </p>
              )}
              {!r.verified && !["done", "finalized"].includes(s) && (
                <p className="hint">
                  Öğrencinin hesabı doğrulanmadı. Numarayı EK-1 ile
                  karşılaştırın
                  {chair
                    ? ", ardından Ayarlar’daki Hesaplar’dan doğrulayın"
                    : ""}
                  .
                </p>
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
              {["rejected", "objected"].includes(s) && r.outcome && (
                <section>
                  <h4>
                    {r.outcome.days
                      ? r.outcome.days +
                        " iş günü kabul, " +
                        (20 - r.outcome.days) +
                        " iş günü ret"
                      : "Stajın tamamı reddedildi"}
                  </h4>
                  <p>{r.outcome.reason}</p>
                  {r.outcome.objection && (
                    <p>
                      Öğrencinin itirazı ({date(r.outcome.objected!)}) ·{" "}
                      {r.outcome.objection}
                    </p>
                  )}
                  {r.outcome.answer && <p>Karar · {r.outcome.answer}</p>}
                  {s === "rejected" && !r.outcome.objected && (
                    <p className="hint">
                      Öğrenci {date(r.outcome.due)} gününe kadar itiraz
                      edebilir.
                    </p>
                  )}
                  {s === "objected" && (
                    <form
                      className="uploadLine"
                      onSubmit={(e) => {
                        const by = (e.nativeEvent as SubmitEvent)
                          .submitter as HTMLButtonElement;
                        submit(by.value, r.id)(e);
                      }}
                    >
                      <label>
                        Kararın gerekçesi
                        <input name="note" required />
                      </label>
                      <button value="objectionYes">İtirazı kabul et</button>
                      <button value="objectionNo" className="light">
                        İtirazı reddet
                      </button>
                    </form>
                  )}
                </section>
              )}
              {s === "approved" && !r.abroad && (
                <p>
                  {chair
                    ? "Büroya göndermek için bu kaydı ve diğer onaylı kayıtları listeden seçin."
                    : "Büroya gönderimi komisyon başkanı yapar."}
                </p>
              )}
              {(s === "sent" || (s === "approved" && !!r.abroad)) && (
                <>
                  <h4>İmzalı onay belgesi</h4>
                  <p>
                    İmzaladığınız EK-1’i taratıp yükleyin. Öğrenciye bildirim
                    gider ve belgeyi firmasına gösterebilir.
                    {!!r.abroad &&
                      " Yurt dışı stajında SGK girişi yapılmaz, kayıt staj bürosuna gönderilmez."}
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
                    {button("summarize", "Özet çıkar")}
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
                    Özet kurum içi modelle üretilir, model kapalıysa sayfalardan
                    alınır. Taranmış defter yerel OCR ile okunur ve bir dakikaya
                    kadar sürebilir.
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
                        Zarf elden alındı. Taramasını yüklerseniz notlar okunur
                        ve belge arşivde kalır. Öğrenci görmez.
                      </p>
                      {file("Sicil", r)}
                      {slip && (
                        <div className="result">
                          <b>{slip.source}</b>
                          {!!slip.grades.length && (
                            <dl className="grades">
                              {slip.grades.map((g) => (
                                <div key={g.name}>
                                  <dt>{g.name}</dt>
                                  <dd>
                                    {g.value ? g.value + " · " : ""}
                                    {g.label}
                                  </dd>
                                </div>
                              ))}
                            </dl>
                          )}
                          Kontrol notları ·{" "}
                          {slip.flags.join(" ") ||
                            "Numara ve tarihler başvuruyla aynı."}
                        </div>
                      )}
                    </>
                  ) : s === "active" ? (
                    <p>
                      Öğrenci defterini yükleyince teslim alınır. Defter teslim
                      edilmeden sicil fişi kabul edilmez.
                    </p>
                  ) : (
                    button("receive", "Mühürlü zarfı teslim aldım")
                  )}
                </section>
              )}
              {s === "accepted" &&
                !!r.received &&
                button("finalize", "Stajı onayla")}
              {!!r.inspections?.length && (
                <section>
                  <h4>Denetleme kurulu raporu</h4>
                  {r.inspections.map((x) => (
                    <p key={x.id} className={x.positive ? undefined : "hint"}>
                      <b>{x.positive ? "Olumlu" : "Olumsuz"}</b> · {date(x.day)}{" "}
                      · {x.inspector} · {x.note}
                    </p>
                  ))}
                </section>
              )}
              {["active", "book", "redo", "accepted", "objected"].includes(s) &&
                r.start <= today && (
                  <details>
                    <summary>Denetleme raporu ekle</summary>
                    <form
                      className="uploadLine"
                      onSubmit={submit("inspect", r.id)}
                    >
                      <label className="short">
                        Denetim günü
                        <input
                          name="day"
                          type="date"
                          required
                          min={r.start}
                          max={r.end < today ? r.end : today}
                        />
                      </label>
                      <label className="short">
                        Sonuç
                        <select name="result" required defaultValue="">
                          <option value="">Seçin</option>
                          <option value="yes">Olumlu</option>
                          <option value="no">Olumsuz</option>
                        </select>
                      </label>
                      <label>
                        Denetleyen
                        <input name="inspector" required maxLength={120} />
                      </label>
                      <label>
                        Açıklama
                        <input name="note" required maxLength={600} />
                      </label>
                      <label>
                        Taranmış rapor (isteğe bağlı)
                        <input
                          name="Denetim"
                          type="file"
                          accept=".pdf,.docx,.jpg,.jpeg"
                        />
                      </label>
                      <button>Raporu kaydet</button>
                    </form>
                    <small>
                      Öğrenci bu raporu görmez. Olumsuz rapor varken staj
                      onaylanamaz.
                    </small>
                  </details>
                )}
              {!!r.opinions?.length && (
                <section>
                  <h4>Öğretim elemanı görüşü</h4>
                  {r.opinions.map((x) => (
                    <p key={x.id}>
                      <b>{x.name}</b> · {date(x.at.slice(0, 10))} · {x.note}
                    </p>
                  ))}
                </section>
              )}
              {!["error", "revise", "done"].includes(s) && (
                <details>
                  <summary>Öğretim elemanı görüşü ekle</summary>
                  <form
                    className="uploadLine"
                    onSubmit={submit("opinion", r.id)}
                  >
                    <label className="short">
                      Görüş veren
                      <input name="name" required maxLength={120} />
                    </label>
                    <label>
                      Görüş
                      <input name="note" required maxLength={600} />
                    </label>
                    <label className="tick">
                      <input name="allowed" type="checkbox" required /> Bölüm
                      başkanı onayladı
                    </label>
                    <button>Görüşü kaydet</button>
                  </form>
                  <small>
                    Öğrenci bu görüşü görmez. Kararı komisyon verir (yönerge md.
                    7/f).
                  </small>
                </details>
              )}
              {!!r.incidents?.length && (
                <section>
                  <h4>Usulsüzlük kaydı</h4>
                  {r.incidents.map((x) => (
                    <p key={x.id} className={x.result ? undefined : "hint"}>
                      <b>{x.result ? "Kapandı" : "İnceleniyor"}</b> ·{" "}
                      {date(x.at.slice(0, 10))} · {x.reason}
                      {x.result && " · Sonuç: " + x.result}
                    </p>
                  ))}
                  {incident && (
                    <form
                      className="uploadLine"
                      onSubmit={submit("incidentClose", r.id)}
                    >
                      <label>
                        İncelemenin sonucu
                        <input name="note" required maxLength={600} />
                      </label>
                      <button>İncelemeyi kapat</button>
                    </form>
                  )}
                </section>
              )}
              {!incident && !["error", "revise"].includes(s) && (
                <details>
                  <summary>Usulsüzlük kaydı aç</summary>
                  <form
                    className="uploadLine"
                    onSubmit={submit("incident", r.id)}
                  >
                    <label>
                      Tahrifat veya usulsüzlük bulgusu
                      <input name="note" required maxLength={600} />
                    </label>
                    <button className="danger">Kaydı aç</button>
                  </form>
                  <small>
                    Öğrenci bu kaydı görmez. Kayıt kapanana kadar staj
                    onaylanamaz. Disiplin soruşturmasını fakülte açar (yönerge
                    md. 7/h).
                  </small>
                </details>
              )}
              {["book", "accepted"].includes(s) && (
                <details>
                  <summary>Stajı reddet veya bir bölümünü kabul et</summary>
                  <form
                    className="uploadLine"
                    onSubmit={submit("refuse", r.id)}
                  >
                    <label className="short">
                      Kabul edilen iş günü
                      <input
                        name="days"
                        type="number"
                        min={0}
                        max={19}
                        required
                        defaultValue={0}
                      />
                    </label>
                    <label>
                      Gerekçe
                      <input name="note" required />
                    </label>
                    <button className="danger">Kararı bildir</button>
                  </form>
                  <small>
                    Öğrenci sonucu görür ve beş iş günü içinde itiraz edebilir.
                  </small>
                </details>
              )}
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
                  !["done", "finalized", "rejected"].includes(s) && (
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
