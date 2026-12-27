"use client";
import { useEffect, useState, type FormEvent } from "react";
import {
  templates,
  faq,
  stages,
  type View,
  type RecordRow,
} from "../lib/shared";
import { calendar, windowCheck, ids as rules, labels } from "../lib/rules";
import { catalog, documentURL } from "../lib/catalog";
import knowledge from "../lib/knowledge.json";
import { windows } from "../lib/rules";
import { Conversation, Documents } from "./Conversation";
import {
  Statistics,
  Inbox,
  Journey,
  Dates,
  AuditList,
  localTime,
} from "./Workspace";
import { Planner } from "./Planner";
import { Plan } from "./Plan";
import {
  Bell,
  ArrowRight,
  ArrowDown,
  Files,
  ClipboardList,
  MapPin,
  Search,
  MessageCircle,
  Download,
  FileText,
  Table2,
  LogIn,
} from "lucide-react";
const steps = [
  "Başvuru",
  "Kontrol",
  "Onay",
  "Sigorta",
  "Staj",
  "Defter",
  "Sicil fişi",
  "Tamamlanma",
];
const guidance: Record<RecordRow["status"], string> = {
  error:
    "Denetim raporunu incele. Belgeyi düzeltip tekrar gönder veya hatalı bir tespit varsa itiraz et.",
  review:
    "Komisyon başvurunu inceliyor. Kararı bildirimlerinden takip edebilirsin.",
  appeal: "İtirazın komisyona ulaştı. Değerlendirme sonucunu bekle.",
  revise:
    "Komisyonun düzeltme gerekçesini işlem geçmişinden oku ve belgelerini güncelle.",
  approved: "Komisyon başvurunu onayladı. Staj bürosuna iletilmesini bekle.",
  sent: "Başvurun staj bürosuna iletildi. Stajdan önce işe giriş bildirgeni kontrol et.",
  active:
    "Onay belgeni indir. Staj bitiminden sonraki gün defterini tek PDF olarak yükle.",
  book: "Defterin inceleniyor. Sicil fişini mühürlü zarfta komisyona teslim ettiğinden emin ol.",
  redo: "Komisyonun belirttiği sayfaları düzeltip defteri yeniden yükle.",
  accepted: "Defterin kabul edildi. Sicil fişinin teslim durumunu kontrol et.",
  finalized:
    "Komisyon stajını onayladı. Danışman listesine aktarım bekleniyor.",
  done: "Staj işlemlerin tamamlandı. Notunu OBS üzerinden takip edebilirsin.",
};
const date = (v: string) => v.split("-").reverse().join(".");
const tips = [
  "Formları doldur ve başlangıçtan en az 20 takvim günü önce yükle.",
  "Ön kontrol sonucunu incele. Gerekiyorsa düzeltme yap veya itiraz et.",
  "Komisyon kararını panelinden takip et.",
  "Stajdan önce e-Devlet üzerinden işe giriş bildirgeni kontrol et.",
  "20 iş gününü tamamla ve yaptığın çalışmaları günlük olarak kaydet.",
  "Staj bitiminden sonraki gün defterini tek PDF olarak yükle.",
  "İşverenin doldurduğu sicil fişini mühürlü zarfta komisyona elden ver.",
  "Komisyon onayından sonra not girişini danışmanın yapar.",
];
function upload(kind: string) {
  const accept =
    kind === "Excel"
      ? ".xlsx"
      : kind === "Defter"
        ? ".pdf"
        : ".pdf,.docx,.jpg,.jpeg";
  return (
    <label key={kind}>
      {kind === "Form"
        ? "EK-1 · Başvuru formu"
        : kind === "Excel"
          ? "EK-3 · Excel"
          : kind}{" "}
      · {accept}
      <input name={kind} type="file" required accept={accept} />
    </label>
  );
}
export default function Page() {
  const [v, set] = useState<View>({
    today: "",
    rows: [],
    questions: [],
    notes: [],
    address: "",
  });
  const [tab, go] = useState("Bilgi merkezi"),
    [chat, toggle] = useState(false),
    [msg, flash] = useState(""),
    [busy, wait] = useState(false);
  const [step, setStep] = useState<number | null>(null),
    [query, setQuery] = useState(""),
    [docSearch, setDocSearch] = useState("");
  const [category, setCategory] = useState(0);
  const docs = catalog.filter(
    (d) =>
      (!category ||
        [[], [0, 8, 9, 15, 12], [14, 10, 11], [16, 17]][category].includes(
          d.id,
        )) &&
      d.title
        .toLocaleLowerCase("tr")
        .replace(/[- ]/g, "")
        .includes(docSearch.toLocaleLowerCase("tr").replace(/[- ]/g, "")),
  );
  const [paid, pay] = useState(false),
    [edit, change] = useState<RecordRow>(),
    [filter, select] = useState(""),
    [day, when] = useState(""),
    [ids, choose] = useState<number[]>([]);
  const [search, find] = useState(""),
    [start, begin] = useState(""),
    [days, count] = useState(20);
  const admin = !!v.user?.admin,
    member = v.user?.admin === 2;
  const [sat, saturday] = useState(false);
  const finish = calendar(start, sat, days);
  const [opened, open] = useState(0);
  const [link, share] = useState("");

  const [channel, setChannel] = useState("");
  const [active, setActive] = useState("");
  const [demo, setDemo] = useState(false);
  const [example, chooseExample] = useState(0);
  async function refresh() {
    const res = await fetch("/api");
    if (!res.ok) throw Error();
    set(await res.json());
  }
  useEffect(() => {
    refresh().catch(() => flash("Verilere ulaşılamadı."));
  }, []);
  useEffect(() => {
    if (!v.user || busy) return;
    const t = setInterval(
      () => {
        if (!document.hidden) refresh().catch(() => {});
      },
      chat || tab === "Sorular" ? 3500 : 12000,
    );
    return () => clearInterval(t);
  }, [v.user?.name, busy, chat, tab]);
  const [thread, setThread] = useState<string | null>(null);
  const [votesDone, setVotesDone] = useState(0);
  const [afterLogin, setAfterLogin] = useState(false);
  function nav(t: string) {
    setThread(null);
    setAfterLogin(false);
    toggle(false);
    go(t);
    flash("");
    window.scrollTo(0, 0);
  }
  async function send(action: string, id = 0, data = new FormData()) {
    if (busy) return;
    setActive(action);
    wait(true);
    flash("");
    data.set("action", action);
    data.set("id", String(id));
    try {
      if (action === "apply" && data.get("demo")) {
        for (const [k, i] of [
          ["Form", example],
          ["Excel", 8],
        ] as const) {
          const blob = await (await fetch("/api?sample=" + i)).blob();
          data.set(k, blob, i === 8 ? "demo.xlsx" : "demo.pdf");
        }
      }
      const res = await fetch("/api", {
        method: "POST",
        headers: { "x-staj": "1" },
        body: data,
      });
      const out = await res.json();
      if (out.error) {
        flash(out.error);
        return;
      }
      if (action === "share") share(location.origin + "/danisman#" + out.token);
      else if (action === "revoke") share("");
      else if (action === "logout") {
        nav("Bilgi merkezi");
        change(undefined);

        choose([]);
        toggle(false);
        share("");

        setChannel("");
        open(0);
      } else if (
        ["login", "apply", "simulate", "sendOffice"].includes(action)
      ) {
        if (action === "login" && afterLogin) {
          const fresh = await fetch("/api").then((r) => r.json());
          set(fresh);
          if (fresh.user?.admin === 0) apply();
          else nav("Panel");
        } else nav("Panel");
        choose([]);
        select("");
        setQuery("");
        when("");
      } else if (!["seen", "seenAll"].includes(action))
        flash(
          action === "deleteRequest"
            ? "Silme talebiniz iletildi."
            : "İşlem kaydedildi.",
        );
      await refresh();
    } catch {
      flash("Bağlantı kurulamadı. Lütfen tekrar deneyin.");
    } finally {
      wait(false);
    }
  }
  function submit(action: string, id = 0) {
    return (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      void send(action, id, new FormData(e.currentTarget));
    };
  }
  function apply(row?: RecordRow) {
    setDemo(false);
    change(row);
    pay(!!row?.paid);
    nav("Başvuru");
  }
  const visibleRows = v.rows.filter(
    (r) =>
      !admin ||
      member ||
      ((!day || day === r.start) &&
        [r.name, r.no, r.company]
          .join(" ")
          .toLocaleLowerCase("tr")
          .includes(query.trim().toLocaleLowerCase("tr"))),
  );
  const rows = visibleRows.filter(
    (r) => !admin || member || !filter || r.status === filter,
  );
  const approved = rows.filter((r) => r.status === "approved").map((r) => r.id);
  function entry(r: RecordRow) {
    const s = r.status;
    const files = JSON.parse(r.files) as {
      id: number;
      kind: string;
      ext: string;
    }[];
    const form = files.find((f) => f.kind === "Form");
    const signed = files.find((f) => f.kind === "Onay");
    const report = r.report ? JSON.parse(r.report) : null;
    const summary = r.summary ? JSON.parse(r.summary) : null;
    const button = (action: string, title: string) => (
      <button onClick={() => send(action, r.id)}>{title}</button>
    );
    const file = (kind: string) => (
      <form onSubmit={submit(kind, r.id)}>
        {upload(kind)}
        <button>{kind} yükle</button>
      </form>
    );
    const decision = (yes: string, no: string) => (
      <div className="row">
        {button(yes, yes === "approve" ? "Onayla" : "Defteri kabul et")}
        <form className="row" onSubmit={submit(no, r.id)}>
          {no === "return" && (
            <label>
              PDF sayfaları
              <input name="pages" required placeholder="Örn. 2, 4-6" />
            </label>
          )}
          <input
            name="note"
            required
            aria-label="Düzeltme gerekçesi"
            placeholder="Düzeltme gerekçesi"
          />
          <button className="light">Düzeltme iste</button>
        </form>
      </div>
    );
    return (
      <article className="application" data-status={s} key={r.id}>
        <div className="row between">
          <h3>
            {admin && !member && s === "approved" && (
              <input
                type="checkbox"
                aria-label={r.name + " başvurusunu seç"}
                checked={ids.includes(r.id)}
                onChange={(e) =>
                  choose(
                    e.target.checked
                      ? [...ids, r.id]
                      : ids.filter((i) => i !== r.id),
                  )
                }
              />
            )}{" "}
            {admin ? r.name : r.company}
          </h3>
          <span>{stages[s]}</span>
        </div>
        {!admin && <Journey labels={steps} status={s} />}
        {!admin && (
          <div className="nextAction">
            <b>Sonraki adım</b>
            {s === "accepted" && r.received
              ? "Sicil fişin alındı. Komisyonun son onayını bekle."
              : guidance[s]}
          </div>
        )}
        <p>
          {admin && r.no + " · " + r.company + " · "}
          {date(r.start)} – {date(r.end)} · {r.paid ? "Ücretli" : "Ücretsiz"}
        </p>
        {r.originalRequest ? (
          <div className="warning">
            <b>Belge aslı bekleniyor</b>
            <p>{r.originalRequest}</p>
            {admin &&
              !member &&
              button("originalReceived", "Belge aslını teslim aldım")}
          </div>
        ) : (
          admin &&
          !member &&
          !["done", "finalized"].includes(s) && (
            <details>
              <summary>Belge aslı iste</summary>
              <form className="row" onSubmit={submit("requestOriginal", r.id)}>
                <input
                  name="note"
                  required
                  aria-label="Belge ve teslim bilgisi"
                  placeholder="Belge, gerekçe ve teslim yeri"
                />
                <button>Öğrenciye bildir</button>
              </form>
            </details>
          )
        )}
        {!admin && s === "redo" && (
          <p className="warning">
            {JSON.parse(r.history).find((x: { message: string }) =>
              x.message.includes("Düzeltilecek sayfalar"),
            )?.message || JSON.parse(r.history)[0]?.message}
          </p>
        )}
        {!admin && signed && (
          <a
            className="signedDownload"
            href={"/api?file=" + signed.id}
            download={"Staj-onay." + signed.ext}
          >
            <Download size={17} />
            Onay belgesini indir
          </a>
        )}
        <details>
          <summary>Belgeler ve işlem geçmişi</summary>
          <div className="row">
            {JSON.parse(r.files).map(
              (f: { id: number; kind: string; ext: string }) => (
                <a key={f.id} target="_blank" href={"/api?file=" + f.id}>
                  {f.kind} #{f.id} ↗
                </a>
              ),
            )}
          </div>
          {JSON.parse(r.history).map(
            (e: { at: string; message: string }, i: number) => (
              <p className="event" key={i}>
                <time>{localTime(e.at)}</time>
                {e.message}
              </p>
            ),
          )}
        </details>
        {form && (
          <>
            <button
              className="light"
              aria-expanded={opened === r.id}
              onClick={() => {
                setVotesDone(0);
                open(opened === r.id ? 0 : r.id);
              }}
            >
              {opened === r.id
                ? "İncelemeyi kapat"
                : admin && !r.voted
                  ? "Bağımsız denetim"
                  : "Denetim raporu"}{" "}
              · 25 madde
            </button>
            {opened === r.id && (
              <section className="audit">
                <div>
                  <a href={"/api?file=" + form.id} target="_blank">
                    EK-1 belgesini aç ↗
                  </a>
                  {form.ext === "pdf" && (
                    <iframe
                      title="EK-1 önizleme"
                      src={"/api?file=" + form.id}
                    />
                  )}
                  {["jpeg", "jpg"].includes(form.ext) && (
                    <img width="100%" alt="Form" src={"/api?file=" + form.id} />
                  )}
                </div>
                {admin && !r.voted ? (
                  <form
                    onSubmit={submit("vote", r.id)}
                    onChange={(e) => {
                      const form = new FormData(e.currentTarget);
                      setVotesDone(
                        rules.filter((k) => !!form.get("v" + k)).length,
                      );
                    }}
                  >
                    <h3>Bağımsız değerlendirme</h3>
                    <p>
                      Kaydettikten sonra kararlar kilitlenir. Diğer üye de
                      bitirince karşılaştırma açılır.
                    </p>
                    <input type="hidden" name="file" value={form.id} />
                    <div className="voteProgress" role="status">
                      <b>
                        {votesDone} / {rules.length} karar
                      </b>
                      <progress max={rules.length} value={votesDone} />
                    </div>
                    {rules.map((k) => (
                      <label key={k}>
                        <details>
                          <summary>
                            {k} · {labels[k]}
                          </summary>
                          <p>
                            {
                              knowledge.find(
                                (x) => x[2] === "EK-1 md. " + k,
                              )?.[1]
                            }
                          </p>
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
                ) : (
                  report && (
                    <div>
                      <h3>
                        {(
                          {
                            PASS: "Ön kontrol tamamlandı",
                            FAIL: "Düzeltme gerekiyor",
                            EXCLUDED: "Kapsam dışı belge",
                            NEEDS_HUMAN: "Komisyon incelemesi gerekli",
                          } as Record<string, string>
                        )[report.overall] || "Denetim sonucu"}
                      </h3>
                      <p>
                        {report.source} · {report.uploaded}
                      </p>
                      <p>{report.extra}</p>
                      {!!r.comparison?.length && (
                        <p className="result">
                          {["Uyumlu", "Farklı", "Uzlaşma yok", "Belirsiz"]
                            .map(
                              (x) =>
                                x +
                                " " +
                                r.comparison.filter((c) => c.result === x)
                                  .length,
                            )
                            .join(" · ")}
                        </p>
                      )}
                      <AuditList
                        checks={report.checks}
                        comparison={r.comparison}
                      />
                    </div>
                  )
                )}
              </section>
            )}
          </>
        )}
        {!admin && s === "error" && (
          <p className="warning">{JSON.parse(r.history)[0]?.message}</p>
        )}
        {member ? null : !admin ? (
          <>
            <div className="row">
              {s === "error" && button("appeal", "İtiraz et")}
              {["error", "revise"].includes(s) && (
                <button onClick={() => apply(r)}>
                  Düzelt ve yeniden gönder
                </button>
              )}
            </div>
            {s === "active" && (
              <p>
                Başlamadan önce e-Devlet üzerinden işe giriş bildirgenizi
                kontrol edin.
              </p>
            )}
            {["active", "redo"].includes(s) &&
              (r.end < v.today ? (
                file("Defter")
              ) : (
                <p>Defter yükleme staj bitiminden sonra açılır.</p>
              ))}
          </>
        ) : (
          <>
            {["review", "appeal"].includes(s) && decision("approve", "reject")}
            {s === "sent" && file("Onay")}
            {files.some((f) => f.kind === "Defter") && (
              <>
                <div className="row">
                  {button("summarize", "Defteri yerel modelle özetle")}
                  <button className="light" onClick={() => send("diary", r.id)}>
                    PDF’den günlük kayıtlarını çıkar
                  </button>
                </div>
                <small>
                  Metin içeren defterlerde numaralı günleri model olmadan da
                  inceleyebilirsin. Yeni sonuç, önceki görünümün yerini alır.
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
              </>
            )}
            {s === "book" && decision("accept", "return")}
            {["active", "book", "accepted", "redo"].includes(s) &&
              (r.received ? (
                <>
                  <p>Sicil fişi elden alındı. Tarama isteğe bağlıdır.</p>
                  {file("Sicil")}
                </>
              ) : (
                button("receive", "Mühürlü zarfı teslim aldım")
              ))}
            {s === "accepted" &&
              !!r.received &&
              button("finalize", "Stajı onayla")}
            {s === "finalized" &&
              button("transfer", "Danışman tablosuna aktar")}
          </>
        )}
      </article>
    );
  }
  return (
    <>
      <header>
        <a href="#icerik" className="skip">
          İçeriğe geç
        </a>
        <nav className={v.user ? "signed" : ""}>
          <button className="brand" onClick={() => nav("Bilgi merkezi")}>
            <img src="/baun.png" alt="" width={48} height={48} />
            <div>
              Balıkesir Üniversitesi
              <small>Bilgisayar Mühendisliği</small>
            </div>
          </button>
          <div className="row">
            {[
              "Bilgi merkezi",
              ...(member
                ? ["Panel"]
                : v.user
                  ? ["Panel", "Sorular", "Bildirimler", "Ayarlar"]
                  : []),
            ].map((t) => (
              <button
                key={t}
                aria-current={tab === t ? "page" : undefined}
                className={tab === t ? "current" : "link"}
                onClick={() => nav(t)}
              >
                {t === "Bildirimler" && <Bell size={16} aria-hidden />}
                {t === "Sorular"
                  ? admin
                    ? "Yazışmalar"
                    : "Sohbetler"
                  : t === "Bilgi merkezi"
                    ? "Staj merkezi"
                    : t}
                {t === "Bildirimler" && !!v.unread && (
                  <b className="unread">{v.unread}</b>
                )}
              </button>
            ))}
            {!v.user && tab === "Bilgi merkezi" && (
              <div className="quick">
                <a href="#evrak">Belgeler</a>
                <a href="#takvim">Takvim</a>
                <a href="#rehber">Süreç</a>
                <a href="#sss">SSS</a>
              </div>
            )}
            {v.user ? (
              <button className="light" onClick={() => send("logout")}>
                Çıkış
              </button>
            ) : (
              <button
                className="loginBtn"
                aria-label="Giriş yap ↗"
                onClick={() => nav("Giriş")}
              >
                <LogIn size={17} />
                Giriş yap
              </button>
            )}
          </div>
        </nav>
      </header>
      <main id="icerik" tabIndex={-1} aria-busy={busy}>
        {busy && (
          <aside role="status">
            {["summarize", "apply"].includes(active)
              ? "Belge işleniyor. Yerel model birkaç dakika sürebilir."
              : "İşlem sürüyor…"}
          </aside>
        )}
        {msg && (
          <aside role="alert">
            {msg}{" "}
            <button className="link" onClick={() => flash("")}>
              Kapat
            </button>
          </aside>
        )}
        {tab === "Bilgi merkezi" && (
          <>
            <section className="cover">
              <div className="campus">
                <div className="mast">
                  <small>Mühendislik Fakültesi</small>
                  <h1>Yaz stajı</h1>
                  <p>
                    20 iş gününü planla, belgelerini hazırla ve başvurunu tek
                    yerden takip et.
                  </p>
                  <div className="heroActions">
                    <button
                      onClick={() =>
                        v.user
                          ? admin
                            ? nav("Panel")
                            : apply()
                          : (nav("Giriş"), setAfterLogin(true))
                      }
                    >
                      {admin ? "Komisyon paneli" : "Başvuru yap"}{" "}
                      <ArrowRight size={18} />
                    </button>
                    <a href="#evrak">
                      Belgeleri indir <ArrowDown size={17} />
                    </a>
                  </div>
                </div>
                <div className="credit">
                  <MapPin size={14} /> Çağış Yerleşkesi, Balıkesir
                </div>
              </div>
              <Planner
                start={start}
                sat={sat}
                toggle={saturday}
                choose={(d) => {
                  begin(d);
                  count(20);
                }}
                today={v.today || "2027-01-01"}
              />
            </section>
            <div className="grid" id="evrak">
              <article>
                <div className="register">
                  <h2>
                    <Files aria-hidden />
                    Belge merkezi
                  </h2>
                  <label>
                    <Search size={17} />
                    <input
                      type="search"
                      aria-label="Belge ara"
                      placeholder="Belge ara"
                      value={docSearch}
                      onChange={(e) => setDocSearch(e.target.value)}
                    />
                  </label>
                </div>
                <div className="indexTabs">
                  {["Tümü", "Başvuru", "Staj sonu", "Kılavuzlar"].map(
                    (name, i) => (
                      <button
                        key={name}
                        aria-pressed={category === i}
                        onClick={() => {
                          setCategory(i);
                          setDocSearch("");
                        }}
                      >
                        {name}
                      </button>
                    ),
                  )}
                </div>
                {!docs.length && <p>Bu adla belge bulunamadı.</p>}
                {docs.map(({ id: i, title, file, date: updated, revision }) => {
                  const versions =
                      v.versions?.filter((x) => x.kind === i) || [],
                    latest = versions[0];
                  const ext = (
                    latest?.ext || file.split(".").pop()!
                  ).toUpperCase();
                  return (
                    <div key={i}>
                      <a className="doc" href={documentURL(i)} download>
                        {ext === "XLSX" ? (
                          <Table2 size={19} />
                        ) : (
                          <FileText size={19} />
                        )}
                        <div>{title}</div>
                        <small>
                          {ext} ·{" "}
                          {latest
                            ? "v" +
                              versions.length +
                              " · " +
                              date(latest.created.slice(0, 10))
                            : (revision ? "Rev. " + revision + " · " : "") +
                              updated}{" "}
                        </small>
                        <Download size={17} />
                      </a>
                      {admin && !member && (
                        <details>
                          <summary>Şablon yönetimi</summary>
                          {versions.slice(1).map((x) => (
                            <p key={x.id}>{x.created} · Geçersiz</p>
                          ))}
                          <form onSubmit={submit("version", i)}>
                            {upload(i === 8 ? "Excel" : "Şablon")}
                            <button>Yeni sürümü yayımla</button>
                          </form>
                        </details>
                      )}
                    </div>
                  );
                })}
                <p>
                  <a target="_blank" href="https://ceng.balikesir.edu.tr/staj">
                    Bölümün staj sayfası ↗
                  </a>{" "}
                  ·{" "}
                  <a
                    target="_blank"
                    href="https://kalite.balikesir.edu.tr/formlar"
                  >
                    Kalite formları ↗
                  </a>
                </p>
              </article>
              <div className="rightColumn">
                <section id="rehber" className="guide">
                  <h2>
                    <ClipboardList aria-hidden />
                    Staj süreci
                  </h2>
                  <div className="timeline">
                    {steps.map((label, i) => (
                      <div key={label}>
                        <button
                          aria-expanded={step === i}
                          onClick={() => setStep(step === i ? null : i)}
                        >
                          <small>0{i + 1}</small>
                          {label}
                          <b>{i === step ? "−" : "+"}</b>
                        </button>
                        {step === i && <p className="tip">{tips[i]}</p>}
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            </div>
            <article id="takvim">
              <h2>Tarih hesaplayıcı</h2>
              <p>
                Başlangıç günü dahil. Pazarlar ve takvimdeki tatiller sayılmaz.
              </p>
              <div className="calcFields">
                <label>
                  Başlangıç tarihi
                  <input
                    type="date"
                    value={start}
                    onChange={(e) => begin(e.target.value)}
                  />
                </label>
                <label>
                  İş günü
                  <input
                    type="number"
                    min="1"
                    max="365"
                    value={days || ""}
                    onChange={(e) => count(+e.target.value)}
                  />
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={sat}
                    onChange={(e) => saturday(e.target.checked)}
                  />{" "}
                  Cumartesi çalışıyorum
                </label>
              </div>
              <div className="result">
                Tahmini bitiş &nbsp; <b>{date(finish) || "—"}</b>
                {start && (
                  <p>
                    {finish
                      ? windowCheck(start, finish, sat).reason
                      : "2023–2027 arasında geçerli bir tarih seçin."}
                  </p>
                )}
              </div>
              {start && finish && <Plan start={start} end={finish} sat={sat} />}
              <details>
                <summary>Takvim ve tatiller</summary>
                {Object.entries(windows).map(([year, [from, to]]) => (
                  <p key={year}>
                    {year} · {date(from)} –{" "}
                    {to ? date(to) : "Güz başlangıcı bekleniyor"}
                  </p>
                ))}
                <p>
                  Pazar günleri, 15 Temmuz, 30 Ağustos ve Kurban Bayramı günleri
                  hesaptan düşülür. Cumartesi çalışması için formdaki seçimi ve
                  komisyon onayını dikkate alın.
                </p>
                <a
                  target="_blank"
                  href="https://oidb.balikesir.edu.tr/akademik-takvim"
                >
                  Akademik takvim ↗
                </a>
              </details>
            </article>
            <article>
              <h2>Yaz stajı rehberi</h2>
              <p>
                EK-1’i en az 20 takvim günü önce yükle. Staj 20 iş günü sürer.
                Onaydan sonra e-Devlet üzerinden işe girişini kontrol et. Staj
                sonunda defteri PDF olarak yükle ve sicil fişini mühürlü zarfla
                komisyona teslim et.
              </p>
              <div className="row">
                <a download href={documentURL(16)}>
                  Staj yönergesi ↓
                </a>
                <a download href={documentURL(17)}>
                  Staj el kitabı ↓
                </a>
                <a target="_blank" href="https://ceng.balikesir.edu.tr/staj">
                  Bölüm ve iletişim ↗
                </a>
              </div>
              <details>
                <summary>Veri işleme ve gizlilik</summary>
                <p>
                  Bu eğitim ortamına yalnızca kurgu belge yükleyin. Başvuru,
                  onay zamanı ve belgeler yerel veritabanında saklanır. Komisyon
                  evrakı inceler. İkinci üye EK-1’i görür. Model yerel çalışır.
                  E-posta ve Telegram tercihi yalnız bildirim uyarısı gönderir.
                  Büro gönderimi etkinleştirilirse seçili kayıtlar Excel’e
                  aktarılır. Ayarlardan silme talebi oluşturabilirsiniz.
                </p>
              </details>
            </article>
            <article>
              <h2 id="sss">Sıkça sorulan sorular</h2>
              <input
                aria-label="Sorularda ara"
                placeholder="Sorularda ara"
                value={search}
                onChange={(e) => find(e.target.value)}
              />
              {faq
                .filter(([q, a]) =>
                  (q + " " + a)
                    .toLocaleLowerCase("tr")
                    .includes(search.toLocaleLowerCase("tr")),
                )
                .map(([q, a]) => (
                  <details key={q}>
                    <summary>
                      <Documents text={q} />
                    </summary>
                    <p>
                      <Documents text={a} />
                    </p>
                  </details>
                ))}
            </article>
          </>
        )}
        {tab === "Giriş" && (
          <article className="narrow signIn">
            <h2>Giriş yap</h2>
            <p>Yerel demo · Yalnızca kurgu veri kullanın.</p>
            <form onSubmit={submit("login")}>
              <label>
                E-posta
                <input
                  type="email"
                  required
                  autoComplete="username"
                  name="email"
                  defaultValue="ogrenci1@example.test"
                />
              </label>
              <label>
                Parola
                <input
                  required
                  autoComplete="current-password"
                  type="password"
                  name="password"
                />
              </label>
              <button>Giriş yap</button>
            </form>
            <p>Örnek hesap seçerek giriş bilgilerini doldurabilirsin.</p>
            <div className="demoRoles">
              {[
                ["Öğrenci", "ogrenci1", "1"],
                ["Komisyon başkanı", "hoca", "hoca"],
                ["İkinci üye", "uye", "uye"],
              ].map(([role, account, password]) => (
                <button
                  type="button"
                  className="light"
                  key={account}
                  onClick={(e) => {
                    const form = e.currentTarget
                      .closest("article")!
                      .querySelector("form")!;
                    (
                      form.elements.namedItem("email") as HTMLInputElement
                    ).value = account + "@example.test";
                    (
                      form.elements.namedItem("password") as HTMLInputElement
                    ).value = "Demo-" + password;
                    form.querySelector("button")!.focus();
                  }}
                >
                  {role}
                </button>
              ))}
            </div>
          </article>
        )}
        {tab === "Panel" && (
          <>
            <div className="row between">
              <div className="dashboardTitle">
                <small>
                  {v.user?.name} ·{" "}
                  {member
                    ? "Komisyon üyesi"
                    : admin
                      ? "Komisyon başkanı"
                      : "Öğrenci"}
                </small>
                <h2>
                  {member
                    ? "Bağımsız denetim"
                    : admin
                      ? "Başvuru yönetimi"
                      : "Başvurularım"}
                </h2>
              </div>
              {!admin && (
                <button onClick={() => apply()}>+ Yeni başvuru</button>
              )}
            </div>
            {admin && !member && (
              <article className="filters">
                <div className="queue">
                  {[
                    ["", "Tüm kayıtlar"],
                    ["review", "İnceleme"],
                    ["appeal", "İtiraz"],
                    ["approved", "Onaylı"],
                    ["book", "Defter"],
                    ["finalized", "Aktarım"],
                  ].map(([k, label]) => (
                    <button
                      key={k}
                      aria-pressed={filter === k}
                      onClick={() => {
                        select(k);
                        choose([]);
                      }}
                    >
                      <b>
                        {visibleRows.filter((r) => !k || r.status === k).length}
                      </b>
                      {label}
                    </button>
                  ))}
                </div>
                <div className="row">
                  <input
                    type="search"
                    placeholder="Öğrenci, numara veya firma"
                    aria-label="Başvuru ara"
                    value={query}
                    onChange={(e) => {
                      setQuery(e.target.value);
                      choose([]);
                    }}
                  />
                  <select
                    aria-label="Başvuru durumu"
                    value={filter}
                    onChange={(e) => {
                      select(e.target.value);
                      choose([]);
                    }}
                  >
                    <option value="">Tüm durumlar</option>
                    {Object.entries(stages).map(([k, x]) => (
                      <option key={k} value={k}>
                        {x}
                      </option>
                    ))}
                  </select>
                  <label>
                    Başlangıç{" "}
                    <input
                      type="date"
                      value={day}
                      onChange={(e) => {
                        when(e.target.value);
                        choose([]);
                      }}
                    />
                  </label>
                  <a href="/api?export=done">Danışman tablosu ↓</a>
                </div>
                <details>
                  <summary>Danışman için salt okunur bağlantı</summary>
                  <p>
                    Bağlantı 24 saat geçerlidir. Yeni bağlantı oluşturunca
                    eskisi kapanır. Yalnızca yetkili danışmanla paylaşın.
                  </p>
                  <div className="row">
                    <button onClick={() => send("share")}>
                      Bağlantı oluştur
                    </button>
                    <button className="light" onClick={() => send("revoke")}>
                      Erişimi kapat
                    </button>
                  </div>
                  {link && (
                    <>
                      <input
                        value={link}
                        readOnly
                        onFocus={(e) => e.target.select()}
                      />
                      <a href={link} target="_blank">
                        Tabloyu aç ↗
                      </a>
                    </>
                  )}
                </details>
                <Statistics rows={rows} />
                <div className="row">
                  <button
                    className="light"
                    onClick={() => choose(ids.length ? [] : approved)}
                  >
                    {ids.length ? "Seçimi temizle" : "Onaylıları seç"}
                  </button>
                  {!!ids.length && (
                    <>
                      <a href={"/api?export=approved&ids=" + ids.join(",")}>
                        Excel indir ({ids.length})
                      </a>
                      <button
                        onClick={() => {
                          const f = new FormData();
                          ids.forEach((i) => f.append("selected", String(i)));
                          send(v.mail ? "sendOffice" : "simulate", 0, f);
                        }}
                      >
                        {v.mail
                          ? "Büroya e-posta gönder"
                          : "Büroya gönderimi simüle et"}
                      </button>
                    </>
                  )}
                </div>
                <p>
                  {v.mail
                    ? "Hedef · " + v.address
                    : "Demo modunda e-posta gönderilmez."}
                </p>
              </article>
            )}
            {rows.length ? (
              rows.map(entry)
            ) : (
              <article>
                {admin
                  ? "Seçtiğiniz ölçütlerde başvuru bulunamadı."
                  : "Henüz başvurun yok. Başlamak için yeni başvuru oluştur."}
                {admin && !member && (
                  <button
                    className="light"
                    onClick={() => {
                      select("");
                      setQuery("");
                      when("");
                      choose([]);
                    }}
                  >
                    Filtreleri temizle
                  </button>
                )}
              </article>
            )}
          </>
        )}
        {tab === "Başvuru" && (
          <article className="narrow applyForm">
            <h2>{edit ? "Başvuruyu düzelt" : "Yeni başvuru"}</h2>
            <form onSubmit={submit("apply", edit?.id)}>
              <label>
                Firma
                <input
                  name="company"
                  required
                  maxLength={100}
                  defaultValue={edit?.company}
                />
              </label>
              <Dates
                edit={edit}
                initial={start}
                include={sat}
                today={v.today}
              />
              <label>
                <input
                  name="paid"
                  type="checkbox"
                  checked={paid}
                  onChange={(e) => pay(e.target.checked)}
                />{" "}
                Ücretli staj
              </label>
              <h3>Gerekli belgeler · {paid ? 3 : 2}</h3>
              <p>
                Belgeler yerel demoda komisyon incelemesi için saklanır. Gerçek
                veri yüklemeyin. Ayarlardan silme talebi iletebilirsiniz. Dosya
                başına en çok 5 MB.
              </p>
              <label>
                <input name="read" required type="checkbox" /> Bilgilendirmeyi
                okudum.
              </label>
              <label>
                <input name="consent" required type="checkbox" /> Örnek
                verilerin işlenmesine izin veriyorum.
              </label>
              <label>
                <input
                  name="demo"
                  type="checkbox"
                  checked={demo}
                  onChange={(e) => setDemo(e.target.checked)}
                />{" "}
                Eğitim senaryosu · örnek okuma ve sabit teslim tarihi
              </label>
              {demo ? (
                <>
                  {" "}
                  <label>
                    Deneme belgesi
                    <select
                      value={example}
                      onChange={(e) => chooseExample(+e.target.value)}
                    >
                      {[0, 1, 2, 3, 4, 5, 6, 7, 12, 13].map((i) => (
                        <option key={i} value={i}>
                          {templates[i]}
                        </option>
                      ))}
                    </select>
                    Örnek EK-1 ve Excel otomatik eklenir. Bu testte yalnızca
                    örnek form değerlendirilir.
                  </label>
                  <div className="row">
                    <a download href={"/api?sample=" + example}>
                      Test formu ↓
                    </a>
                    <a download href="/api?sample=8">
                      Test Excel’i ↓
                    </a>
                    <a download href="/api?sample=10">
                      Test defteri ↓
                    </a>
                  </div>
                </>
              ) : (
                <>
                  <p>
                    <Documents
                      text={
                        paid
                          ? "EK-1, EK-3 Excel tablosu ve EK-2"
                          : "EK-1 ve EK-3 Excel tablosu"
                      }
                    />{" "}
                    dosyalarını indirip doldurun.
                  </p>
                  {upload("Form")}
                  {upload("Excel")}
                </>
              )}
              {paid && upload("Ek-2")}
              <button>Başvuruyu gönder</button>
            </form>
          </article>
        )}
        {tab === "Bildirimler" && (
          <Inbox
            v={v}
            mark={(id, all) => void send(all ? "seenAll" : "seen", id)}
            open={(id) => {
              nav("Sorular");
              setThread(id);
            }}
          />
        )}
        {tab === "Ayarlar" && (
          <article>
            <h2>Ayarlar</h2>
            {admin && (
              <form onSubmit={submit("address")}>
                <label>
                  Büro e-postası
                  <input
                    type="email"
                    required
                    name="address"
                    defaultValue={v.address}
                  />
                </label>
                <button>Kaydet</button>
              </form>
            )}
            <h3>Bildirim tercihi</h3>
            <form key={v.pref?.channel} onSubmit={submit("pref")}>
              <select
                name="channel"
                defaultValue={v.pref?.channel || "WEB"}
                onChange={(e) => setChannel(e.target.value)}
              >
                <option value="WEB">Uygulama içi</option>
                <option value="EMAIL" disabled={!v.mail}>
                  E-posta {v.mail ? "" : "· SMTP eksik"}
                </option>
                <option value="TELEGRAM" disabled={!v.bot}>
                  Telegram {v.bot ? "" : "· Bot eksik"}
                </option>
              </select>
              {(channel || v.pref?.channel) === "EMAIL" && (
                <input
                  type="email"
                  name="email"
                  defaultValue={v.pref?.email}
                  required
                />
              )}
              <button>Tercihi kaydet</button>
            </form>
            {v.pref?.code && (
              <p>
                Bota 10 dakika içinde şu mesajı gönderin{" "}
                <code>/start {v.pref.code}</code>{" "}
                <button onClick={() => send("link")}>Eşleştir</button>
              </p>
            )}
            <hr />
            <button className="light" onClick={() => send("deleteRequest")}>
              Veri silme talebi ilet
            </button>
          </article>
        )}
        {tab === "Sorular" && v.user && !member && (
          <Conversation
            initialThread={thread}
            key={v.user.name}
            v={v}
            refresh={refresh}
          />
        )}
        <footer>
          BAÜN · Bilgisayar Mühendisliği &nbsp; / &nbsp; Eğitim prototipi.
          Yalnızca örnek veri kullanın.
        </footer>
      </main>
      {!member && tab !== "Sorular" && (
        <>
          <div hidden={!chat}>
            <Conversation
              key={v.user?.name || "guest"}
              v={v}
              refresh={refresh}
              compact
              close={() => toggle(false)}
            />
          </div>
          <button
            aria-label={
              admin ? "Öğrenci yazışmaları" : chat ? "Kapat" : "Staj asistanı"
            }
            aria-expanded={admin ? undefined : chat}
            className="bubble"
            onClick={() => (admin ? nav("Sorular") : toggle(!chat))}
          >
            <MessageCircle size={21} />
            <span className="bubbleText">
              {admin
                ? "Öğrenci yazışmaları"
                : chat
                  ? "Kapat ×"
                  : "Staj asistanı"}
            </span>
          </button>
        </>
      )}
    </>
  );
}
