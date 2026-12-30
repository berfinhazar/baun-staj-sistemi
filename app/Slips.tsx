import { useState } from "react";
import { ScanLine } from "lucide-react";
import type { RecordRow } from "../lib/shared";
type Item = {
  key: string;
  file: File;
  state: "wait" | "read" | "ok" | "look";
  text: string;
};
// Tarayıcıdan çıkan çok sayfalı PDF’i fişlere böler. Her sayfa bir fiştir.
async function split(files: File[]) {
  const out: Item[] = [];
  for (const file of files) {
    const add = (f: File, key: string) =>
      out.push({ key, file: f, state: "wait", text: "Sırada" });
    if (!/\.pdf$/i.test(file.name)) {
      add(file, file.name);
      continue;
    }
    const { PDFDocument } = await import("pdf-lib");
    const pdf = await PDFDocument.load(await file.arrayBuffer());
    const n = pdf.getPageCount();
    if (n === 1) add(file, file.name);
    else
      for (let i = 0; i < n; i++) {
        const one = await PDFDocument.create();
        one.addPage((await one.copyPages(pdf, [i]))[0]);
        const bytes = await one.save();
        add(
          new File([bytes as BlobPart], "fis-" + (i + 1) + ".pdf", {
            type: "application/pdf",
          }),
          file.name + " · sayfa " + (i + 1),
        );
      }
  }
  return out;
}
export function Slips({
  rows,
  refresh,
}: {
  rows: RecordRow[];
  refresh: () => Promise<void>;
}) {
  const [items, set] = useState<Item[]>([]),
    [busy, wait] = useState(false),
    [problem, tell] = useState("");
  const put = (key: string, x: Partial<Item>) =>
    set((list) => list.map((i) => (i.key === key ? { ...i, ...x } : i)));
  async function store(item: Item, id = 0) {
    put(item.key, { state: "read", text: "Okunuyor" });
    const f = new FormData();
    f.set("action", "slipAuto");
    f.set("id", String(id));
    f.set("Sicil", item.file);
    try {
      const res = await fetch("/api", {
        method: "POST",
        headers: { "x-staj": "1" },
        body: f,
      });
      const out = await res.json();
      if (out.error || out.unmatched)
        put(item.key, { state: "look", text: out.error || out.unmatched });
      else
        put(item.key, {
          state: "ok",
          text: [out.name, ...(out.flags || [])].join(" · "),
        });
    } catch {
      put(item.key, { state: "look", text: "Bağlantı kurulamadı." });
    }
  }
  async function start(files: File[]) {
    if (!files.length) return;
    wait(true);
    tell("");
    try {
      const list = await split(files);
      set(list);
      for (const item of list) await store(item);
      await refresh();
    } catch {
      tell("Dosya açılamadı. PDF veya JPG yükleyin.");
    } finally {
      wait(false);
    }
  }
  const open = rows.filter((r) =>
    [
      "active",
      "book",
      "redo",
      "accepted",
      "finalized",
      "done",
      "rejected",
      "objected",
    ].includes(r.status),
  );
  const done = items.filter((i) => i.state === "ok").length;
  return (
    <article className="slips">
      <h3>
        <ScanLine size={20} aria-hidden /> Sicil fişlerini toplu tara
      </h3>
      <p>
        Fişleri tarayıcıya koyup tek PDF olarak alın. Her sayfa bir fiş sayılır.
        Öğrenci numarası okunur, fiş doğru kayda eklenir ve zarf teslim alınmış
        olur. Defteri yüklenmemiş öğrencinin fişi alınmaz.
      </p>
      <label className="drop">
        Taranmış fişler · PDF veya JPG
        <input
          type="file"
          multiple
          disabled={busy}
          accept=".pdf,.jpg,.jpeg"
          onChange={(e) => {
            const files = [...(e.target.files || [])];
            e.target.value = "";
            void start(files);
          }}
        />
      </label>
      {problem && <p role="alert">{problem}</p>}
      {!!items.length && (
        <>
          <p role="status">
            <b>
              {done} / {items.length} fiş kaydedildi
            </b>
          </p>
          <ul className="slipList">
            {items.map((i) => (
              <li key={i.key} data-state={i.state}>
                <small>{i.key}</small>
                <div>{i.text}</div>
                {i.state === "look" && !busy && (
                  <select
                    aria-label={i.key + " için öğrenci seç"}
                    defaultValue=""
                    onChange={async (e) => {
                      wait(true);
                      await store(i, Number(e.target.value));
                      await refresh();
                      wait(false);
                    }}
                  >
                    <option value="">Öğrenciyi seçin</option>
                    {open.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name} · {r.no} · {r.company}
                      </option>
                    ))}
                  </select>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </article>
  );
}
