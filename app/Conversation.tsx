"use client";
import { useEffect, useRef, useState } from "react";
import { type Question, type View } from "../lib/shared";
import { documentURL, documentParts } from "../lib/catalog";
export function Documents({ text }: { text: string }) {
  return (
    <>
      {documentParts(text).map((part, i) =>
        part.id === undefined ? (
          part.text
        ) : (
          <a key={i} download href={documentURL(part.id)} title="Belgeyi indir">
            {part.text}
          </a>
        ),
      )}
    </>
  );
}
const states: Record<string, string> = {
  open: "Doğrulama bekliyor",
  pending: "Komisyona iletildi",
  confirmed: "✓ Komisyon doğruladı",
  wrong: "Yanlış yanıt · düzeltme bekleniyor",
  corrected: "Komisyon düzeltti",
  answered: "Komisyon yanıtladı",
  outside: "Kapsam dışı",
};
function time(utc: string) {
  if (!utc) return "";
  return new Date(utc.replace(" ", "T") + "Z").toLocaleString("tr-TR", {
    timeZone: "Europe/Istanbul",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}
type Pair = { question: string; answer: string };
function Messages({ item, chair }: { item: Question; chair: boolean }) {
  const changed = item.original && item.original !== item.answer;
  return (
    <div className="pair">
      <small>{time(item.created)}</small>
      <div className="studentLine">{item.question}</div>
      {changed && (
        <details className="history">
          <summary>Önceki yanıt · geçersiz</summary>
          <s>{item.original}</s>
        </details>
      )}
      <div className="assistantLine">
        <b>
          {["corrected", "answered"].includes(item.status)
            ? "Staj komisyonu"
            : chair
              ? item.origin
              : "Staj asistanı"}
        </b>
        <div>
          <Documents
            text={
              item.answer ||
              (item.status === "wrong"
                ? "Komisyon önceki yanıtı yanlış işaretledi. Yeni yanıt bekleniyor."
                : "Bu soruyu komisyona ilettim. Yanıt gelince bildirim alacaksınız.")
            }
          />
        </div>
        <small className={item.status}>
          {states[item.status]} {item.version > 0 && time(item.updated)}
        </small>
      </div>
    </div>
  );
}
type Change = (action: string, id: number, data: FormData) => Promise<boolean>;
function Review({
  q,
  change,
  disabled,
}: {
  q: Question;
  change: Change;
  disabled: boolean;
}) {
  const [editing, edit] = useState(false),
    [shared, share] = useState(!!q.shared);
  async function act(action: string, data = new FormData()) {
    data.set("version", String(q.version));
    if (shared) data.set("shared", "on");
    if (await change(action, q.id, data)) edit(false);
  }
  return (
    <div className="review">
      <label>
        <input
          type="checkbox"
          checked={shared}
          onChange={(e) => share(e.target.checked)}
        />{" "}
        Genel yanıtı benzer sorularda kullan
      </label>
      <div className="row">
        {!!q.answer && !q.verified && (
          <button disabled={disabled} onClick={() => act("confirm")}>
            Doğru ✓
          </button>
        )}
        {!!q.answer && (
          <button
            className="light"
            disabled={disabled}
            onClick={() => act("wrong")}
          >
            Yanlış
          </button>
        )}
        <button className="light" onClick={() => edit(!editing)}>
          {editing ? "Vazgeç" : q.answer ? "Yanıtı düzenle" : "Yanıtla"}
        </button>
      </div>
      {editing && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            act("edit", new FormData(e.currentTarget));
          }}
        >
          <textarea
            name="note"
            required
            maxLength={4000}
            rows={4}
            autoFocus
            aria-label="Komisyon yanıtı"
            defaultValue={q.answer || q.original}
          />
          <button disabled={disabled}>Kaydet ve öğrenciye bildir</button>
        </form>
      )}
    </div>
  );
}
export function Conversation({
  v,
  refresh,
  close,
  compact = false,
}: {
  v: View;
  refresh: () => Promise<void>;
  close?: () => void;
  compact?: boolean;
}) {
  const chair = v.user?.admin === 1,
    student = v.user?.admin === 0;
  const [active, select] = useState<string | null>(null),
    [draft, type] = useState(""),
    [filter, find] = useState(""),
    [pendingOnly, only] = useState(false);
  const [guest, add] = useState<Pair[]>([]),
    [sending, send] = useState(""),
    [error, show] = useState(""),
    [loading, setLoading] = useState(false);
  const log = useRef<HTMLDivElement>(null);
  const recent = [
    ...new Map([...v.questions].reverse().map((q) => [q.thread, q])).values(),
  ].sort((a, b) => b.id - a.id);
  const waiting = (q: Question) => !q.verified && q.status !== "outside";
  const threads = recent.filter((t) =>
    v.questions.some(
      (q) =>
        t.thread === q.thread &&
        (!pendingOnly || waiting(q)) &&
        [q.student, q.studentNo, q.question, q.answer]
          .join(" ")
          .toLocaleLowerCase("tr")
          .includes(filter.toLocaleLowerCase("tr")),
    ),
  );
  const current = active === null ? threads[0]?.thread || "" : active;
  const messages = v.questions.filter((q) => q.thread === current).reverse();
  const last = messages.at(-1);
  useEffect(() => {
    const box = log.current;
    if (!box) return;
    const row = box.querySelector<HTMLElement>(".pair:last-child");
    box.scrollTop =
      row && row.offsetHeight > box.clientHeight
        ? box.scrollTop +
          row.getBoundingClientRect().top -
          box.getBoundingClientRect().top
        : box.scrollHeight;
  }, [current, last?.id, last?.version, sending, guest.length]);
  async function change(action: string, id: number, data: FormData) {
    if (loading) return false;
    show("");
    setLoading(true);
    data.set("action", action);
    data.set("id", String(id));
    try {
      const res = await fetch("/api", {
        method: "POST",
        headers: { "x-staj": "1" },
        body: data,
      });
      const out = await res.json();
      if (!res.ok) {
        show(out.error || "İşlem tamamlanamadı.");
        return false;
      }
      if (action === "ask") {
        if (student) select(out.thread);
        else
          add((prev) => [
            ...prev,
            { question: String(data.get("note")), answer: out.answer },
          ]);
        type("");
      }
      await refresh();
      return true;
    } catch {
      show("Bağlantıyı kontrol edin. İşlem durumu için konuşmayı yenileyin.");
      return false;
    } finally {
      send("");
      setLoading(false);
    }
  }
  async function ask(text: string) {
    if (!text.trim() || loading) return;
    const d = new FormData();
    d.set("thread", current);
    d.set("note", text.trim());
    send(text.trim());
    await change("ask", 0, d);
  }
  return (
    <article
      className={compact ? "chat messenger" : "messenger fullChat"}
      aria-label="Staj sohbeti"
    >
      <div className="row between">
        <h3>{chair ? "Öğrenci yazışmaları" : "Staj asistanı"}</h3>
        {close && (
          <button className="light" onClick={close} aria-label="Sohbeti kapat">
            ×
          </button>
        )}
      </div>
      {chair && (
        <>
          <input
            placeholder="Öğrenci, numara veya mesaj ara"
            value={filter}
            onChange={(e) => {
              find(e.target.value);
              select(null);
            }}
          />
          <label>
            <input
              type="checkbox"
              checked={pendingOnly}
              onChange={(e) => {
                only(e.target.checked);
                select(null);
              }}
            />{" "}
            İnceleme bekleyenler ({v.questions.filter(waiting).length})
          </label>
        </>
      )}
      {v.user && (
        <div className="threadPicker">
          <select
            aria-label="Konuşma geçmişi"
            disabled={loading}
            value={current}
            onChange={(e) => {
              select(e.target.value);
              show("");
            }}
          >
            {!chair && <option value="">Yeni sohbet</option>}
            {chair && !threads.length && (
              <option value="">Yazışma bulunamadı</option>
            )}
            {threads.map((t) => (
              <option key={t.thread} value={t.thread}>
                {chair ? t.student + " · " : ""}
                {t.question.slice(0, 44)} · {time(t.created)}
              </option>
            ))}
          </select>
          {student && (
            <button
              className="light"
              disabled={loading}
              onClick={() => {
                select("");
                type("");
                show("");
              }}
            >
              + Yeni
            </button>
          )}
        </div>
      )}
      {chair && last && (
        <b>
          {last.student} · {last.studentNo}
        </b>
      )}
      <div ref={log} className="chatLog" role="log" aria-live="polite">
        {!chair && !messages.length && !guest.length && (
          <>
            <div className="assistantLine">
              Merhaba! Staj başvurusu, tarihler ve belgeler hakkında soru
              sorabilirsiniz.
            </div>
            <div className="starter">
              {[
                "Ücretli staj için hangi belgeler gerekli?",
                "Staj kaç iş günü sürer?",
                "Defter şablonu nerede?",
              ].map((q) => (
                <button
                  className="light"
                  disabled={loading}
                  key={q}
                  onClick={() => ask(q)}
                >
                  {q}
                </button>
              ))}
            </div>
          </>
        )}
        {chair && !messages.length && <p>Bu seçim için mesaj yok.</p>}
        {messages.map((q) => (
          <div key={q.id}>
            <Messages item={q} chair={chair} />
            {chair && (
              <Review
                key={q.version}
                q={q}
                change={change}
                disabled={loading}
              />
            )}
          </div>
        ))}
        {guest.map((pair, i) => (
          <div key={i}>
            <div className="studentLine">{pair.question}</div>
            <div className="assistantLine">
              <Documents text={pair.answer} />
            </div>
          </div>
        ))}
        {sending && (
          <>
            <div className="studentLine">{sending}</div>
            <div className="assistantLine">Yanıt hazırlanıyor…</div>
          </>
        )}
      </div>
      {error && (
        <div className="warning" role="alert">
          {error}
        </div>
      )}
      {!chair && (
        <>
          <small>
            {student
              ? (v.chatModel ? "OpenAI ve yerel rehber" : "Yerel rehber") +
                " · Komisyon bu sohbeti görebilir. Kişisel bilgi yazmayın."
              : "Misafir sohbeti · Geçmiş ve komisyon yanıtı için giriş yapın."}
          </small>
          <form
            className="composer"
            onSubmit={(e) => {
              e.preventDefault();
              ask(draft);
            }}
          >
            <textarea
              aria-label="Mesaj"
              rows={2}
              maxLength={600}
              value={draft}
              disabled={loading}
              placeholder="Staj hakkında bir soru yazın…"
              onChange={(e) => type(e.target.value)}
              onKeyDown={(e) => {
                if (
                  e.key === "Enter" &&
                  !e.shiftKey &&
                  !e.nativeEvent.isComposing
                ) {
                  e.preventDefault();
                  ask(draft);
                }
              }}
            />
            <button disabled={loading || !draft.trim()}>Gönder</button>
          </form>
        </>
      )}
    </article>
  );
}
