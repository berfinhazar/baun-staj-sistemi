import test from "node:test";
import assert from "node:assert/strict";
import { deflateSync } from "node:zlib";
import { readdirSync, readFileSync } from "node:fs";
import { harmless } from "../lib/guard";
import { letter, outsideText, smtp } from "../lib/services";
import { stages } from "../lib/shared";
const wrap = (dict: string, body: Buffer) =>
  Buffer.concat([
    Buffer.from("%PDF-1.5\n1 0 obj\n<<" + dict + ">>\nstream\n"),
    body,
    Buffer.from("\nendstream\nendobj\n"),
  ]);
test("açılınca büyüyen dosyalar işlenmez, normal belgeler geçer", async () => {
  const big = deflateSync(Buffer.alloc(200 * 1024 * 1024));
  assert.ok(big.length < 250_000);
  for (const dict of [
    "/Type/ObjStm/Filter/FlateDecode",
    "/Filter/Fl#61teDecode",
    "/Filter 5 0 R",
    "/Subtype/Image/Filter/FlateDecode",
    "/Filter[/FlateDecode/FlateDecode]",
  ])
    assert.equal(await harmless(wrap(dict, big), "pdf"), false, dict);
  const jpg = (w: number, h: number) => {
    const b = Buffer.from("ffd8ffc0001108000000000301", "hex");
    b.writeUInt16BE(h, 7);
    b.writeUInt16BE(w, 9);
    return b;
  };
  assert.equal(await harmless(jpg(65000, 65000), "jpg"), false);
  assert.equal(await harmless(jpg(4000, 3000), "jpg"), true);
  for (const f of readdirSync("belgeler/ornek").filter((f) =>
    f.endsWith(".pdf"),
  ))
    assert.ok(await harmless(readFileSync("belgeler/ornek/" + f), "pdf"), f);
});
test("dış kanala sonuç gider, kişisel ayrıntı gitmez", () => {
  const say = (s: string) => outsideText("Gizli Firma · " + s);
  assert.match(
    say(stages.approved),
    /^Staj evraklarınız doğru olarak onaylanmıştır\./,
  );
  assert.match(say(stages.revise + " · TC hatalı"), /eksiklikler/);
  assert.match(say(stages.active + " · Belge aslı istendi · EK-1"), /aslını/);
  assert.match(
    outsideText("Komisyon sorunuzu yanıtladı. “Annem hasta”"),
    /^Sorunuz cevaplanmıştır\./,
  );
  for (const s of Object.values(stages))
    assert.doesNotMatch(say(s + " · TC hatalı"), /Gizli|TC/);
});
test("e-postaya yanıt girer, soru ve kişisel bilgi girmez", () => {
  const say = (a: string) =>
    letter(0, "Komisyon sorunuzu yanıtladı. “Annem hasta” · " + a).text;
  assert.match(say("Defter tek PDF olarak yüklenir."), /tek PDF/);
  assert.doesNotMatch(say("Defter tek PDF olarak yüklenir."), /Annem/);
  assert.doesNotMatch(say("Beni 0532 111 22 33 numaradan arayın."), /0532/);
  const office = letter(0, "Yeni soru · Annem hasta");
  assert.equal(office.subject, "Staj Merkezi · Yeni soru");
  assert.doesNotMatch(office.text, /Annem/);
});
test("Brevo yalnız HTTPS ile çağrılır, örnek adrese ileti çıkmaz", async () => {
  process.env.BREVO_API_KEY = "deneme";
  const real = globalThis.fetch;
  let active = false;
  let sent: { url: string; body: string }[] = [];
  globalThis.fetch = (async (url: string, init: RequestInit) => {
    if (String(url).endsWith("/senders"))
      return Response.json({ senders: [{ email: "a@okul.example", active }] });
    sent.push({ url: String(url), body: String(init.body) });
    return new Response("{}", { status: 201 });
  }) as typeof fetch;
  try {
    const post = smtp({ user: "a@okul.example", host: "", port: 0, pass: "" });
    const mail = { subject: "Konu", text: "Metin" };
    // Doğrulanmamış gönderen sessizce geçmez, doğrulanınca hemen çalışır.
    await assert.rejects(post.sendMail({ to: "b@okul.example", ...mail }), {
      code: "BREVO_SENDER",
    });
    assert.equal(sent.length, 0);
    active = true;
    await post.sendMail({ to: "b@okul.example", ...mail });
    await assert.rejects(post.sendMail({ to: "b@example.test", ...mail }));
  } finally {
    globalThis.fetch = real;
    delete process.env.BREVO_API_KEY;
  }
  assert.equal(sent.length, 1);
  assert.match(sent[0].url, /^https:\/\/api\.brevo\.com\//);
  assert.equal(JSON.parse(sent[0].body).sender.email, "a@okul.example");
});
