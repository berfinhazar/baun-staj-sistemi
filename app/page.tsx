"use client";
import { useEffect, useState, type FormEvent } from "react";
import {
  templates,
  faq,
  official,
  stages,
  guidance,
  type View,
  type RecordRow,
} from "../lib/shared";
import { advice, bookNote, calendar, windowCheck } from "../lib/rules";
import { catalog, documentURL } from "../lib/catalog";
import { applyTerms, windows } from "../lib/rules";
import { Slips } from "./Slips";
import { Tour } from "./Tour";
import { Mailbox } from "./Mailbox";
import { Terms } from "./Terms";
import { Conversation, Documents } from "./Conversation";
import { Statistics, Inbox, Journey, Dates } from "./Workspace";
import { localTime } from "./Workspace";
import { Planner } from "./Planner";
import { Record as Row } from "./Record";
import { Audit, FilesAndHistory, Findings, type FileRow } from "./Audit";
import { Archive } from "./Archive";
import {
  Accounts,
  ChangePassword,
  MyData,
  Notice,
  Retention,
  SignIn,
  DemoBar,
  visit,
  type Reply,
} from "./Account";
import { Guide, KeyDates } from "./Guide";
import { Devices } from "./Devices";
import { Plan } from "./Plan";
import {
  Bell,
  ArrowRight,
  ArrowDown,
  Files,
  MapPin,
  Search,
  MessageCircle,
  Download,
  FileText,
  Table2,
  LogIn,
  CalendarClock,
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
const date = (v: string) => v.split("-").reverse().join(".");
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
  const [query, setQuery] = useState(""),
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
  const [free, setFree] = useState(false);
  const [paid, pay] = useState(false),
    [edit, change] = useState<RecordRow>(),
    [filter, select] = useState(""),
    [day, when] = useState(""),
    [ids, choose] = useState<number[]>([]);
  const [search, find] = useState(""),
    [start, begin] = useState(""),
    [days, count] = useState(20);
  const admin = !!v.user?.admin,
    member = v.user?.admin === 2 && !v.lead,
    chair = v.user?.admin === 1;
  const [sat, saturday] = useState(false);
  const finish = calendar(start, sat, days);
  const [opened, open] = useState(0),
    [limit, more] = useState(50);
  const [link, share] = useState("");

  const [active, setActive] = useState("");
  const [demo, setDemo] = useState(false);
  const [example, chooseExample] = useState(0);
  async function refresh() {
    const res = await fetch("/api");
    if (!res.ok) throw Error();
    const data: View = await res.json();
    applyTerms(data.terms || []);
    set(data);
    return data;
  }
  useEffect(() => {
    refresh()
      .then((data) => {
        // Gerçek sitedeki demo düğmesi buraya seçilen hesapla gelir.
        const role = { "#hoca": "chair", "#ogrenci": "student" }[location.hash];
        if (!data.guest || !role) return;
        history.replaceState(null, "", location.pathname);
        void visit(send, role);
      })
      .catch(() => flash("Verilere ulaşılamadı."));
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
  // Başarı bildirimi kendiliğinden kapanır, hata iletisi kalır.
  useEffect(() => {
    if (msg !== "İşlem kaydedildi.") return;
    const t = setTimeout(() => flash(""), 5000);
    return () => clearTimeout(t);
  }, [msg]);
  const [thread, setThread] = useState<string | null>(null);
  const [afterLogin, setAfterLogin] = useState(false);
  function nav(t: string) {
    setThread(null);
    setAfterLogin(false);
    toggle(false);
    go(t);
    flash("");
    window.scrollTo(0, 0);
  }
  async function send(
    action: string,
    id = 0,
    data = new FormData(),
  ): Promise<Reply> {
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
        return out;
      }
      if (action === "share") share(location.origin + "/danisman#" + out.token);
      else if (action === "revoke") share("");
      else if (action === "logout") {
        nav("Bilgi merkezi");
        change(undefined);

        choose([]);
        toggle(false);
        share("");

        open(0);
      } else if (
        !out.verify &&
        [
          "login",
          "visit",
          "chairLogin",
          "demoReset",
          "register",
          "setup",
          "verify",
          "reset",
          "apply",
          "simulate",
          "sendOffice",
        ].includes(action)
      ) {
        if (tab === "Giriş" && afterLogin) {
          const fresh = await fetch("/api").then((r) => r.json());
          applyTerms(fresh.terms || []);
          set(fresh);
          if (fresh.user?.admin === 0) apply();
          else nav("Panel");
        } else nav("Panel");
        choose([]);
        select("");
        setQuery("");
        when("");
      } else if (action === "deleteRequest" && !out.message) {
        nav("Bilgi merkezi");
        flash("Hesabınız ve verileriniz silindi.");
      } else if (out.verify || ["forgot", "resend"].includes(action))
        flash(
          "Kayıtlı adrese kod gönderildi. Gelmezse Spam klasörüne de bakın.",
        );
      else if (!out.password && !["seen", "seenAll"].includes(action))
        flash(out.message || "İşlem kaydedildi.");
      await refresh();
      return out;
    } catch {
      flash("Bağlantı kurulamadı. Lütfen tekrar deneyin.");
    } finally {
      wait(false);
    }
  }
  // Aynı işlemi seçilen kayıtlara sırayla uygular. Olmayanı adıyla bildirir.
  async function each(action: string) {
    if (busy) return;
    wait(true);
    flash("");
    const failed: string[] = [];
    for (const id of ids) {
      const f = new FormData();
      f.set("action", action);
      f.set("id", String(id));
      const out = await fetch("/api", {
        method: "POST",
        headers: { "x-staj": "1" },
        body: f,
      })
        .then((r) => r.json())
        .catch(() => ({ error: "Bağlantı kurulamadı." }));
      if (out.error)
        failed.push(v.rows.find((r) => r.id === id)?.name + " · " + out.error);
    }
    await refresh().catch(() => {});
    const n = ids.length - failed.length;
    choose([]);
    wait(false);
    flash(
      n + " kayıt işlendi." + (failed.length ? " " + failed.join(" ") : ""),
    );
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
  // Komisyonun işlem yapacağı kayıtlar listenin başında durur.
  const urgency = (r: RecordRow) =>
    [
      "appeal",
      "objected",
      "review",
      "book",
      "accepted",
      "finalized",
      "approved",
    ]
      .reverse()
      .indexOf(r.status);
  const rows = visibleRows.filter(
    (r) => !admin || member || !filter || r.status === filter,
  );
  if (admin && !member && !filter)
    rows.sort((a, b) => urgency(b) - urgency(a) || b.id - a.id);
  // Örnek büro adresine e-posta çıkmaz.
  const mails = v.mail && !!v.address && !v.address.endsWith(".test");
  // Üç toplu iş var: büroya gönderme, stajı onaylama ve danışmana aktarma.
  const batch = (r: RecordRow) =>
    r.incidents?.some((x) => !x.result)
      ? ""
      : r.status === "approved" && !r.abroad
        ? "approved"
        : r.status === "accepted" && r.received && !r.originalRequest
          ? "accepted"
          : r.status === "finalized"
            ? "finalized"
            : "";
  const chosen = v.rows.find((r) => r.id === ids[0]);
  const job =
    (chosen && batch(chosen)) ||
    (["accepted", "finalized"].includes(filter) ? filter : "approved");
  const batchRows = rows.filter((r) => batch(r) === job).map((r) => r.id);
  const file = (kind: string, r: RecordRow) => (
    <form className="uploadLine" onSubmit={submit(kind, r.id)}>
      {upload(kind)}
      <button>{kind === "Defter" ? "Defteri yükle" : kind + " yükle"}</button>
    </form>
  );
  const selectAll =
    job === "accepted"
      ? "Son onayı bekleyenleri seç"
      : job === "finalized"
        ? "Aktarım bekleyenleri seç"
        : "Onaylıları seç";
  function entry(r: RecordRow) {
    const s = r.status;
    const files = JSON.parse(r.files) as FileRow[];
    const signed = files.find((f) => f.kind === "Onay");
    const history = JSON.parse(r.history) as { at: string; message: string }[];
    return (
      <article className="application" data-status={s} key={r.id}>
        <div className="row between">
          <div>
            <h3>{r.company}</h3>
            <p className="meta">
              {date(r.start)} – {date(r.end)} ·{" "}
              {r.paid ? "Ücretli" : "Ücretsiz"}
              {!!r.abroad && " · Yurt dışı"}
            </p>
          </div>
          <span>{stages[s]}</span>
        </div>
        <Journey labels={steps} status={s} />
        <div className="nextAction">
          <b>Sonraki adım</b>
          {s === "accepted" && r.received
            ? "Sicil fişin alındı. Komisyonun son onayını bekle."
            : s === "approved" && r.abroad
              ? "Komisyon başvurunu onayladı. İmzalı onay belgesi yüklenince bildirim alırsın. Yurt dışı stajında sigortanı kendin yaptırırsın."
              : s === "active" && r.abroad
                ? "Onay belgeni indir. Stajdan önce sigortanı yaptır. Staj bitiminden sonraki gün defterini tek PDF olarak yükle."
                : guidance[s]}
          {s === "error" && <Findings r={r} />}
          {s === "redo" && (
            <p>
              {history.find((x) => x.message.includes("Düzeltilecek sayfalar"))
                ?.message || history[0]?.message}
            </p>
          )}
          {s === "revise" && <p>{history[0]?.message}</p>}
          <div className="row">
            {["error", "revise"].includes(s) && (
              <button onClick={() => apply(r)}>Düzelt ve yeniden gönder</button>
            )}
            {s === "error" && (
              <button className="light" onClick={() => send("appeal", r.id)}>
                İtiraz et, belgem doğru
              </button>
            )}
            {["error", "revise", "review"].includes(s) && (
              <details className="withdraw">
                <summary>Başvuruyu geri çek</summary>
                <p>
                  Başvurun ve belgelerin silinir. Komisyon incelemeye başladıysa
                  geri çekilemez.
                </p>
                <button
                  className="danger"
                  onClick={() => send("withdraw", r.id)}
                >
                  Geri çek ve sil
                </button>
              </details>
            )}
            {signed && (
              <a
                className="signedDownload"
                href={"/api?file=" + signed.id}
                download={"Staj-onay." + signed.ext}
              >
                <Download size={17} />
                Onay belgesini indir
              </a>
            )}
          </div>
          {["active", "redo"].includes(s) &&
            (r.end < v.today ? (
              <>
                <p className="hint">{bookNote(r.end, v.today)}</p>
                {file("Defter", r)}
              </>
            ) : (
              <>
                {!r.abroad &&
                  (r.insured === 1 ? (
                    <p className="good">
                      İşe giriş bildirgeni gördüğünü bildirdin.
                    </p>
                  ) : (
                    <div className="insurance">
                      <p>
                        {r.insured === 2
                          ? "Bildirgenin görünmediği komisyona iletildi. Görünmeden staja başlama."
                          : "Başlamadan önce e-Devlet’te SGK işe giriş bildirgene bak. Görünmeden staja başlama."}
                      </p>
                      <div className="row">
                        <button onClick={() => send("insured", r.id)}>
                          Bildirgemi gördüm
                        </button>
                        {r.insured !== 2 && (
                          <button
                            className="light"
                            onClick={() => send("uninsured", r.id)}
                          >
                            Görünmüyor, komisyona bildir
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                <p>
                  Defter yükleme {date(r.end)} tarihinden sonraki gün açılır.
                </p>
              </>
            ))}
        </div>
        {["rejected", "objected"].includes(s) && r.outcome && (
          <div className="warning">
            <b>
              {r.outcome.days
                ? r.outcome.days +
                  " iş günü kabul edildi, " +
                  (20 - r.outcome.days) +
                  " iş günü reddedildi"
                : "Stajın tamamı reddedildi"}
            </b>
            <p>{r.outcome.reason}</p>
            {r.outcome.objection && <p>İtirazın · {r.outcome.objection}</p>}
            {r.outcome.answer && (
              <p>İtiraz kabul edilmedi · {r.outcome.answer}</p>
            )}
            {s === "rejected" &&
              !r.outcome.objected &&
              (v.today <= r.outcome.due ? (
                <form className="uploadLine" onSubmit={submit("object", r.id)}>
                  <label>
                    İtiraz gerekçen · son gün {date(r.outcome.due)}
                    <input name="note" required maxLength={600} />
                  </label>
                  <button>İtiraz et</button>
                  <small>
                    Yönergeye göre itiraz dilekçesi bölüm başkanlığına verilir.
                    Buradaki kayıt komisyonu haberdar eder, dilekçeni de ilet.
                  </small>
                </form>
              ) : (
                <p>İtiraz süresi {date(r.outcome.due)} tarihinde doldu.</p>
              ))}
            {s === "rejected" && (
              <p>Kabul edilmeyen günler için yeni bir başvuru açman gerekir.</p>
            )}
          </div>
        )}
        {r.originalRequest && (
          <div className="warning">
            <b>Belge aslı bekleniyor</b>
            <p>{r.originalRequest}</p>
          </div>
        )}
        <div className="panels">
          <details>
            <summary>Denetim raporu · 25 madde</summary>
            <Audit r={r} />
          </details>
          <details>
            <summary>Belgeler ve işlem geçmişi</summary>
            <FilesAndHistory r={r} />
          </details>
        </div>
      </article>
    );
  }
  return (
    <>
      {v.guest && <DemoBar v={v} send={send} />}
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
              ...(member || v.user?.must
                ? ["Panel", "Ayarlar"]
                : v.user
                  ? [
                      "Panel",
                      ...(admin ? ["Arşiv"] : []),
                      ...(!admin || chair ? ["Sorular"] : []),
                      "Bildirimler",
                      "Ayarlar",
                    ]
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
              ? "Belge bu sunucuda okunuyor ve denetleniyor. Biraz sürebilir."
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
                      {chair && (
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
                <KeyDates today={v.today || "2027-01-01"} />
              </div>
            </div>
            <Guide row={admin ? undefined : v.rows[0]} />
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
                {start &&
                  finish &&
                  advice(start, finish).map((n) => (
                    <p className="hint" key={n}>
                      {n}
                    </p>
                  ))}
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
                  hesaptan düşülür. Cumartesi, iş yeri çalışıyorsa ve formda
                  seçildiyse sayılır.
                </p>
                <a
                  target="_blank"
                  href="https://oidb.balikesir.edu.tr/akademik-takvim"
                >
                  Akademik takvim ↗
                </a>
              </details>
            </article>
            <article className="faq">
              <h2 id="sss">Sıkça sorulan sorular</h2>
              <input
                aria-label="Sorularda ara"
                placeholder="Sorularda ara"
                value={search}
                onChange={(e) => find(e.target.value)}
              />
              {!search && (
                <h3>
                  Bölümün yanıtladığı 8 soru{" "}
                  <a target="_blank" href="https://staj.civa.gen.tr/bilgi">
                    Kaynak ↗
                  </a>
                </h3>
              )}
              <div className="faqList">
                {(search ? [...official, ...faq] : official)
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
              </div>
              {!search && (
                <>
                  <h3>Sistemin kullanımı</h3>
                  <div className="faqList">
                    {faq.map(([q, a]) => (
                      <details key={q}>
                        <summary>
                          <Documents text={q} />
                        </summary>
                        <p>
                          <Documents text={a} />
                        </p>
                      </details>
                    ))}
                  </div>
                </>
              )}
            </article>
            <details className="privacy">
              <summary>Veri işleme ve gizlilik</summary>
              <Notice demo={v.demo} cloud={!!v.chatModel} />
            </details>
          </>
        )}
        {tab === "Giriş" && (
          <SignIn key={String(!!v.setup)} v={v} send={send} />
        )}
        {!!v.user?.must && ["Panel", "Ayarlar"].includes(tab) && (
          <ChangePassword must send={send} />
        )}
        {tab === "Panel" && !v.user?.must && (
          <>
            <div className="row between">
              <div className="dashboardTitle">
                <small>
                  {v.user?.name} ·{" "}
                  {chair
                    ? v.user?.tech
                      ? "Teknik yönetici"
                      : "Komisyon başkanı"
                    : admin
                      ? "Komisyon üyesi"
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
            {chair && (v.guest || (v.live && !!v.samples)) && (
              <Tour
                show={(k, id) => {
                  select(k);
                  choose([]);
                  open(id);
                  setTimeout(
                    () =>
                      document
                        .querySelector(".records")
                        ?.scrollIntoView({ behavior: "smooth" }),
                    60,
                  );
                }}
                nav={nav}
                student={() =>
                  v.guest
                    ? void visit(send, "student")
                    : void (window.location.href = v.demoUrl + "/#ogrenci")
                }
              />
            )}
            {admin &&
              v.results?.map((x) => (
                <p
                  key={x.due}
                  className={"deadline" + (x.due < v.today ? " late" : "")}
                >
                  <CalendarClock size={18} aria-hidden />
                  <div>
                    <b>{x.n} stajın sonucu bekliyor.</b> Son açıklama günü{" "}
                    {date(x.due)}
                    {x.due < v.today ? " idi" : ""} (yönerge md. 7/ğ).
                  </div>
                </p>
              ))}
            {admin && !member && (
              <article className="filters">
                <div className="queue">
                  {[
                    ["", "Tüm kayıtlar"],
                    ["review", "İnceleme"],
                    ["appeal", "İtiraz"],
                    ["objected", "Sonuç itirazı"],
                    ["approved", "Onaylı"],
                    ["book", "Defter"],
                    ["accepted", "Son onay"],
                    ["finalized", "Aktarım"],
                    ["done", "Tamamlanan"],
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
                </div>
                <div className="panels">
                  <details hidden={!chair}>
                    <summary>Danışman tablosu ve paylaşım bağlantısı</summary>
                    <p>
                      <a href="/api?export=done">Danışman tablosunu indir ↓</a>
                    </p>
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
                  {v.research && <Statistics rows={rows} />}
                </div>
              </article>
            )}
            {rows.length ? (
              admin ? (
                <div className="records">
                  <div className="recordHead listHead">
                    {chair && (
                      <input
                        type="checkbox"
                        aria-label={selectAll}
                        title={selectAll}
                        disabled={!batchRows.length}
                        checked={
                          !!batchRows.length && ids.length === batchRows.length
                        }
                        onChange={(e) =>
                          choose(e.target.checked ? batchRows : [])
                        }
                      />
                    )}
                    <div className="recordToggle">
                      <small>Öğrenci</small>
                      <small>Firma</small>
                      <small>Staj tarihleri</small>
                      <small>Ön kontrol</small>
                      <small>Durum</small>
                    </div>
                  </div>
                  {rows.slice(0, limit).map((r) => (
                    <Row
                      key={r.id}
                      r={r}
                      member={member}
                      chair={chair}
                      today={v.today}
                      research={!!v.research}
                      open={opened === r.id}
                      toggle={() => open(opened === r.id ? 0 : r.id)}
                      selected={ids.includes(r.id)}
                      selectable={
                        !!batch(r) && (!ids.length || batch(r) === job)
                      }
                      select={(on) =>
                        choose(
                          on ? [...ids, r.id] : ids.filter((i) => i !== r.id),
                        )
                      }
                      send={send}
                      submit={submit}
                      file={file}
                    />
                  ))}
                  {rows.length > limit && (
                    <button className="light" onClick={() => more(limit + 50)}>
                      {rows.length - limit} kayıt daha göster
                    </button>
                  )}
                  {!!ids.length && (
                    <div
                      className="bulkBar"
                      role="region"
                      aria-label="Toplu işlem"
                    >
                      <b>{ids.length} öğrenci seçildi</b>
                      {job !== "approved" ? (
                        <>
                          <small>
                            {job === "accepted"
                              ? "Defteri kabul edildi, sicil fişi teslim alındı."
                              : "Staj onaylandı, danışman tablosu bekliyor."}
                          </small>
                          <button
                            onClick={() =>
                              each(job === "accepted" ? "finalize" : "transfer")
                            }
                          >
                            {job === "accepted"
                              ? "Stajları onayla"
                              : "Danışman tablosuna aktar"}
                          </button>
                        </>
                      ) : (
                        <>
                          <small>
                            {mails
                              ? "Alıcı: " + v.address
                              : v.mail
                                ? "Büro adresi girilmemiş. Ayarlar → Staj bürosu bölümüne yazınca Excel e-postayla gider."
                                : v.demo
                                  ? "Demo modunda e-posta gönderilmez."
                                  : "E-posta kapalı. Excel’i büroya kendiniz iletin."}
                          </small>
                          <a href={"/api?export=approved&ids=" + ids.join(",")}>
                            <Download size={16} /> EK-3 Excel’i indir
                          </a>
                          <button
                            onClick={() => {
                              const f = new FormData();
                              ids.forEach((i) =>
                                f.append("selected", String(i)),
                              );
                              send(mails ? "sendOffice" : "simulate", 0, f);
                            }}
                          >
                            {mails
                              ? "Staj bürosuna gönder"
                              : v.demo
                                ? "Büroya gönderimi simüle et"
                                : "Büroya ilettim, kaydet"}
                          </button>
                        </>
                      )}
                      <button className="light" onClick={() => choose([])}>
                        Vazgeç
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                rows.map(entry)
              )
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
              {paid && (
                <label>
                  <input
                    name="noEk2"
                    type="checkbox"
                    checked={free}
                    onChange={(e) => setFree(e.target.checked)}
                  />{" "}
                  İş yeri kamu kurumu ya da devlet katkısı istemiyor, EK-2
                  gerekmiyor
                </label>
              )}
              <label>
                <input
                  name="abroad"
                  type="checkbox"
                  defaultChecked={!!edit?.abroad}
                />{" "}
                Yurt dışında yapacağım
              </label>
              <h3>Gerekli belgeler · {paid && !free ? 3 : 2}</h3>
              {v.demo && (
                <label>
                  <input
                    name="demo"
                    type="checkbox"
                    checked={demo}
                    onChange={(e) => setDemo(e.target.checked)}
                  />{" "}
                  Eğitim senaryosu · örnek okuma ve sabit teslim tarihi
                </label>
              )}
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
                        paid && !free
                          ? "EK-1, EK-3 Excel tablosu ve EK-2"
                          : "EK-1 ve EK-3 Excel tablosu"
                      }
                    />{" "}
                    dosyalarını indirip doldurun.
                  </p>
                  {upload("Form")}
                  {upload("Excel")}
                  <details hidden={!v.demo}>
                    <summary>Denemek için sentetik belgeler</summary>
                    <p>
                      Öğrenci 1 hesabı, 05.07.2027 – 02.08.2027 tarihleri ve
                      ücretsiz staj için hazırlandı.
                    </p>
                    <div className="row">
                      <a download href="/api?sample=tarama">
                        Taranmış EK-1 ↓
                      </a>
                      <a download href="/api?sample=imzasiz">
                        Öğrenci imzası eksik EK-1 ↓
                      </a>
                      <a download href="/api?sample=ek3">
                        Doldurulmuş EK-3 ↓
                      </a>
                      <a download href="/api?sample=defter">
                        Taranmış defter ↓
                      </a>
                      <a download href="/api?sample=sicil">
                        Taranmış sicil fişi ↓
                      </a>
                    </div>
                  </details>
                </>
              )}
              {paid && !free && upload("Ek-2")}
              <p>
                {v.demo && "Yalnızca kurgu belge yükleyin. "}
                Belgeler bu sunucuda şifreli saklanır, yalnız komisyon görür.
                Dosya başına en çok 5 MB.
              </p>
              <details>
                <summary>Aydınlatma metni</summary>
                <Notice demo={v.demo} cloud={!!v.chatModel} />
              </details>
              <label>
                <input name="read" required type="checkbox" /> Aydınlatma
                metnini okudum.
              </label>
              <label>
                <input name="consent" required type="checkbox" /> Bilgilerin
                doğru, belgelerin bana ait olduğunu beyan ederim.
              </label>
              <button>Başvuruyu gönder</button>
            </form>
          </article>
        )}
        {tab === "Arşiv" && admin && !member && (
          <>
            <div className="dashboardTitle">
              <h2>Belge arşivi</h2>
            </div>
            <Slips
              rows={v.rows}
              refresh={async () => void (await refresh().catch(() => {}))}
            />
            <Archive rows={v.rows} />
          </>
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
        {tab === "Ayarlar" && !v.user?.must && (
          <div className="settings">
            <div className="dashboardTitle">
              <h2>Ayarlar</h2>
            </div>
            {!member && <Devices v={v} send={send} submit={submit} />}
            {!v.guest && !v.user?.coded && (
              <ChangePassword must={false} send={send} />
            )}
            {chair && (
              <>
                {!v.guest && <Mailbox v={v} send={send} />}
                <Terms submit={submit} />
                <Accounts v={v} send={send} />
                <Retention v={v} send={send} submit={submit} />
                <article>
                  <h3>Staj bürosu</h3>
                  <p>
                    Onaylanan başvuruların EK-3 tablosu bu adrese gönderilir.
                  </p>
                  <form className="uploadLine" onSubmit={submit("address")}>
                    <label>
                      E-posta adresi
                      <input
                        type="email"
                        required
                        name="address"
                        defaultValue={
                          v.address.endsWith(".test") && !v.demo
                            ? ""
                            : v.address
                        }
                      />
                    </label>
                    <button>Kaydet</button>
                  </form>
                </article>
                <article>
                  <h3>Geçmiş soru arşivi</h3>
                  <p>
                    “Soru” ve “cevap” sütunları olan bir XLSX, CSV veya JSON
                    dosyası yükleyin. Asistan benzer sorularda bu cevapları
                    kullanır. Aynı soru tekrar yüklenirse cevabı güncellenir.
                    Dosyada öğrenci adı veya numarası bırakmayın.
                  </p>
                  <form className="uploadLine" onSubmit={submit("importQA")}>
                    <label>
                      Arşiv dosyası
                      <input
                        name="Arşiv"
                        type="file"
                        required
                        accept=".xlsx,.csv,.json"
                      />
                    </label>
                    <button>İçe aktar</button>
                  </form>
                </article>
                <article>
                  <h3>Araştırma modu</h3>
                  <p>
                    Açıkken iki komisyon üyesi EK-1’i birbirinden ve sistemden
                    bağımsız değerlendirir. Ön kontrol sonucu, kararınızı
                    kaydedene kadar gizlenir. Günlük işlerde kapalı tutun.
                  </p>
                  <button
                    className="light"
                    aria-pressed={!!v.research}
                    onClick={() => {
                      const f = new FormData();
                      f.set("on", v.research ? "" : "on");
                      send("research", 0, f);
                    }}
                  >
                    {v.research
                      ? "Araştırma modunu kapat"
                      : "Araştırma modunu aç"}
                  </button>
                </article>
              </>
            )}
            {!!v.access?.length && (
              <article>
                <h3>Belge erişim kaydı</h3>
                <p>Komisyonun açtığı öğrenci belgelerinin son 50 kaydı.</p>
                <details>
                  <summary>Kayıtları göster</summary>
                  {v.access.map((a, i) => (
                    <p className="event" key={i}>
                      <time>{localTime(a.at)}</time>
                      {[a.who, a.what, a.student].filter(Boolean).join(" · ")}
                    </p>
                  ))}
                </details>
              </article>
            )}
            {!admin && <MyData v={v} send={send} />}
          </div>
        )}
        {tab === "Sorular" && v.user && !member && (
          <Conversation
            initialThread={thread}
            key={v.user.name}
            v={v}
            refresh={async () => void (await refresh())}
          />
        )}
        <footer>
          BAÜN · Bilgisayar Mühendisliği
          {v.live
            ? " / Ders projesidir, üniversitenin resmî sitesi değildir. Gerçek kimlik bilgisi ve belge yüklemeyin."
            : v.demo && " / Eğitim ortamı. Yalnızca örnek veri kullanın."}
        </footer>
      </main>
      {!admin && !v.user?.must && tab !== "Sorular" && (
        <>
          <div hidden={!chat}>
            <Conversation
              key={v.user?.name || "guest"}
              v={v}
              refresh={async () => void (await refresh())}
              compact
              close={() => toggle(false)}
            />
          </div>
          <button
            aria-label={chat ? "Kapat" : "Staj asistanı"}
            aria-expanded={chat}
            className="bubble"
            onClick={() => toggle(!chat)}
          >
            <MessageCircle size={21} />
            <span className="bubbleText">
              {chat ? "Kapat ×" : "Staj asistanı"}
            </span>
          </button>
        </>
      )}
    </>
  );
}
