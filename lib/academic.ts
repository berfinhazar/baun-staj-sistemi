import { createHash } from "node:crypto";
export const source = "https://oidb.balikesir.edu.tr/akademik-takvim";
const reviewed =
  "https://baunwebapi.balikesir.edu.tr/uploads/1787731251412.pdf";
const digest =
  "705c2219ebc6494b0ba4e21c5a1418a65d4086408251da0c0ec35d3930f44758";
export function checkIndex(html: string) {
  const links = Array.from(
    html.matchAll(
      /<a\b[^>]*href=["'](https:\/\/baunwebapi\.balikesir\.edu\.tr\/uploads\/\d+\.pdf)["'][^>]*>([\s\S]*?)<\/a>/gi,
    ),
    (m) => ({
      url: m[1],
      title: m[2].replace(/<[^>]*>/g, "").replace(/\s+/g, " "),
    }),
  );
  const latest = links
    .filter((x) => /20\d\d\s*[-–]\s*20\d\d.*Akademik Takvimi/i.test(x.title))
    .sort((a, b) => b.title.trim().localeCompare(a.title.trim()))[0];
  return !latest ? "offline" : latest.url === reviewed ? "known" : "changed";
}
type State = "checked" | "offline" | "changed";
let report: Promise<State> | undefined,
  expires = 0;
export function calendarStatus() {
  if (report && expires > Date.now()) return report;
  expires = Date.now() + 86400000;
  report = (async (): Promise<State> => {
    try {
      const opts = {
        signal: AbortSignal.timeout(7500),
        redirect: "error" as const,
        cache: "no-store" as const,
      };
      const page = await fetch(source, opts);
      if (!page.ok) throw Error();
      const result = checkIndex(await page.text());
      if (result === "changed") return result;
      if (result !== "known") throw Error();
      const doc = await fetch(reviewed, opts);
      if (!doc.ok || !doc.headers.get("content-type")?.includes("pdf"))
        throw Error();
      return createHash("sha256")
        .update(new Uint8Array(await doc.arrayBuffer()))
        .digest("hex") === digest
        ? "checked"
        : "changed";
    } catch {
      expires = Date.now() + 900000;
      return "offline";
    }
  })();
  return report;
}
