import { useEffect, useState, type FormEvent } from "react";
import type { View } from "../lib/shared";
type Install = Event & { prompt: () => Promise<void> };
const bytes = (s: string) =>
  Uint8Array.from(
    atob(
      s.replace(/-/g, "+").replace(/_/g, "/") +
        "=".repeat((4 - (s.length % 4)) % 4),
    ),
    (c) => c.charCodeAt(0),
  );
let deferred: Install | null = null;
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferred = e as Install;
  });
  if ("serviceWorker" in navigator)
    navigator.serviceWorker.register("/sw.js").catch(() => {});
}
export function Devices({
  v,
  send,
  submit,
}: {
  v: View;
  send: (action: string, id?: number, data?: FormData) => Promise<unknown>;
  submit: (action: string) => (e: FormEvent<HTMLFormElement>) => void;
}) {
  // Tercih yapmayan kullanıcıya, e-posta bağlıysa bildirimler e-postayla da gider.
  const usual = v.pref?.channel || (v.mail && !v.guest ? "EMAIL" : "WEB");
  const [channel, pick] = useState(usual),
    [error, show] = useState(""),
    [able, set] = useState(false);
  useEffect(() => {
    set("PushManager" in window && "serviceWorker" in navigator);
  }, []);
  useEffect(() => pick(usual), [usual]);
  async function subscribe() {
    show("");
    try {
      if ((await Notification.requestPermission()) !== "granted")
        return show("Bildirim izni verilmedi. Tarayıcı ayarlarından açın.");
      const worker = await navigator.serviceWorker.ready;
      const subscription = await worker.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: bytes(v.pushKey!),
      });
      const f = new FormData();
      f.set("channel", "PUSH");
      f.set("subscription", JSON.stringify(subscription));
      await send("pref", 0, f);
    } catch {
      show("Bu tarayıcı bildirim aboneliği açamadı. Başka bir kanal seçin.");
    }
  }
  return (
    <article>
      <h3>Bildirimler</h3>
      <p>
        Bildirimler her zaman uygulamada görünür. E-posta bağlıysa hesabınızın
        adresine de gider. İstemiyorsanız “Yalnız uygulama içi”ni seçin.
      </p>
      <form
        className="uploadLine"
        onSubmit={(e) => {
          if (channel !== "PUSH") return submit("pref")(e);
          e.preventDefault();
          void subscribe();
        }}
      >
        <label>
          Kanal
          <select
            name="channel"
            value={channel}
            onChange={(e) => pick(e.target.value)}
          >
            <option value="WEB">Yalnız uygulama içi</option>
            <option value="PUSH" disabled={!able || !v.pushKey}>
              Telefon veya tarayıcı bildirimi
              {able ? "" : " · Bu tarayıcı desteklemiyor"}
            </option>
            <option value="EMAIL" disabled={!v.mail}>
              E-posta{v.mail ? "" : " · Bu sunucuda kapalı"}
            </option>
            <option value="TELEGRAM" disabled={!v.bot}>
              Telegram{v.bot ? "" : " · Sunucuda bot ayarlanmamış"}
            </option>
          </select>
        </label>
        {channel === "EMAIL" && (
          <label>
            E-posta adresi
            <input
              type="email"
              name="email"
              defaultValue={v.pref?.email || v.user?.email}
              required
            />
          </label>
        )}
        <button>Tercihi kaydet</button>
      </form>
      {error && (
        <p className="warning" role="alert">
          {error}
        </p>
      )}
      {v.pref?.code && (
        <p>
          Bota 10 dakika içinde şu mesajı gönderin{" "}
          <code>/start {v.pref.code}</code>{" "}
          <button onClick={() => send("link")}>Eşleştir</button>
        </p>
      )}
      <p>
        <button
          className="light"
          onClick={() =>
            deferred
              ? void deferred.prompt()
              : show(
                  "Tarayıcı menüsünden “Ana ekrana ekle” veya “Uygulamayı yükle” seçeneğini kullanın.",
                )
          }
        >
          Telefona uygulama olarak ekle
        </button>
      </p>
    </article>
  );
}
