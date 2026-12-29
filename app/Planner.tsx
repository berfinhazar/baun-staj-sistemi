import { useState, useEffect } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { iso, work, windows, calendar } from "../lib/rules";
const fmt = (s: string) =>
  new Date(s).toLocaleDateString("tr-TR", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
export function Planner({
  start,
  choose,
  sat,
  toggle,
  today,
}: {
  start: string;
  choose: (v: string) => void;
  sat: boolean;
  toggle: (v: boolean) => void;
  today: string;
}) {
  const [source, setSource] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/takvim", { signal: controller.signal })
      .then((r) => r.json())
      .then((x) => setSource(x.state))
      .catch(() => {
        if (!controller.signal.aborted) setSource("offline");
      });
    return () => controller.abort();
  }, []);
  const [cursor, move] = useState("");
  const year =
    Object.keys(windows)
      .map(Number)
      .find((y) => !windows[y][1] || windows[y][1] >= today) ?? 2027;
  const selected =
    cursor || (windows[Number(start.slice(0, 4))] ? start : windows[year][0]);
  useEffect(() => {
    move("");
  }, [start]);
  const month = selected.slice(0, 7) + "-01";
  const date = new Date(month);
  const y = date.getUTCFullYear(),
    m = date.getUTCMonth();
  const offset = (date.getUTCDay() + 6) % 7;
  const shift = (dir: number) => iso(new Date(Date.UTC(y, m + dir, 1)));
  const end = calendar(start, sat);
  const deadline = start
    ? iso(new Date(Date.parse(start) - 20 * 86400000))
    : "";
  const range = windows[y];
  const available = (s: string) =>
    range &&
    s >= range[0] &&
    s.slice(5, 7) <= "09" &&
    work(s, sat) === 1 &&
    (!range[1] || calendar(s, sat) <= range[1]);
  const monthName = date.toLocaleDateString("tr-TR", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  return (
    <section className="monthSheet" aria-label="Staj planlayıcı">
      <div className="sheetTitle">
        Staj planlayıcı <a href="#takvim">Ayrıntılı hesapla ↘</a>
      </div>
      <div className="monthNav">
        <h2>{monthName}</h2>
        <button
          aria-label="Önceki ay"
          disabled={month <= "2023-01-01"}
          onClick={() => move(shift(-1))}
        >
          <ChevronLeft size={18} />
        </button>
        <button
          aria-label="Sonraki ay"
          disabled={
            month >= Math.max(...Object.keys(windows).map(Number)) + "-12-01"
          }
          onClick={() => move(shift(1))}
        >
          <ChevronRight size={18} />
        </button>
      </div>
      <div className="monthGrid">
        {["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"].map((x) => (
          <small key={x}>{x}</small>
        ))}
        {Array.from(
          { length: new Date(Date.UTC(y, m + 1, 0)).getUTCDate() },
          (_, i) => {
            const d = month.slice(0, 8) + String(i + 1).padStart(2, "0"),
              marked = d >= start && d <= end && !!work(d, sat);
            return (
              <button
                key={d}
                type="button"
                style={i === 0 ? { gridColumnStart: offset + 1 } : undefined}
                aria-label={fmt(d) + " " + y}
                disabled={!available(d)}
                aria-pressed={d === start}
                className={
                  d === start || d === end ? "edge" : marked ? "within" : ""
                }
                onClick={() => {
                  move("");
                  choose(d);
                }}
              >
                {i + 1}
              </button>
            );
          },
        )}
      </div>
      <label>
        <input
          type="checkbox"
          checked={sat}
          onChange={(e) => toggle(e.target.checked)}
        />{" "}
        Cumartesi dahil
      </label>
      <div className="monthNote" aria-live="polite">
        {start && end ? (
          <>
            <b>
              {fmt(start)} – {fmt(end)}
            </b>{" "}
            · EK-1 en geç {fmt(deadline)}
            {deadline < today ? " (süre geçti)" : ""}
          </>
        ) : (
          "20 iş günlük staj için başlangıç gününü seç."
        )}
        {source === "changed" && (
          <small role="alert">
            Akademik takvim değişti. Tarihleri{" "}
            <a
              target="_blank"
              href="https://oidb.balikesir.edu.tr/akademik-takvim"
            >
              Öğrenci İşleri
            </a>{" "}
            ile doğrula.
          </small>
        )}
        {source === "offline" && (
          <small>Canlı kontrol yapılamadı. Kayıtlı takvim kullanılıyor.</small>
        )}
        {!range?.[1] && (
          <small>Güz başlangıcı kesinleşene kadar tarihler tahminidir.</small>
        )}
      </div>
    </section>
  );
}
