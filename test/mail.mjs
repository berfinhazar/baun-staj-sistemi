// Loopback-only SMTP fixture. No message leaves the test process.
import { createServer } from "node:net";
import { spawn } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import assert from "node:assert/strict";
import { unzipSync, strFromU8 } from "fflate";
let reject = true,
  message = "";
const mail = createServer((socket) => {
  socket.setEncoding("utf8");
  socket.write("220 localhost ready\r\n");
  let buffer = "",
    reading = false;
  socket.on("data", (data) => {
    buffer += data;
    while (buffer.includes("\r\n")) {
      const pos = buffer.indexOf("\r\n"),
        line = buffer.slice(0, pos);
      buffer = buffer.slice(pos + 2);
      if (reading && line !== ".") {
        message += line + "\r\n";
        continue;
      }
      let response = "250 OK";
      if (reading) {
        reading = false;
      } else if (line.startsWith("RCPT") && reject)
        response = "550 Mailbox unavailable";
      else if (line === "DATA") {
        reading = true;
        response = "354 Send message";
      } else if (line === "QUIT") {
        socket.end("221 bye\r\n");
        return;
      }
      socket.write(response + "\r\n");
    }
  });
});
mail.listen(0, "127.0.0.1");
await once(mail, "listening");
const server = spawn(
  process.execPath,
  [
    "node_modules/next/dist/bin/next",
    "start",
    "-H",
    "127.0.0.1",
    "-p",
    "33220",
  ],
  {
    stdio: "inherit",
    env: {
      ...process.env,
      STAJ_DEMO: "1",
      STAJ_DB: join(mkdtempSync(join(tmpdir(), "mail-test-")), "test.sqlite"),
      SMTP_URL: "smtp://127.0.0.1:" + mail.address().port,
      MAIL_FROM: "demo@example.invalid",
      TELEGRAM_BOT_TOKEN: "",
    },
  },
);
const url = "http://127.0.0.1:33220/api";
let cookie = "";
async function post(action, args) {
  const data = new FormData();
  data.append("action", action);
  for (const [k, v] of Object.entries(args))
    for (const val of [].concat(v)) data.append(k, val);
  return fetch(url, {
    method: "POST",
    headers: { cookie, "x-staj": "1" },
    body: data,
  });
}
const snapshot = async () =>
  (await (await fetch(url, { headers: { cookie } })).json()).rows.filter(
    (r) => r.id >= 2 && r.id <= 11,
  );
try {
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch(url)).ok) break;
    } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  cookie = (
    await post("login", { email: "hoca@example.test", password: "Demo-hoca" })
  ).headers
    .get("set-cookie")
    .split(";")[0];
  assert.ok((await post("address", { address: "office@example.invalid" })).ok);
  const selected = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
  assert.equal((await post("sendOffice", { selected })).ok, false);
  assert.equal(
    (await snapshot()).filter((r) => r.status === "approved").length,
    10,
  );
  reject = false;
  assert.ok((await post("sendOffice", { selected })).ok);
  assert.equal(
    (await snapshot()).filter((r) => r.status === "sent").length,
    10,
  );
  assert.match(message, /staj-burosu-ek-3\.xlsx/);
  const encoded = message
    .split(/Content-Disposition: attachment[^\r]+\r\n\r\n/)[1]
    .split("\r\n--")[0];
  const xml = strFromU8(
    unzipSync(Buffer.from(encoded, "base64"))["xl/worksheets/sheet1.xml"],
  );
  assert.equal(xml.match(/202313709\d{3}/g).length, 10);
  assert.equal((await post("sendOffice", { selected })).ok, false);
  console.log(
    "SMTP ret, 10 satırlık Excel teslimi ve çift gönderim engeli doğrulandı.",
  );
} finally {
  server.kill("SIGTERM");
  mail.close();
}
