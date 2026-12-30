"use client";
import {
  MessagesSquare,
  Plus,
  Send,
  History,
  ChevronDown,
  X,
  MessageCircle,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  forwarded,
  nearly,
  official,
  type Question,
  type View,
} from "../lib/shared";
import { similar } from "../lib/similar";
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
  system: "Başvuru kaydından",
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
              (item.answer && item.status === "pending"
                ? nearly(item.answer) + forwarded
                : item.answer) ||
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
  others,
}: {
  q: Question;
  others: Question[];
  change: Change;
  disabled: boolean;
}) {
  const [editing, edit] = useState(false),
    [shared, share] = useState(!!q.shared),
    [also, include] = useState<number[]>([]);
  async function act(action: string, data = new FormData()) {
    data.set("version", String(q.version));
    if (shared) data.set("shared", "on");
    if (action !== "wrong")
      also.forEach((id) => data.append("also", String(id)));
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
      {!!others.length && (
        <fieldset className="similar">
          <legend>
            Benzer {others.length} soru bekliyor. Aynı yanıtı onlara da gönder:
          </legend>
          {others.map((o) => (
            <label key={o.id}>
              <input
                type="checkbox"
                checked={also.includes(o.id)}
                onChange={(e) =>
                  include(
                    e.target.checked
                      ? [...also, o.id]
                      : also.filter((i) => i !== o.id),
                  )
                }
              />{" "}
              {o.question} <small>{o.student}</small>
            </label>
          ))}
          {others.length > 1 && (
            <button
              type="button"
              className="link"
              onClick={() =>
                include(
                  also.length === others.length ? [] : others.map((o) => o.id),
                )
              }
            >
              {also.length === others.length ? "Seçimi kaldır" : "Hepsini seç"}
            </button>
          )}
        </fieldset>
      )}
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
  initialThread = null,
}: {
  v: View;
  refresh: () => Promise<void>;
  close?: () => void;
  compact?: boolean;
  initialThread?: string | null;
}) {
  const chair = v.user?.admin === 1,
    student = v.user?.admin === 0;
  const [active, select] = useState<string | null>(initialThread),
    [draft, type] = useState(""),
    [filter, find] = useState(""),
    [pendingOnly, only] = useState(false);
  const [guestThreads, saveGuests] = useState<Pair[][]>([]);
  const [guestIndex, setGuestIndex] = useState(-1);
  const guest = guestThreads[guestIndex] || [];
  const [expanded, expand] = useState(true),
    [term, search] = useState("");
  const [sending, send] = useState(""),
    [error, show] = useState(""),
    [loading, setLoading] = useState(false);
  const log = useRef<HTMLDivElement>(null);
  const grouped = new Map<string, Question[]>();
  for (const q of v.questions) {
    const group = grouped.get(q.thread);
    if (group) group.push(q);
    else grouped.set(q.thread, [q]);
  }
  const recent = Array.from(grouped.values(), (items) => items[0]);
  const waiting = (q: Question) =>
    !q.verified && !["outside", "system"].includes(q.status);
  const threads = recent.filter((t) =>
    grouped
      .get(t.thread)!
      .some(
        (q) =>
          (!pendingOnly || waiting(q)) &&
          [q.student, q.studentNo, q.question, q.answer]
            .join(" ")
            .toLocaleLowerCase("tr")
            .includes(filter.toLocaleLowerCase("tr")),
      ),
  );
  const current = active === null ? threads[0]?.thread || "" : active;
  const messages = [...(grouped.get(current) ?? [])].reverse();
  const last = messages.at(-1);
  useEffect(() => {
    const box = log.current;
    if (!box) return;
    const row = box.querySelectorAll<HTMLElement>(".pair");
    const latest = row.item(row.length - 1);
    box.scrollTop =
      latest && latest.offsetHeight > box.clientHeight
        ? box.scrollTop +
          latest.getBoundingClientRect().top -
          box.getBoundingClientRect().top
        : box.scrollHeight;
  }, [current, last?.id, last?.version, sending, guest.length, guestIndex]);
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
        else {
          const pair = {
            question: String(data.get("note")),
            answer: out.answer,
          };
          if (guestIndex === -1) {
            saveGuests((prev) => [[pair], ...prev]);
            setGuestIndex(0);
          } else
            saveGuests((prev) =>
              prev.map((items, i) =>
                i === guestIndex ? [...items, pair] : items,
              ),
            );
        }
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
    if (!student) d.set("previous", guest.at(-1)?.question || "");
    d.set("thread", current);
    d.set("note", text.trim());
    send(text.trim());
    await change("ask", 0, d);
  }
  const history = student
    ? recent.map((t) => {
        const items = grouped.get(t.thread)!;
        return {
          key: t.thread,
          title: items.at(-1)?.question || t.question,
          meta: time(t.created) + " · " + items.length + " soru",
          content: items,
          active: current === t.thread,
        };
      })
    : guestThreads.map((items, i) => ({
        key: String(i),
        title: items[0].question,
        meta: items.length + " soru",
        content: items,
        active: guestIndex === i,
      }));
  const results = history.filter((h) =>
    h.content.some((m) =>
      (m.question + " " + m.answer)
        .toLocaleLowerCase("tr")
        .includes(term.trim().toLocaleLowerCase("tr")),
    ),
  );
  function switchChat(key: string) {
    if (student) select(key);
    else setGuestIndex(key === "" ? -1 : Number(key));
    show("");
    type("");
    search("");
  }
  return (
    <article
      className={compact ? "chat messenger" : "messenger fullChat"}
      aria-label="Staj sohbeti"
    >
      <div className="chatHead">
        <MessagesSquare size={24} />
        <h3>{chair ? "Öğrenci yazışmaları" : "Staj asistanı"}</h3>
        {!chair && (
          <button
            aria-label="Yeni sohbet"
            disabled={loading}
            onClick={() => switchChat("")}
          >
            <Plus size={17} /> Yeni
          </button>
        )}
        {close && (
          <button className="light" onClick={close} aria-label="Sohbeti kapat">
            <X size={17} />
          </button>
        )}
      </div>
      <div className={chair ? "desk" : "solo"}>
        {chair && (
          <div className="deskSide">
            <input
              type="search"
              aria-label="Yazışmalarda ara"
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
            <div className="threadList" role="group" aria-label="Yazışmalar">
              {threads.slice(0, 200).map((t) => {
                const n = grouped.get(t.thread)!.filter(waiting).length;
                return (
                  <button
                    key={t.thread}
                    type="button"
                    disabled={loading}
                    aria-pressed={current === t.thread}
                    onClick={() => {
                      select(t.thread);
                      show("");
                    }}
                  >
                    <b>{t.student}</b>
                    <time>{time(t.created)}</time>
                    <p>{t.question}</p>
                    {!!n && <i className="chip look">{n} inceleme bekliyor</i>}
                  </button>
                );
              })}
              {!threads.length && <p>Yazışma bulunamadı.</p>}
            </div>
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
            </div>
          </div>
        )}
        <div className="deskMain">
          {chair && last && (
            <b>
              {last.student} · {last.studentNo}
            </b>
          )}
          <div ref={log} className="chatLog" role="log" aria-live="polite">
            {!chair && !messages.length && !guest.length && (
              <>
                <div className="assistantLine">
                  <b>BAÜN · Staj asistanı</b>Merhaba! Başvuru, teslim tarihleri
                  veya staj defteriyle ilgili ne öğrenmek istersin?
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
                <details className="officialList">
                  <summary>Bölümün yanıtladığı 8 soru</summary>
                  <div className="starter">
                    {official.map(([q]) => (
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
                </details>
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
                    others={
                      q.verified || ["outside", "system"].includes(q.status)
                        ? []
                        : v.questions
                            .filter(
                              (o) =>
                                o.id !== q.id &&
                                waiting(o) &&
                                similar(o.question, q.question),
                            )
                            .slice(0, 20)
                    }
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
        </div>
      </div>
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
            <button aria-label="Gönder" disabled={loading || !draft.trim()}>
              <Send size={19} />
            </button>
          </form>
          <section className="recentChats">
            <button
              className="historyToggle"
              aria-expanded={expanded}
              onClick={() => expand(!expanded)}
            >
              <History size={17} />
              Geçmiş sohbetler ({history.length})<ChevronDown size={17} />
            </button>
            {expanded && (
              <div className="historyItems">
                {!history.length ? (
                  <small>
                    {student
                      ? "Yeni sohbetlerin burada görünecek."
                      : "Bu oturumdaki konuşmalar burada görünür."}
                  </small>
                ) : (
                  <>
                    {(!compact || history.length > 2) && (
                      <input
                        type="search"
                        placeholder="Sohbetlerde ara"
                        aria-label="Sohbetlerde ara"
                        value={term}
                        onChange={(e) => search(e.target.value)}
                      />
                    )}
                    {!results.length && (
                      <small>Eşleşen sohbet bulunamadı.</small>
                    )}
                    {results.map((h) => (
                      <button
                        key={h.key}
                        disabled={loading}
                        title={h.title}
                        aria-pressed={h.active}
                        onClick={() => switchChat(h.key)}
                      >
                        <MessageCircle size={16} />
                        <div>{h.title}</div>
                        <small>{h.meta}</small>
                      </button>
                    ))}
                  </>
                )}
              </div>
            )}
          </section>
        </>
      )}
    </article>
  );
}
