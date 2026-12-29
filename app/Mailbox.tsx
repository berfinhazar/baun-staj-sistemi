import { useState } from "react";
import type { View } from "../lib/shared";
import type { Send } from "./Account";
// Gönderen hesabı başkan girer. Şifre bir daha ekrana gelmez.
export function Mailbox({ v, send }: { v: View; send: Send }) {
  const [address, type] = useState(v.mailbox?.user || ""),
    [round, next] = useState(0);
  const gmail = /@(gmail|googlemail)\.com$/i.test(address.trim());
  return (
    <article className="wide">
      <h3>E-posta gönderimi</h3>
      {v.mailbox ? (
        <>
          <p>
            Açık. İletiler <b>{v.mailbox.user}</b> hesabından gider.
          </p>
          <div className="row">
            <button onClick={() => send("mailTest")}>
              Kendime deneme iletisi gönder
            </button>
            {!v.mailbox.fixed && (
              <button className="light" onClick={() => send("mailOff")}>
                Bağlantıyı kaldır
              </button>
            )}
          </div>
        </>
      ) : (
        <p>
          Kapalı. Bağlayınca doğrulama kodları, bildirimler ve büro tablosu
          e-postayla gider.
        </p>
      )}
      {!(v.live && v.mailbox) && (
        <details open={!v.mailbox} key={String(!!v.mailbox)}>
          <summary>{v.mailbox ? "Hesabı değiştir" : "Hesap bağla"}</summary>
          <ol>
            <li>
              Gönderen Google hesabında{" "}
              <a
                href="https://myaccount.google.com/signinoptions/twosv"
                target="_blank"
                rel="noreferrer"
              >
                2 Adımlı Doğrulama
              </a>{" "}
              açık olmalı.
            </li>
            <li>
              <a
                href="https://myaccount.google.com/apppasswords"
                target="_blank"
                rel="noreferrer"
              >
                Uygulama şifreleri
              </a>{" "}
              sayfasında “Staj Merkezi” adıyla bir şifre oluşturun.
            </li>
            <li>Gmail adresini ve 16 haneli şifreyi aşağıya yazın.</li>
          </ol>
          <form
            key={round}
            className="uploadLine"
            autoComplete="off"
            onSubmit={async (e) => {
              e.preventDefault();
              const out = await send(
                "mailbox",
                0,
                new FormData(e.currentTarget),
              );
              if (out && !out.error) next(round + 1);
            }}
          >
            <label>
              Gönderen e-posta
              <input
                name="user"
                type="email"
                required
                value={address}
                onChange={(e) => type(e.target.value)}
              />
            </label>
            <label>
              {gmail || !address ? "Uygulama şifresi" : "Posta şifresi"}
              <input
                name="pass"
                type="password"
                required
                autoComplete="new-password"
              />
            </label>
            {!!address.includes("@") && !gmail && (
              <>
                <label>
                  Posta sunucusu (SMTP)
                  <input name="host" required placeholder="smtp.okul.edu.tr" />
                </label>
                <label className="short">
                  Bağlantı noktası
                  <select name="port" defaultValue="587">
                    <option>587</option>
                    <option>465</option>
                  </select>
                </label>
              </>
            )}
            <button>Dene ve kaydet</button>
          </form>
          <small>
            Önce {v.user?.email} adresine deneme iletisi gider, ulaşırsa ayar
            kaydedilir. Şifre şifreli veritabanında durur ve bir daha
            gösterilmez. EK-3 tablosu kimlik numarası içerir. Gerçek
            öğrencilerin tablosunu kişisel Gmail’den göndermeyin, bunun için
            üniversitenin posta sunucusunu bağlayın.
          </small>
        </details>
      )}
    </article>
  );
}
