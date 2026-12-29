import {
  randomBytes,
  randomInt,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
import { all, atomic, demo, one, run, setupCode, tellOffice } from "./db";
import { mailbox, smtp } from "./services";
import { plain } from "./form";
// Hesap açma, e-posta kodu ve parola işlemleri.
export const example = (email: unknown) =>
  /@example\.test$/i.test(String(email));
export const canMail = () => !!mailbox();
export const address = (s: string) => s.trim().toLowerCase().slice(0, 200);
const valid = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s);
const salted = (password: string, salt: string) =>
  scryptSync(password.slice(0, 200), salt, 32);
export function matches(
  u: { salt?: unknown; hash?: unknown } | undefined,
  password: string,
) {
  // Kayıtsız adreste de aynı süre harcanır, hesabın varlığı anlaşılmaz.
  const hash = salted(password, String(u?.salt || "-"));
  return !!u?.hash && timingSafeEqual(hash, u.hash as Uint8Array);
}
export function weak(password: string, email = "", no = "") {
  if (password.length < 10) return "Parola en az 10 karakter olmalı.";
  if (password.length > 200) return "Parola en çok 200 karakter olabilir.";
  const p = plain(password);
  const name = plain(email.split("@")[0]);
  if (
    new Set(p).size < 5 ||
    (name.length > 3 && p.includes(name)) ||
    (no && p.includes(no)) ||
    /^(?:12345|qwert|parola|sifre|password|staj)[a-z]*[0-9]*[^a-z0-9]*$/.test(p)
  )
    return "Bu parola kolay tahmin edilir. Daha farklı bir parola seçin.";
  return "";
}
export function setPassword(id: unknown, password: string, must = 0) {
  const salt = randomBytes(16).toString("hex");
  run(
    "UPDATE users SET salt=?,hash=?,must=? WHERE id=?",
    salt,
    salted(password, salt),
    must,
    Number(id),
  );
}
export const temporary = () =>
  Array.from({ length: 12 }, () =>
    "ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789".charAt(
      randomInt(54),
    ),
  )
    .join("")
    .replace(/(.{4})(?=.)/g, "$1-");
// Aynı anahtarla çeyrek saatte sınırlı deneme.
export function limited(key: string, most: number, count = true) {
  run("DELETE FROM attempts WHERE until<?", Date.now());
  const n = Number(one("SELECT n FROM attempts WHERE email=?", key)?.n || 0);
  if (n >= most) return true;
  if (count)
    run(
      "INSERT INTO attempts VALUES(?,1,?) ON CONFLICT(email) DO UPDATE SET n=n+1,until=excluded.until",
      key,
      Date.now() + 900000,
    );
  return false;
}
async function sendCode(uid: number, kind: "verify" | "reset", to: string) {
  const code = String(randomInt(100000, 1000000));
  run(
    "INSERT OR REPLACE INTO codes VALUES(?,?,?,?,0)",
    uid,
    kind,
    salted(code, "kod" + uid),
    Date.now() + 1800000,
  );
  await smtp().sendMail({
    to,
    subject: "Staj Merkezi doğrulama kodu",
    text:
      "Doğrulama kodunuz " +
      code +
      "\n\nKod 30 dakika geçerlidir. Bu isteği siz yapmadıysanız iletiyi dikkate almayın.",
  });
}
export function useCode(uid: number, kind: string, code: string) {
  const c = one("SELECT * FROM codes WHERE uid=? AND kind=?", uid, kind);
  if (!c || Number(c.until) < Date.now() || Number(c.tries) >= 5) return false;
  if (!timingSafeEqual(salted(code, "kod" + uid), c.hash as Uint8Array)) {
    run("UPDATE codes SET tries=tries+1 WHERE uid=? AND kind=?", uid, kind);
    return false;
  }
  run("DELETE FROM codes WHERE uid=? AND kind=?", uid, kind);
  return true;
}
export const awaiting = (uid: unknown) =>
  !!one("SELECT uid FROM codes WHERE uid=? AND kind='verify'", Number(uid));
export type Account = {
  name: string;
  no: string;
  email: string;
  password: string;
  admin: number;
};
export function invalid(a: Account) {
  if (!/^[\p{L}][\p{L} .'’-]{3,79}$/u.test(a.name) || !/\s/.test(a.name))
    return "Adınızı ve soyadınızı yazın.";
  if (!valid(a.email) || (!demo && example(a.email)))
    return "Geçerli bir e-posta adresi yazın.";
  if (!a.admin && !/^\d{12}$/.test(a.no))
    return "Öğrenci numarası 12 rakam olmalı.";
  return weak(a.password, a.email, a.no);
}
export function create(a: Account, must = 0, verified = 0) {
  return atomic(() => {
    // Süresi içinde doğrulanmayan ve hiç kullanılmayan kayıt yer tutmaz.
    for (const old of all(
      "SELECT uid FROM codes WHERE kind='verify' AND until<? AND uid NOT IN (SELECT owner FROM apps)",
      Date.now(),
    )) {
      run("DELETE FROM users WHERE id=?", old.uid as number);
      run("DELETE FROM codes WHERE uid=?", old.uid as number);
    }
    if (
      one(
        "SELECT id FROM users WHERE lower(email)=? OR (no!='' AND no=?)",
        a.email,
        a.no,
      )
    )
      return 0;
    const id = Number(
      run(
        "INSERT INTO users(name,no,email,admin,verified,created,informed) VALUES(?,?,?,?,?,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)",
        a.name.replace(/\s+/g, " "),
        a.no,
        a.email,
        a.admin,
        verified,
      ).lastInsertRowid,
    );
    setPassword(id, a.password, must);
    return id;
  });
}
export const taken =
  "Bu e-posta veya öğrenci numarasıyla bir hesap var. Giriş yapın, parolanızı unuttuysanız yenileyin. Numaranızı başkası kullandıysa komisyona bildirin.";
export async function register(a: Account) {
  const problem = invalid(a);
  if (problem) return { error: problem };
  const id = create(a);
  if (!id) return { error: taken };
  if (!canMail()) return { id };
  try {
    await sendCode(id, "verify", a.email);
  } catch {
    run("DELETE FROM users WHERE id=?", id);
    run("DELETE FROM codes WHERE uid=?", id);
    return { error: "Doğrulama e-postası gönderilemedi. Adresi kontrol edin." };
  }
  return { id, verify: true };
}
export async function resend(uid: number, email: string) {
  await sendCode(uid, "verify", email);
}
export async function forgot(email: string) {
  const u = one("SELECT id,email FROM users WHERE lower(email)=?", email);
  if (u && !example(u.email))
    await sendCode(Number(u.id), "reset", String(u.email)).catch(() => {});
}
// Komisyon yetkisini yalnız başkan verir. Kod kişinin kendi adresine gider,
// böylece hem yetkisi hem adresin sahibi olduğu doğrulanır.
export function requestStaff(name: string, email: string) {
  const problem = invalid({
    name,
    email,
    no: "",
    admin: 2,
    password: "Kontrol-icin-uzun-7",
  });
  if (problem) return problem;
  run("DELETE FROM staff WHERE hash IS NULL AND at<datetime('now','-30 days')");
  if (
    one("SELECT id FROM users WHERE lower(email)=?", email) ||
    Number(one("SELECT count(*) n FROM staff WHERE hash IS NULL")?.n) >= 30
  )
    return "";
  if (
    run(
      "INSERT OR IGNORE INTO staff(email,name,role) VALUES(?,?,2)",
      email,
      name,
    ).changes
  )
    tellOffice("Komisyon yetkisi isteği · " + name);
  return "";
}
export async function inviteStaff(email: string, name: string, role: number) {
  if (!valid(email) || (!demo && example(email)))
    return { error: "Geçerli bir e-posta adresi yazın." };
  if (one("SELECT id FROM users WHERE lower(email)=?", email))
    return { error: "Bu e-postayla zaten bir hesap var." };
  const code = temporary();
  if (canMail())
    try {
      const home = process.env.STAJ_HOME_URL?.trim();
      await smtp().sendMail({
        to: email,
        subject: "Staj Merkezi komisyon daveti",
        text:
          "Staj Merkezi’nde komisyon hesabı açmanız için davet edildiniz.\n\nDavet kodunuz " +
          code +
          "\n\n" +
          (home ? home + "\n" : "") +
          "Giriş sayfasında Komisyon, ardından “Davet kodum var” seçeneğini açın. Kod 7 gün geçerlidir. Bu daveti beklemiyorsanız iletiyi dikkate almayın.",
      });
    } catch {
      return { error: "Davet e-postası gönderilemedi. Adresi kontrol edin." };
    }
  run(
    "INSERT OR REPLACE INTO staff(email,name,role,hash,until) VALUES(?,?,?,?,?)",
    email,
    name.slice(0, 80),
    role,
    salted(code, "davet" + email),
    Date.now() + 7 * 86400000,
  );
  return canMail() ? { sent: true } : { code };
}
export function joinStaff(code: string, a: Account) {
  const wrong = { error: "Davet kodu yanlış veya süresi dolmuş." };
  const s = one("SELECT * FROM staff WHERE email=?", a.email);
  const hash = salted(code, "davet" + a.email);
  if (!s?.hash || Number(s.until) < Date.now() || Number(s.tries) >= 8)
    return wrong;
  if (!timingSafeEqual(hash, s.hash as Uint8Array)) {
    run("UPDATE staff SET tries=tries+1 WHERE email=?", a.email);
    return wrong;
  }
  const account = { ...a, no: "", admin: Number(s.role) === 1 ? 1 : 2 };
  const problem = invalid(account);
  if (problem) return { error: problem };
  const id = create(account, 0, 1);
  if (!id) return { error: taken };
  run("DELETE FROM staff WHERE email=?", a.email);
  tellOffice("Komisyon hesabı açıldı · " + a.name);
  return { id };
}
export function firstChair(code: string, a: Account) {
  const real = setupCode();
  if (!real || code !== real) return { error: "Kurulum kodu yanlış." };
  const problem = invalid(a);
  if (problem) return { error: problem };
  const id = create(a, 0, 1);
  if (!id) return { error: taken };
  run("DELETE FROM setup");
  return { id };
}
