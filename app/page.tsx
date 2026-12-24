"use client";
import { useEffect, useState, type FormEvent } from "react";
import {
  templates,
  faq,
  stages,
  type View,
  type RecordRow,
} from "../lib/shared";
import {
  calendar,
  windowCheck,
  ids as rules,
  labels,
  type Check,
} from "../lib/rules";
import { catalog, documentURL } from "../lib/catalog";
import knowledge from "../lib/knowledge.json";
import { windows } from "../lib/rules";
import { Conversation, Documents } from "./Conversation";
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
function Art() {
  return (
    <svg className="art" viewBox="0 0 360 275" aria-hidden>
      <circle
        cx="180"
        cy="137"
        r="127"
        stroke="#ffffff30"
        fill="none"
        strokeDasharray="4 6"
      />
      <circle cx="180" cy="137" r="103" fill="#ffffff0b" />
      <g transform="rotate(-13 160 140)">
        <rect x="92" y="45" width="151" height="194" rx="12" fill="#eebb6b" />
      </g>
      <g transform="rotate(9 180 140)">
        <rect x="110" y="32" width="156" height="201" fill="#fffdf4" rx="11" />
        <rect x="152" y="24" width="72" height="23" rx="7" fill="#8bdec1" />
        <path
          d="M134 77h62M134 92h95M134 127h107M134 145h87M134 163h100M134 181h75"
          stroke="#a8cfc2"
          strokeWidth="6"
          strokeLinecap="round"
        />
        <path
          d="M134 77h62"
          stroke="#105746"
          strokeWidth="7"
          strokeLinecap="round"
        />
      </g>
      <circle cx="255" cy="200" r="40" fill="#98edc2" />
      <path
        d="m238 201 11 11 23-25"
        stroke="#124c40"
        strokeWidth="8"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <path
        d="M45 55v28M31 69h28M300 92v18M291 101h18"
        stroke="#edc577"
        strokeWidth="4"
        strokeLinecap="round"
      />
    </svg>
  );
}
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
  function nav(t: string) {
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
        nav("Panel");
        choose([]);
        select("");
        when("");
      } else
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
  const rows = v.rows.filter(
    (r) => (!filter || r.status === filter) && (!day || r.start === day),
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
          <input name="note" required placeholder="Düzeltme gerekçesi" />
          <button className="light">Düzeltme iste</button>
        </form>
      </div>
    );
    return (
      <article key={r.id}>
        <div className="row between">
          <h3>
            {admin && !member && s === "approved" && (
              <input
                type="checkbox"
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
        <p>
          {admin && r.no + " · " + r.company + " · "}
          {date(r.start)} – {date(r.end)} · {r.paid ? "Ücretli" : "Ücretsiz"}
        </p>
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
              <p key={i}>
                {e.at} UTC · {e.message}
              </p>
            ),
          )}
        </details>
        {form && (
          <>
            <button
              className="light"
              onClick={() => open(opened === r.id ? 0 : r.id)}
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
                  <form onSubmit={submit("vote", r.id)}>
                    <h3>Bağımsız değerlendirme</h3>
                    <p>
                      Kaydettikten sonra kararlar kilitlenir. Diğer üye de
                      bitirince karşılaştırma açılır.
                    </p>
                    <input type="hidden" name="file" value={form.id} />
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
                        <select name={"v" + k} required defaultValue="">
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
                      <h3>{report.overall}</h3>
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
                      {report.checks.map((c: Check) => (
                        <div key={c.id} className={"check " + c.status}>
                          <b>
                            {c.id}. {c.name} ·{" "}
                            {c.status === "OK"
                              ? "Doğru"
                              : c.status === "FAIL"
                                ? "Yanlış"
                                : "İnceleme"}
                          </b>
                          <p>{c.evidence}</p>
                          {r.comparison?.find((x) => x.id === c.id)?.result}
                        </div>
                      ))}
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
                {button("summarize", "Defteri yerel modelle özetle")}
                {summary && (
                  <div className="result">
                    <b>
                      {summary.pages} sayfa · {summary.coverage}
                    </b>
                    <ol>
                      {summary.notes.map((n: string, i: number) => (
                        <li key={i}>{n}</li>
                      ))}
                    </ol>
                    Modelin inceleme önerileri ·{" "}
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
              button("transfer", "Stajı onayla ve aktar")}
          </>
        )}
      </article>
    );
  }
  return (
    <>
      <header>
        <nav>
          <strong onClick={() => nav("Bilgi merkezi")}>
            <b>⎘</b> Staj Merkezi
          </strong>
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
                className={tab === t ? "current" : "link"}
                onClick={() => nav(t)}
              >
                {t === "Sorular" ? (admin ? "Yazışmalar" : "Sohbetler") : t}
              </button>
            ))}
            {v.user ? (
              <button className="light" onClick={() => send("logout")}>
                Çıkış
              </button>
            ) : (
              <button onClick={() => nav("Giriş")}>Giriş yap ↗</button>
            )}
          </div>
        </nav>
      </header>
      <main aria-busy={busy}>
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
            <section className="hero">
              <div>
                <small>BAÜN &nbsp; / &nbsp; BİLGİSAYAR MÜHENDİSLİĞİ</small>
                <h1>
                  Yaz stajın
                  <br />
                  tek yerde.
                </h1>
                <p>
                  Belgelerini hazırla, başvurunu gönder ve komisyonun kararını
                  buradan takip et.
                </p>
                <div className="row">
                  <button
                    onClick={() =>
                      v.user ? (admin ? nav("Panel") : apply()) : nav("Giriş")
                    }
                  >
                    {admin ? "Komisyon paneli" : "Başvuru yap"} →
                  </button>
                  <a href="#evrak">Belgeleri incele ↓</a>
                </div>
              </div>
              <Art />
            </section>
            <h2>Stajın 8 adımı</h2>
            <section className="steps">
              {steps.map((s, i) => (
                <div key={s}>
                  <b>{i + 1}</b>
                  {s}
                </div>
              ))}
            </section>
            <div className="grid" id="evrak">
              <article>
                <h2>Belge merkezi</h2>
                <p>
                  Ücretsiz staj için EK-1 ve EK-3 gerekir. Ücretli stajda ayrıca
                  EK-2 yükleyin.
                </p>
                {catalog.map(
                  ({ id: i, title, file, date: updated, revision }) => {
                    const versions =
                        v.versions?.filter((x) => x.kind === i) || [],
                      latest = versions[0];
                    const ext = (
                      latest?.ext || file.split(".").pop()!
                    ).toUpperCase();
                    return (
                      <div key={i}>
                        <a className="doc" href={documentURL(i)} download>
                          {title}
                          <small>
                            {ext} ·{" "}
                            {latest
                              ? "v" +
                                versions.length +
                                " · " +
                                date(latest.created.slice(0, 10))
                              : (revision ? "Rev. " + revision + " · " : "") +
                                updated}{" "}
                            ↓
                          </small>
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
                  },
                )}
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
              <article>
                <h2>Tarih hesaplayıcı</h2>
                <p>
                  Başlangıç günü dahil. Pazarlar ve takvimdeki tatiller
                  sayılmaz.
                </p>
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
                <details>
                  <summary>Takvim ve tatiller</summary>
                  {Object.entries(windows).map(([year, [from, to]]) => (
                    <p key={year}>
                      {year} · {date(from)} –{" "}
                      {to ? date(to) : "Güz başlangıcı bekleniyor"}
                    </p>
                  ))}
                  <p>
                    Pazar günleri, 15 Temmuz, 30 Ağustos ve Kurban Bayramı
                    günleri hesaptan düşülür. Cumartesi çalışması için formdaki
                    seçimi ve komisyon onayını dikkate alın.
                  </p>
                  <a
                    target="_blank"
                    href="https://oidb.balikesir.edu.tr/akademik-takvim"
                  >
                    Akademik takvim ↗
                  </a>
                </details>
              </article>
            </div>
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
              <h2>Sıkça sorulan sorular</h2>
              <input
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
          <article className="narrow">
            <h2>Giriş yap</h2>
            <p>Yerel demo · Yalnızca kurgu veri kullanın.</p>
            <form onSubmit={submit("login")}>
              <label>
                E-posta
                <input
                  type="email"
                  required
                  name="email"
                  defaultValue="ogrenci1@example.test"
                />
              </label>
              <label>
                Parola
                <input required type="password" name="password" />
              </label>
              <button>Giriş yap</button>
            </form>
            <p>
              Öğrenci · ogrenci1@example.test / Demo-1
              <br />
              Komisyon · hoca@example.test / Demo-hoca
              <br />
              İkinci üye · uye@example.test / Demo-uye
            </p>
          </article>
        )}
        {tab === "Panel" && (
          <>
            <div className="row between">
              <h2>
                {v.user?.name} · {admin ? "Komisyon" : "Başvurularım"}
              </h2>
              {!admin && (
                <button onClick={() => apply()}>+ Yeni başvuru</button>
              )}
            </div>
            {admin && !member && (
              <article>
                <div className="row">
                  <select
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
            {rows.length ? rows.map(entry) : <p>Kayıt yok.</p>}
          </>
        )}
        {tab === "Başvuru" && (
          <article className="narrow">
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
              <div className="row">
                <label>
                  Başlangıç
                  <input
                    required
                    name="start"
                    type="date"
                    defaultValue={edit?.start}
                  />
                </label>
                <label>
                  Bitiş
                  <input
                    required
                    type="date"
                    name="end"
                    defaultValue={edit?.end}
                  />
                </label>
              </div>
              <label>
                <input
                  name="paid"
                  type="checkbox"
                  checked={paid}
                  onChange={(e) => pay(e.target.checked)}
                />{" "}
                Ücretli staj
              </label>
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
          <article>
            <h2>Bildirimler</h2>
            {v.notes.map((n, i) => (
              <p key={i}>
                {n}{" "}
                {/yanıt|soru/i.test(n) && (
                  <button className="light" onClick={() => nav("Sorular")}>
                    Yazışmaları aç
                  </button>
                )}
              </p>
            ))}
            {!v.notes.length && "Yeni bildirim yok."}
          </article>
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
          <Conversation key={v.user.name} v={v} refresh={refresh} />
        )}
        <footer>
          Staj Merkezi · Eğitim prototipi · Yalnızca sentetik veri kullanın.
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
            className="bubble"
            onClick={() => (admin ? nav("Sorular") : toggle(!chat))}
          >
            {admin
              ? "Öğrenci yazışmaları"
              : chat
                ? "Kapat ×"
                : "✧ Staj asistanı"}
          </button>
        </>
      )}
    </>
  );
}
