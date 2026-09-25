/** Date in formato YYYY-MM-DD nel fuso orario del processo (TZ). */
export function isoDay(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function daysAgo(n: number, from = new Date()): Date {
  const d = new Date(from);
  d.setDate(d.getDate() - n);
  return d;
}

/** Finestre di confronto: ultimi 7 giorni completi (fino a ieri) vs i 7 precedenti. */
export function windows(now = new Date()) {
  return {
    current: [isoDay(daysAgo(7, now)), isoDay(daysAgo(1, now))] as [string, string],
    previous: [isoDay(daysAgo(14, now)), isoDay(daysAgo(8, now))] as [string, string],
  };
}
