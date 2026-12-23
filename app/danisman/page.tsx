"use client";
import { useEffect, useState } from "react";
import type { RecordRow } from "../../lib/shared";
export default function Advisor() {
  const [rows, set] = useState<RecordRow[]>([]),
    [message, show] = useState("Yükleniyor…");
  async function refresh(excel = false) {
    try {
      const res = await fetch("/api?advisor" + (excel ? "&excel" : ""), {
        headers: { "x-advisor": location.hash.slice(1) },
        cache: "no-store",
      });
      if (!res.ok) throw Error();
      if (excel) {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(await res.blob());
        a.download = "tamamlanan.xlsx";
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      } else {
        const list = await res.json();
        set(list);
        show(list.length ? "" : "Henüz tamamlanmış staj yok.");
      }
    } catch {
      set([]);
      show("Bağlantı geçersiz veya süresi doldu.");
    }
  }
  useEffect(() => {
    refresh();
    const t = setInterval(() => refresh(), 30000);
    return () => clearInterval(t);
  }, []);
  return (
    <main>
      <article>
        <h2>Tamamlanan stajlar</h2>
        <p>Danışman görünümü · Salt okunur · 30 saniyede bir yenilenir</p>
        <p>{message}</p>
        {!!rows.length && (
          <>
            <button onClick={() => refresh(true)}>Excel indir ↓</button>
            <div style={{ overflowX: "auto" }}>
              <table>
                <thead>
                  <tr>
                    {[
                      "Ad",
                      "Soyad",
                      "Numara",
                      "Başlangıç",
                      "Bitiş",
                      "Firma",
                    ].map((x) => (
                      <th key={x}>{x}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={i}>
                      <td>{r.name.split(" ").slice(0, -1).join(" ")}</td>
                      <td>{r.name.split(" ").at(-1)}</td>
                      <td>{r.no}</td>
                      <td>{r.start}</td>
                      <td>{r.end}</td>
                      <td>{r.company}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </article>
    </main>
  );
}
