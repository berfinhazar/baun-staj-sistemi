import { all, atomic, run, tellOffice } from "./db";
import { bookDue, nextDay, resultsDue } from "./rules";
// Günlük hatırlatmalar. Her biri aynı başvuru için bir kez gider.
const show = (s: string) => s.split("-").reverse().join(".");
const plus = (s: string, n: number) => {
  let d = s;
  for (let i = 0; i < n; i++) d = nextDay(d);
  return d;
};
const once = (app: number, kind: string) =>
  !!run("INSERT OR IGNORE INTO reminders(app,kind) VALUES(?,?)", app, kind)
    .changes;
export function remind(today: string) {
  atomic(() => {
    for (const r of all(
      "SELECT id,owner,company,start,end,abroad,insured,status FROM apps WHERE status IN ('active','redo')",
    )) {
      const id = Number(r.id),
        start = String(r.start),
        end = String(r.end);
      const say = (kind: string, text: string) => {
        if (once(id, kind))
          run(
            "INSERT INTO notes(owner,message) VALUES(?,?)",
            r.owner,
            r.company + " · " + text,
          );
      };
      if (
        !r.abroad &&
        r.insured !== 1 &&
        start >= today &&
        start <= plus(today, 3)
      )
        say(
          "sigorta",
          "Stajın " +
            show(start) +
            " günü başlıyor. e-Devlet’te işe giriş bildirgeni kontrol edip panelinden bildir.",
        );
      const due = bookDue(end);
      if (r.status === "active" && end < today)
        say(
          "defter",
          "Stajın bitti. Defterini tek PDF olarak yükleyebilirsin." +
            (due ? " Son gün " + show(due) + "." : ""),
        );
      if (due && today <= due && plus(today, 7) >= due)
        say("defter-son", "Defter tesliminin son günü " + show(due) + ".");
    }
    // Yönerge md. 7/ğ: sonuçlar güz sınavlarından en geç 15 gün önce açıklanır.
    const waiting: Record<string, number> = {};
    for (const r of all(
      "SELECT end FROM apps WHERE status IN ('book','accepted')",
    )) {
      const due = resultsDue(String(r.end));
      if (due && plus(today, 14) >= due) waiting[due] = (waiting[due] || 0) + 1;
    }
    for (const [due, n] of Object.entries(waiting))
      if (once(0, "sonuc-" + due))
        tellOffice(
          n +
            " stajın sonucu bekliyor. Açıklama için son gün " +
            show(due) +
            " (yönerge md. 7/ğ).",
        );
  });
}
