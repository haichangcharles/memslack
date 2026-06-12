// Time formatting helpers matching Slack's conventions.

const TIME_FMT = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
const WEEKDAY_FMT = new Intl.DateTimeFormat('en-US', { weekday: 'long' });
const DAY_FMT = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
const DAY_YEAR_FMT = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
const SHORT_FMT = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });
const FULL_FMT = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

export function fmtTime(ts: number): string {
  return TIME_FMT.format(ts); // "2:34 PM"
}

export function dayKey(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

function startOfDay(ts: number): number {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/** Day-divider label: "Today" | "Yesterday" | "Monday, June 9th" | with year when older */
export function fmtDayDivider(ts: number): string {
  const today = startOfDay(Date.now());
  const day = startOfDay(ts);
  if (day === today) return 'Today';
  if (day === today - 86400_000) return 'Yesterday';
  const d = new Date(ts);
  const withinWeek = today - day < 6 * 86400_000;
  if (withinWeek) return WEEKDAY_FMT.format(d);
  const sameYear = d.getFullYear() === new Date().getFullYear();
  const base = (sameYear ? DAY_FMT : DAY_YEAR_FMT).format(d);
  return addOrdinal(base, d.getDate());
}

function addOrdinal(label: string, day: number): string {
  const suffix = day % 10 === 1 && day !== 11 ? 'st'
    : day % 10 === 2 && day !== 12 ? 'nd'
    : day % 10 === 3 && day !== 13 ? 'rd' : 'th';
  return label.replace(new RegExp(`\\b${day}\\b`), `${day}${suffix}`);
}

/** Sidebar/list compact stamp: time for today, weekday within week, else "Jun 9" */
export function fmtCompact(ts: number): string {
  const today = startOfDay(Date.now());
  const day = startOfDay(ts);
  if (day === today) return fmtTime(ts);
  if (day === today - 86400_000) return 'Yesterday';
  if (today - day < 6 * 86400_000) return WEEKDAY_FMT.format(ts);
  const sameYear = new Date(ts).getFullYear() === new Date().getFullYear();
  return (sameYear ? SHORT_FMT : FULL_FMT).format(ts);
}

/** "Last reply 2 hours ago" style relative stamp */
export function fmtRelative(ts: number): string {
  const diff = Date.now() - ts;
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return 'just now';
  if (mins === 1) return '1 minute ago';
  if (mins < 60) return `${mins} minutes ago`;
  const hours = Math.floor(mins / 60);
  if (hours === 1) return '1 hour ago';
  if (hours < 24) return `${hours} hours ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'yesterday';
  if (days < 7) return `${days} days ago`;
  return fmtCompact(ts);
}

/** Local time for a user's timezone, e.g. "2:34 PM local time" */
export function fmtLocalTime(timezone: string): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      hour: 'numeric', minute: '2-digit', hour12: true, timeZone: timezone,
    }).format(new Date());
  } catch {
    return fmtTime(Date.now());
  }
}
