import { generateVAPIDKeys, sendNotification } from "web-push";
import { all, one, run } from "./db";
// PWA bildirimi. Anahtar ilk açılışta üretilir ve yalnız sunucuda saklanır.
function keys() {
  const row = one("SELECT public,secret FROM vapid WHERE id=1");
  if (row) return { public: String(row.public), secret: String(row.secret) };
  const k = generateVAPIDKeys();
  run("INSERT OR IGNORE INTO vapid VALUES(1,?,?)", k.publicKey, k.privateKey);
  return { public: k.publicKey, secret: k.privateKey };
}
export const pushKey = () => keys().public;
// Yalnız tarayıcı üreticilerinin bildirim sunucularına istek yapılır.
export function trustedEndpoint(endpoint: string) {
  try {
    const u = new URL(endpoint);
    return (
      u.protocol === "https:" &&
      !u.port &&
      /(^|\.)(fcm\.googleapis\.com|push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com)$/.test(
        u.hostname,
      )
    );
  } catch {
    return false;
  }
}
export async function push(owner: number, body: string) {
  const k = keys();
  let sent = 0;
  for (const d of all("SELECT * FROM devices WHERE owner=?", owner)) {
    try {
      await sendNotification(
        JSON.parse(String(d.subscription)),
        JSON.stringify({ title: "Staj Merkezi", body }),
        {
          timeout: 8000,
          TTL: 86400,
          vapidDetails: {
            subject:
              process.env.PUSH_CONTACT || "https://ceng.balikesir.edu.tr",
            publicKey: k.public,
            privateKey: k.secret,
          },
        },
      );
      sent++;
    } catch (e) {
      if ([404, 410].includes((e as { statusCode?: number }).statusCode || 0))
        run("DELETE FROM devices WHERE endpoint=?", String(d.endpoint));
    }
  }
  if (!sent) throw Error("Push");
}
