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
export function Notice({
  demo,
  live,
  cloud,
}: {
  demo?: boolean;
  live?: boolean;
  cloud?: boolean;
}) {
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
        E-posta bağlıysa bildirimler ve sorularınıza verilen yanıtlar
        hesabınızın adresine de gider, bunu Ayarlar’dan kapatabilirsiniz.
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
      {live && (
        <p>
          Bu bir ders projesidir. Site Render’da çalışır, kayıtların şifreli
          kopyası Neon’da durur, e-postalar Brevo ile gönderilir. Bu hizmetler
          yurt dışındadır. Gerçek kimlik bilgisi ve belge yüklemeyin.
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
  chairLogin: "Komisyon başkanı girişi",
};
type Mode = keyof typeof titles;
export function SignIn({ v, send }: { v: View; send: Send }) {
  const [mode, go] = useState<Mode>(v.setup ? "setup" : "login"),
    [email, keep] = useState("");
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const out = await send(mode, 0, new FormData(e.currentTarget));
    if (!out || out.error) return;
    if (out.verify) go("verify");
    else if (mode === "forgot") go("reset");
  };
  const link = (to: Mode, text: string) => (
    <button type="button" className="link" onClick={() => go(to)}>
      {text}
    </button>
  );
  const demo = v.demoUrl && mode === "login";
  const making = mode === "register" || mode === "setup";
  if (v.guest)
    return (
      <article className="narrow signIn">
        <h2>Demo hesabı seç</h2>
        <p>
          Parola gerekmez. Sistemin bütün özellikleri kurgu kayıtlarla açıktır.
        </p>
        <div className="demoRoles">
          <button onClick={() => visit(send, "chair")}>Hoca olarak gir</button>
          <button className="light" onClick={() => visit(send, "student")}>
            Öğrenci olarak gir
          </button>
        </div>
      </article>
    );
  return (
    <article className={"narrow signIn" + (demo ? " withDemo" : "")}>
      <section>
        <h2>{titles[mode]}</h2>
        {mode === "setup" && (
          <p>
            Komisyon başkanı hesabını açın. Kurulum kodu, uygulamanın çalıştığı
            sunucunun ekranında yazar.
          </p>
        )}
        {mode === "register" && (
          <p>
            Komisyon üyeleri buradan kayıt olmaz. Hesaplarını komisyon başkanı
            açar.
          </p>
        )}
        {["verify", "reset"].includes(mode) && (
          <p>
            E-postana gelen 6 haneli kodu yaz. Kod 30 dakika geçerlidir. Birkaç
            dakikada gelmezse Spam klasörüne bak.
          </p>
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
            {making && (
              <label>
                Ad soyad
                <input
                  name="name"
                  required
                  maxLength={80}
                  autoComplete="name"
                />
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
            {mode === "chairLogin" ? (
              <label>
                Başkan kodu
                <input
                  name="code"
                  required
                  maxLength={40}
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  placeholder="XXXX-XXXX-XXXX"
                />
              </label>
            ) : (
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
            )}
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
            {["login", "register", "reset", "setup"].includes(mode) && (
              <Password
                label={mode === "reset" ? "Yeni parola" : "Parola"}
                fresh={mode !== "login"}
              />
            )}
            {making && (
              <>
                <details>
                  <summary>Aydınlatma metni</summary>
                  <Notice demo={v.demo} live={v.live} cloud={!!v.chatModel} />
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
                  chairLogin: "Başkan olarak gir",
                }[mode]
              }
            </button>
          </form>
        )}
        {mode === "login" && v.coded && (
          <button
            type="button"
            className="light codeEntry"
            onClick={() => go("chairLogin")}
          >
            Komisyon başkanı koduyla gir
          </button>
        )}
        <p className="row">
          {mode === "login" ? (
            <>
              {link("register", "Hesabım yok, kayıt ol")}
              {link("forgot", "Parolamı unuttum")}
            </>
          ) : (
            <>
              {["verify", "reset"].includes(mode) && (
                <button
                  type="button"
                  className="link"
                  onClick={() => {
                    const f = new FormData();
                    f.set("email", email);
                    void send(mode === "verify" ? "resend" : "forgot", 0, f);
                  }}
                >
                  Kodu yeniden gönder
                </button>
              )}
              {link("login", "Girişe dön")}
            </>
          )}
          {v.setup && mode === "login" && link("setup", "İlk kurulum")}
        </p>
      </section>
      {demo && (
        <section className="demoSide">
          <p className="warning" role="note">
            Bu bir demo hesaptır. Kişisel bilgilerinizi paylaşmayın.
          </p>
          <h2>Demo hesabı</h2>
          <a className="button" href={v.demoUrl + "/#hoca"}>
            Hoca olarak gir
          </a>
          <a className="button light" href={v.demoUrl + "/#ogrenci"}>
            Öğrenci olarak gir
          </a>
          <small>
            Parola gerekmez. Hoca, komisyon başkanı yetkisiyle girer.
          </small>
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
        <b>Bu bir demo hesaptır.</b> Kişisel bilgilerinizi paylaşmayın, gerçek
        belge yüklemeyin.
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
        {v.home && <a href={v.home}>Giriş sayfasına dön</a>}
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
function Issued({ reply }: { reply: Reply }) {
  if (reply?.code)
    return (
      <div className="warning" role="status">
        <b>Komisyon başkanı kodu</b>
        <p>
          <code>{reply.code}</code>
        </p>
        <p>
          Hoca giriş sayfasında “Komisyon başkanı koduyla gir”e basıp bu kodu
          yazar. Kod bir daha gösterilmez, eski kod artık çalışmaz.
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
        Öğrenciler kendi hesabını açar. Komisyon üyelerini buradan eklersiniz.
      </p>
      <Issued reply={issued} />
      <form className="uploadLine" onSubmit={run("staffAdd")}>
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
        <button>Üye ekle</button>
      </form>
      {!v.guest && !v.demo && (
        <div className="codeBox">
          <h4>Komisyon başkanı kodu</h4>
          <p>
            Hoca bu kodla, e-posta ve parola yazmadan başkan hesabına girer.
            {!v.user?.coded &&
              " Kod oluşturunca başkanlık o hesaba geçer. Siz teknik yönetici olarak kalırsınız ve başkan bildirimleri size gelmez."}
          </p>
          <div className="row">
            <button type="button" onClick={() => act("chairCode", 0)}>
              {v.coded ? "Kodu yenile" : "Kod oluştur"}
            </button>
            {!!v.user?.tech && (
              <button
                type="button"
                className="link"
                onClick={() => send("resume")}
              >
                Başkan bildirimlerini yeniden al
              </button>
            )}
          </div>
        </div>
      )}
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
                  ? a.tech
                    ? "Teknik yönetici"
                    : "Komisyon başkanı"
                  : a.admin
                    ? "Komisyon üyesi"
                    : a.no + " · " + a.apps + " başvuru"}{" "}
                {a.coded ? "· Kodla girer" : "· " + a.email}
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
                {!a.coded && (
                  <button
                    className="light"
                    onClick={() => act("temporary", a.id)}
                  >
                    Geçici parola ver
                  </button>
                )}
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
