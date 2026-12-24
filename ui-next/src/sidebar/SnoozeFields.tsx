import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useTimes } from "../format/times";
import { t } from "../strings/strings";
import styles from "./Feedback.module.css";

/**
 * The fields of the snooze dialog (SIDEBAR-SNOOZE-01): for a while, or until a moment. onWake hears how to work out when the thread wakes, or
 * null while they name no moment to come. A while counts from the press of Snooze, not from when it was typed.
 */
export function SnoozeFields({ onWake }: { readonly onWake: (wake: (() => number | null) | null) => void }) {
  const [until, setUntil] = useState(false);
  const [amount, setAmount] = useState("1");
  const [unit, setUnit] = useState(60);
  const [date, setDate] = useState("");
  const [now, setNow] = useState(Date.now);
  const times = useTimes();
  const duration = Number(amount) * unit * 60_000;
  const wake = until ? new Date(date).getTime() : now + duration;
  const valid = Number.isFinite(new Date(wake).getTime()) && wake > now && (until || Number.isInteger(Number(amount)));
  const first = useRef<HTMLInputElement>(null);
  useLayoutEffect(() => first.current?.focus(), []);
  useLayoutEffect(() => {
    onWake(!valid ? null : () => {
      const at = Date.now();
      if (!until) return at + duration;
      if (wake > at) return wake;
      setNow(at);
      return null;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- The dialog's own function is a new one on every draw.
  }, [until, valid, wake, duration]);
  useEffect(() => {
    if (!until || !valid) return;
    const timer = setTimeout(() => setNow(Date.now()), Math.min(60_000, Math.max(0, wake - Date.now())));
    return () => clearTimeout(timer);
  }, [until, valid, wake, now]);
  return (
    <>
      <div className={styles.fields}>
        <label><input ref={first} type="radio" name="way" data-tb="snooze.for" checked={!until} onChange={() => setUntil(false)} />{t("sidebar.snooze.for")}</label>
        <input type="number" min={1} step={1} disabled={until} aria-label={t("sidebar.snooze.amount")} value={amount} onChange={event => setAmount(event.target.value)} />
        <select disabled={until} aria-label={t("sidebar.snooze.for")} value={unit} onChange={event => setUnit(Number(event.target.value))}>
          <option value={1}>{t("sidebar.snooze.minutes")}</option><option value={60}>{t("sidebar.snooze.hours")}</option><option value={1440}>{t("sidebar.snooze.days")}</option>
        </select>
      </div>
      <div className={styles.fields}>
        <label><input type="radio" name="way" data-tb="snooze.until" checked={until} onChange={() => { setNow(Date.now()); setUntil(true); }} />{t("sidebar.snooze.until")}</label>
        <input type="datetime-local" disabled={!until} aria-label={t("sidebar.snooze.dateTime")} value={date} onChange={event => setDate(event.target.value)} />
      </div>
      <p data-tb="snooze.wakes">{valid ? t("sidebar.snooze.wakes", { date: times.full(wake) }) : t(until ? "sidebar.snooze.past" : "sidebar.snooze.whole")}</p>
    </>
  );
}
