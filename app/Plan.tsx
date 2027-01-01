import { work, nextDay, uploadBy } from "../lib/rules";
export function Plan({
  start,
  end,
  sat,
}: {
  start: string;
  end: string;
  sat: boolean;
}) {
  const dates: string[] = [];
  for (let d = start; d <= end; d = nextDay(d)) dates.push(d);
  const deadline = uploadBy(start);
  return (
    <div className="plan">
      <b>
        EK-1 için son yükleme günü · {deadline.split("-").reverse().join(".")}
      </b>
      <details open>
        <summary>İş günü dağılımı</summary>
        <div className="dayList">
          {dates.map((d) => {
            const value = work(d, sat);
            const reason =
              value === 1
                ? "İş günü"
                : [0, 6].includes(new Date(d).getUTCDay())
                  ? "Hafta sonu"
                  : "Tatil";
            return (
              <div key={d} className={value ? "included" : ""} title={reason}>
                <small>
                  {new Date(d).toLocaleDateString("tr-TR", {
                    day: "numeric",
                    month: "short",
                    timeZone: "UTC",
                  })}
                </small>
                {reason}
              </div>
            );
          })}
        </div>
      </details>
    </div>
  );
}
