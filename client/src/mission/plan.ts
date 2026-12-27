/** Repeat buys: dates and calendar reminders. Nothing here buys anything. */
export const RHYTHMS = {
  day: { label: "Every day", each: "day", seconds: 86_400, rule: "FREQ=DAILY" },
  week: { label: "Every week", each: "week", seconds: 604_800, rule: "FREQ=WEEKLY" },
  fortnight: { label: "Every 2 weeks", each: "two weeks", seconds: 1_209_600, rule: "FREQ=WEEKLY;INTERVAL=2" },
  month: { label: "Every month", each: "month", seconds: 2_592_000, rule: "FREQ=MONTHLY" },
} as const;
export type Rhythm = keyof typeof RHYTHMS;

/** Day of the last buy, counting the first one as `start`. Months keep the same day, so start on the 28th or earlier. */
export function lastBuy(start: Date, every: Rhythm, count: number): Date {
  const d = new Date(start);
  const n = Math.max(0, count - 1);
  if (every === "month") d.setMonth(d.getMonth() + n);
  else d.setDate(d.getDate() + n * (every === "day" ? 1 : every === "week" ? 7 : 14));
  return d;
}

/** Tomorrow at 9 in the morning, local time. Moved to the 1st when a monthly plan would land on a day some months don't have. */
export function firstBuy(now: Date, every: Rhythm): Date {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 9);
  if (every === "month" && d.getDate() > 28) d.setMonth(d.getMonth() + 1, 1);
  return d;
}

const two = (n: number) => String(n).padStart(2, "0");
const local = (d: Date) => `${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}T${two(d.getHours())}${two(d.getMinutes())}00`;
const text = (s: string) => s.replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\r?\n/g, "\\n");
/** Calendar files wrap at 75 bytes. Every character used here is one byte. */
const fold = (line: string) => line.replace(/.{73}(?=.)/g, "$&\r\n ");

/** A repeating calendar reminder, as the text of an .ics file. */
export function reminders({ start, every, count, title, notes, url, now }: { start: Date; every: Rhythm; count: number; title: string; notes: string; url: string; now: Date }): string {
  const end = new Date(start.getTime() + 15 * 60_000);
  return [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//HERO//Repeat buys//EN", "BEGIN:VEVENT",
    `UID:hero-${now.getTime()}@herobase.io`,
    `DTSTAMP:${now.toISOString().replace(/[-:]|\.\d+/g, "")}`,
    `DTSTART:${local(start)}`, `DTEND:${local(end)}`, `RRULE:${RHYTHMS[every].rule};COUNT=${count}`,
    `SUMMARY:${text(title)}`, `DESCRIPTION:${text(notes)}`, `URL:${url}`,
    "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${text(title)}`, "TRIGGER:PT0M", "END:VALARM",
    "END:VEVENT", "END:VCALENDAR", "",
  ].map(fold).join("\r\n");
}
