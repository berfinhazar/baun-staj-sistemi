import { useState, type FormEvent, type ReactNode } from "react";
import type { View } from "../lib/shared";
import { localTime } from "./Workspace";
export type Reply = {
  error?: string;
  verify?: boolean;
  password?: string;
  code?: string;
  email?: string;
} | void;
export type Send = (
  action: string,
  id?: number,
  data?: FormData,
) => Promise<Reply>;
const date = (v: string) => v.slice(0, 10).split("-").reverse().join(".");
function Password({ name = "password", label = "Parola", fresh = false }) {
  const [shown, show] = useState(false);
  return (
    <label>
      {label}
      <div className="secret">
        <input
          required
          name={name}
          type={shown ? "text" : "password"}
          minLength={fresh ? 10 : undefined}
          autoComplete={fresh ? "new-password" : "current-password"}
        />
        <button
          type="button"
          className="link"
          aria-pressed={shown}
          onClick={() => show(!shown)}
        >
          {shown ? "Gizle" : "Göster"}
        </button>
      </div>
      {fresh && (
        <small>En az 10 karakter. Adınızı veya numaranızı kullanmayın.</small>
      )}
    </label>
  );
}
export function Notice({ demo, cloud }: { demo?: boolean; cloud?: boolean }) {
  return (
    <>
      <p>
        Başvurunuzu almak, denetlemek, staj bürosuna iletmek ve sonucunu
        danışmanınıza bildirmek için adınız, öğrenci numaranız, e-postanız,
        yüklediğiniz belgeler ve EK-3 tablosundaki kimlik bilgileriniz işlenir.
      </p>
      <p>
        Kayıtlar bu sunucuda şifreli saklanır. Belgeler yerel OCR ve kurum içi
        modelle okunur, bulut yapay zekâ servisine gönderilmez. Komisyon üyeleri
        başvurunuzu görür. EK-3 bilgileriniz sigorta girişi için staj bürosuna
        gider. E-posta, Telegram ve telefon bildirimleri belge içeriği taşımaz.
      </p>
      <p>
        Ayarlar’dan verilerinizin kopyasını indirebilir ve silinmesini
        isteyebilirsiniz. Onaylanmış staj kayıtları, Ayarlar’da belirlenen
        saklama süresi dolunca komisyonca silinir.
      </p>
      {cloud && (
        <p>
          Staj asistanına yazdığınız uygun sorular ve o sohbetin son kısa
          bölümü, yanıt için yurt dışındaki OpenAI hizmetine gönderilir. Adınız,
          numaranız ve belgeleriniz gönderilmez. Sorularınıza kişisel bilgi
          yazmayın.
        </p>
      )}
      {demo && <p>Bu eğitim ortamına yalnızca kurgu belge yükleyin.</p>}
    </>
  );
}
export function visit(send: Send, role: string) {
  const f = new FormData();
  f.set("role", role);
  return send("visit", 0, f);
}
const titles = {
  login: "Giriş yap",
  register: "Öğrenci hesabı aç",
  forgot: "Parolamı unuttum",
  verify: "E-postanı doğrula",
  reset: "Yeni parola belirle",
  setup: "İlk kurulum",
  staffJoin: "Komisyon hesabı aç",
  staffRequest: "Komisyon yetkisi iste",
};
type Mode = keyof typeof titles;
export function SignIn({ v, send }: { v: View; send: Send }) {
  const [mode, go] = useState<Mode>(v.setup ? "setup" : "login"),
    [email, keep] = useState(""),
    [office, side] = useState(false);
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const out = await send(mode, 0, new FormData(e.currentTarget));
    if (!out || out.error) return;
    if (out.verify) go("verify");
    else if (mode === "forgot") go("reset");
    else if (mode === "staffRequest") go("login");
  };
  const link = (to: Mode, text: string) => (
    <button type="button" className="link" onClick={() => go(to)}>
      {text}
    </button>
  );
  const making = ["register", "setup", "staffJoin"].includes(mode);
  if (v.guest)
    return (
      <article className="narrow signIn">
        <h2>Demo hesabı seç</h2>
        <p>
          Parola gerekmez. Her iki hesapta da yalnız kurgu kayıtlar bulunur ve
          değişiklikler gerçek sistemi etkilemez.
        </p>
        <div className="demoRoles">
          <button onClick={() => visit(send, "chair")}>
            Hoca olarak incele
          </button>
          <button className="light" onClick={() => visit(send, "student")}>
            Öğrenci olarak incele
          </button>
        </div>
      </article>
    );
  return (
    <article className="narrow signIn">
      <h2>{titles[mode]}</h2>
      {mode === "login" && (
        <div className="sides" role="group" aria-label="Kim giriş yapıyor">
          {[false, true].map((x) => (
            <button
              type="button"
              key={String(x)}
              aria-pressed={office === x}
              onClick={() => side(x)}
            >
              {x ? "Komisyon" : "Öğrenci"}
            </button>
          ))}
        </div>
      )}
      {mode === "login" && office && (
        <p>Komisyon başkanı ve üyeleri kendi e-postasıyla girer.</p>
      )}
      {mode === "staffJoin" && (
        <p>
          Komisyon başkanının size verdiği veya e-postanıza gelen davet kodunu
          yazın. Kod yalnız davet edilen adresle çalışır.
        </p>
      )}
      {mode === "staffRequest" && (
        <p>
          İsteğiniz komisyon başkanına gider. Başkan sizi tanıyıp onaylayınca
          davet kodu bu adrese gönderilir. Üniversite adresinizi kullanın.
        </p>
      )}
      {mode === "setup" && (
        <p>
          Komisyon başkanı hesabını açın. Kurulum kodu, uygulamanın çalıştığı
          sunucunun ekranında yazar.
        </p>
      )}
      {mode === "register" && (
        <p>
          Yalnız öğrenciler buradan kayıt olur. Komisyon üyeleri giriş
          sayfasındaki Komisyon bölümünü kullanır.
        </p>
      )}
      {["verify", "reset"].includes(mode) && (
        <p>E-postana gelen 6 haneli kodu yaz. Kod 30 dakika geçerlidir.</p>
      )}
      {mode === "forgot" && !v.mail ? (
        <p>
          Bu sunucuda e-posta kapalı. Staj komisyonuna başvur, sana geçici bir
          parola verilir. İlk girişte kendi parolanı belirlersin.
        </p>
      ) : (
        <form onSubmit={submit} key={mode}>
          {mode === "setup" && (
            <label>
              Kurulum kodu
              <input name="code" required inputMode="numeric" />
            </label>
          )}
          {mode === "staffJoin" && (
            <label>
              Davet kodu
              <input name="code" required autoComplete="one-time-code" />
            </label>
          )}
          {(making || mode === "staffRequest") && (
            <label>
              Ad soyad
              <input name="name" required maxLength={80} autoComplete="name" />
            </label>
          )}
          {mode === "register" && (
            <label>
              Öğrenci numarası
              <input
                name="no"
                required
                inputMode="numeric"
                pattern="\d{12}"
                title="12 rakam"
              />
            </label>
          )}
          <label>
            E-posta
            <input
              type="email"
              required
              autoComplete="username"
              name="email"
              value={email}
              onChange={(e) => keep(e.target.value)}
            />
          </label>
          {["verify", "reset"].includes(mode) && (
            <label>
              Doğrulama kodu
              <input
                name="code"
                required
                inputMode="numeric"
                autoComplete="one-time-code"
              />
            </label>
          )}
          {["login", "register", "reset", "setup", "staffJoin"].includes(
            mode,
          ) && (
            <Password
              label={mode === "reset" ? "Yeni parola" : "Parola"}
              fresh={mode !== "login"}
            />
          )}
          {making && (
            <>
              <details>
                <summary>Aydınlatma metni</summary>
                <Notice demo={v.demo} cloud={!!v.chatModel} />
              </details>
              <label className="tick">
                <input name="informed" type="checkbox" required /> Aydınlatma
                metnini okudum.
              </label>
            </>
          )}
          <button>
            {
              {
                login: "Giriş yap",
                register: "Hesap aç",
                forgot: "Kod gönder",
                verify: "Doğrula",
                reset: "Parolayı kaydet",
                setup: "Hesabı oluştur",
                staffJoin: "Hesabı oluştur",
                staffRequest: "İsteği gönder",
              }[mode]
            }
          </button>
        </form>
      )}
      <p className="row">
        {mode === "login" ? (
          <>
            {office ? (
              <>
                {link("staffJoin", "Davet kodum var")}
                {link("staffRequest", "İlk kez giriyorum")}
              </>
            ) : (
              link("register", "Hesabım yok, kayıt ol")
            )}
            {link("forgot", "Parolamı unuttum")}
          </>
        ) : (
          link("login", "Girişe dön")
        )}
        {v.setup && mode === "login" && link("setup", "İlk kurulum")}
      </p>
      {v.demoUrl && mode === "login" && (
        <section className="demoEntry">
          <h3>Demo hesabı</h3>
          <p>
            Sistemi incelemek için parola gerekmez. Demo, yalnız kurgu
            kayıtların bulunduğu ayrı bir alandır.
          </p>
          <div className="demoRoles">
            <a className="button" href={v.demoUrl + "/#hoca"}>
              Hoca olarak incele
            </a>
            <a className="button light" href={v.demoUrl + "/#ogrenci"}>
              Öğrenci olarak incele
            </a>
          </div>
        </section>
      )}
    </article>
  );
}
export function ChangePassword({ must, send }: { must: boolean; send: Send }) {
  const [round, next] = useState(0);
  return (
    <article className={must ? "narrow signIn" : undefined}>
      <h3>{must ? "Kendi parolanı belirle" : "Parola"}</h3>
      <p>
        {must
          ? "Geçici parolayla girdin. Devam etmek için yeni bir parola belirle."
          : "Parolanız değişince diğer cihazlardaki oturumlar kapanır."}
      </p>
      <form
        key={round}
        className={must ? undefined : "uploadLine"}
        onSubmit={async (e) => {
          e.preventDefault();
          const out = await send("password", 0, new FormData(e.currentTarget));
          if (out && !out.error) next(round + 1);
        }}
      >
        <Password
          name="current"
          label={must ? "Geçici parola" : "Şimdiki parola"}
        />
        <Password label="Yeni parola" fresh />
        <button>Parolayı değiştir</button>
      </form>
    </article>
  );
}
// Demo alanında her ekranda kalan şerit.
export function DemoBar({ v, send }: { v: View; send: Send }) {
  return (
    <div className="demoBar" role="note">
      <p>
        <b>Demo hesabı</b> Buradaki kişiler, belgeler ve sorular kurgudur.
        Gerçek kayıtlardan ayrıdır. Gerçek belge yüklemeyin.
      </p>
      <div className="row">
        {v.user && (
          <>
            <button
              onClick={() => visit(send, v.user?.admin ? "student" : "chair")}
            >
              {v.user.admin ? "Öğrenci gözüyle bak" : "Hoca gözüyle bak"}
            </button>
            <button
              onClick={() => {
                const f = new FormData();
                f.set("role", v.user?.admin ? "chair" : "student");
                void send("demoReset", 0, f);
              }}
            >
              Örnekleri sıfırla
            </button>
          </>
        )}
        {v.home && <a href={v.home}>Gerçek siteye dön</a>}
      </div>
    </div>
  );
}
export function MyData({ v, send }: { v: View; send: Send }) {
  return (
    <article>
      <h3>Verilerim</h3>
      <p>
        {v.user?.name} · {v.user?.no} · {v.user?.email}
      </p>
      <p>
        <a href="/api?mydata" download>
          Verilerimin kopyasını indir ↓
        </a>
      </p>
      {v.erasure ? (
        <p className="hint">
          Silme talebiniz {date(v.erasure)} tarihinde komisyona iletildi. En geç
          30 gün içinde yanıtlanır.
        </p>
      ) : (
        <details>
          <summary>Hesabımı ve verilerimi sil</summary>
          <p>
            {v.official
              ? "Onaylanmış bir stajınız olduğu için kayıtlar resmî evrak sayılır. Talebiniz komisyona gider ve en geç 30 gün içinde yanıtlanır."
              : "Hesabınız, başvurularınız ve belgeleriniz hemen silinir. Bu işlem geri alınamaz."}
          </p>
          <form
            className="uploadLine"
            onSubmit={(e) => {
              e.preventDefault();
              void send("deleteRequest", 0, new FormData(e.currentTarget));
            }}
          >
            <Password />
            <button className="danger">
              {v.official ? "Silme talebi gönder" : "Kalıcı olarak sil"}
            </button>
          </form>
        </details>
      )}
    </article>
  );
}
const origin = (email: string) =>
  /@balikesir\.edu\.tr$/i.test(email)
    ? "Üniversite adresi"
    : /@baun\.edu\.tr$/i.test(email)
      ? "Dikkat, öğrencilere verilen adres uzantısı"
      : "Üniversite dışı adres";
function Issued({ reply }: { reply: Reply }) {
  if (reply?.code)
    return (
      <div className="warning" role="status">
        <b>Davet kodu · {reply.email}</b>
        <p>
          <code>{reply.code}</code>
        </p>
        <p>
          E-posta gönderimi kapalı olduğu için kodu kişiye kendiniz verin. Kim
          olduğundan emin değilseniz vermeyin. Kod 7 gün geçerlidir ve bir daha
          gösterilmez.
        </p>
      </div>
    );
  if (!reply?.password) return null;
  return (
    <div className="warning" role="status">
      <b>Geçici parola · {reply.email}</b>
      <p>
        <code>{reply.password}</code>
      </p>
      <p>
        Bu parola bir daha gösterilmez. Kişiye güvenli bir yoldan iletin, ilk
        girişte değiştirmesi istenir.
      </p>
    </div>
  );
}
export function Accounts({ v, send }: { v: View; send: Send }) {
  const [query, find] = useState(""),
    [issued, issue] = useState<Reply>(),
    [open, pick] = useState(0);
  const text = query.trim().toLocaleLowerCase("tr");
  const list = (v.accounts || []).filter(
    (a) =>
      (text ? true : a.admin > 0 || !a.verified) &&
      [a.name, a.no, a.email].join(" ").toLocaleLowerCase("tr").includes(text),
  );
  const run =
    (action: string, id = 0) =>
    async (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      const form = e.currentTarget;
      const out = await send(action, id, new FormData(form));
      if (out && !out.error) {
        issue(out);
        pick(0);
        form.reset();
      }
    };
  const act = async (action: string, id: number) =>
    issue(await send(action, id));
  return (
    <article className="wide">
      <h3>Hesaplar</h3>
      <p>
        Öğrenciler kendi hesabını açar. Komisyona yalnız sizin davet ettiğiniz
        kişi girebilir.{" "}
        {v.mail
          ? "Davet kodu kişinin e-postasına gider."
          : "E-posta kapalıyken davet kodu size gösterilir."}
      </p>
      <Issued reply={issued} />
      <form className="uploadLine" onSubmit={run("staffInvite")}>
        <label>
          Ad soyad
          <input name="name" required maxLength={80} />
        </label>
        <label>
          E-posta
          <input name="email" type="email" required />
        </label>
        <label className="short">
          Yetki
          <select name="role" defaultValue="member">
            <option value="member">Komisyon üyesi</option>
            <option value="chair">Komisyon başkanı</option>
          </select>
        </label>
        <button>Davet et</button>
      </form>
      {(v.staff || []).map((s) => (
        <div className={s.invited ? "result" : "warning"} key={s.email}>
          <b>
            {s.invited
              ? s.late
                ? "Davetin süresi doldu"
                : "Davet edildi"
              : "Yetki istiyor"}{" "}
            · {s.name || s.email}
          </b>
          <p>
            {s.email} · {origin(s.email)}
            {!s.invited &&
              ". Bu kişinin gerçekten komisyonda olduğundan emin olmadan onaylamayın."}
          </p>
          <form className="uploadLine" onSubmit={run("staffInvite")}>
            <input type="hidden" name="email" value={s.email} />
            <input type="hidden" name="name" value={s.name} />
            <label className="short">
              Yetki
              <select
                name="role"
                defaultValue={s.role === 1 ? "chair" : "member"}
              >
                <option value="member">Komisyon üyesi</option>
                <option value="chair">Komisyon başkanı</option>
              </select>
            </label>
            <button>{s.invited ? "Kodu yenile" : "Onayla ve davet et"}</button>
            <button
              type="button"
              className="light"
              onClick={() => {
                const f = new FormData();
                f.set("email", s.email);
                void send("staffDecline", 0, f);
              }}
            >
              {s.invited ? "Daveti iptal et" : "Reddet"}
            </button>
          </form>
        </div>
      ))}
      <input
        type="search"
        aria-label="Hesap ara"
        placeholder="Ad, numara veya e-posta ile ara"
        value={query}
        onChange={(e) => find(e.target.value)}
      />
      <ul className="people">
        {list.slice(0, 30).map((a) => (
          <li key={a.id}>
            <div>
              <b>{a.name}</b>
              <small>
                {a.admin === 1
                  ? "Komisyon başkanı"
                  : a.admin
                    ? "Komisyon üyesi"
                    : a.no + " · " + a.apps + " başvuru"}{" "}
                · {a.email}
                {!a.admin && !a.verified && " · E-posta doğrulanmadı"}
              </small>
            </div>
            <button
              className="light"
              aria-expanded={open === a.id}
              onClick={() => pick(open === a.id ? 0 : a.id)}
            >
              Yönet
            </button>
            {open === a.id && (
              <div className="manage">
                <button
                  className="light"
                  onClick={() => act("temporary", a.id)}
                >
                  Geçici parola ver
                </button>
                {!a.verified && (
                  <button
                    className="light"
                    onClick={() => act("verifyUser", a.id)}
                  >
                    Kimliğini doğruladım
                  </button>
                )}
                <Remove id={a.id} name={a.name} submit={run} />
              </div>
            )}
          </li>
        ))}
      </ul>
      {!list.length && (
        <p>{text ? "Bu aramada hesap yok." : "Öğrenciyi arayarak bulun."}</p>
      )}
    </article>
  );
}
function Remove({
  id,
  name,
  submit,
}: {
  id: number;
  name: string;
  submit: (
    action: string,
    id: number,
  ) => (e: FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <form className="uploadLine" onSubmit={submit("removeUser", id)}>
      <label>
        Kalıcı silmek için “{name}” yazın
        <input name="name" required autoComplete="off" />
      </label>
      <button className="danger">Hesabı ve belgelerini sil</button>
    </form>
  );
}
export function Retention({
  v,
  send,
  submit,
}: {
  v: View;
  send: Send;
  submit: (
    action: string,
    id?: number,
  ) => (e: FormEvent<HTMLFormElement>) => void;
}): ReactNode {
  const old = v.expired || [];
  return (
    <article>
      <h3>Saklama ve silme</h3>
      <p>
        Süre, stajın bittiği yılın sonunda başlar. Yönergede bir süre yazmıyor.
        5 yıl bu uygulamanın varsayımıdır, üniversitenin saklama planındaki
        süreyi girin.
      </p>
      <form className="uploadLine" onSubmit={submit("retain")}>
        <label className="short">
          Saklama süresi (yıl)
          <input
            name="years"
            type="number"
            min={1}
            max={50}
            required
            key={v.retain}
            defaultValue={v.retain}
          />
        </label>
        <button>Kaydet</button>
      </form>
      {(v.erasures || []).map((e) => (
        <div className="warning" key={e.id}>
          <b>
            Silme talebi · {e.name} · {e.no}
          </b>
          <p>
            {date(e.at)} tarihinde geldi. Son yanıt günü {date(e.due)}.
          </p>
          <Remove id={e.id} name={e.name} submit={submit} />
          <form className="uploadLine" onSubmit={submit("keepUser", e.id)}>
            <label>
              Saklanacaksa gerekçesi
              <input name="note" required />
            </label>
            <button className="light">Talebi reddet</button>
          </form>
        </div>
      ))}
      {old.length ? (
        <details>
          <summary>Süresi dolan kayıtlar · {old.length}</summary>
          <form onSubmit={submit("destroy")}>
            <ul className="people">
              {old.map((r) => (
                <li key={r.id}>
                  <label className="tick">
                    <input
                      type="checkbox"
                      name="selected"
                      value={r.id}
                      defaultChecked
                    />{" "}
                    {r.name} · {r.company} · bitiş {date(r.end)}
                  </label>
                </li>
              ))}
            </ul>
            <p>Başka staj kaydı kalmayan öğrencinin hesabı da silinir.</p>
            <div className="uploadLine">
              <label className="short">
                Onay için SİL yazın
                <input name="confirm" required autoComplete="off" />
              </label>
              <button className="danger">Seçilenleri kalıcı olarak sil</button>
            </div>
          </form>
        </details>
      ) : (
        <p>Süresi dolan kayıt yok.</p>
      )}
      {!!v.samples && (
        <p>
          Bu veritabanında {v.samples} örnek hesap var. Giriş yapamazlar.{" "}
          <button className="light" onClick={() => send("removeSamples")}>
            Örnek hesap ve kayıtları sil
          </button>
        </p>
      )}
      {!!v.destructions?.length && (
        <details>
          <summary>Silme kaydı</summary>
          {v.destructions.map((d, i) => (
            <p className="event" key={i}>
              <time>{localTime(d.at)}</time>
              {d.what}
            </p>
          ))}
        </details>
      )}
    </article>
  );
}
