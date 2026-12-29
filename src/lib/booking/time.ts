// Fechas "YYYY-MM-DD" y horas "HH:MM" en la zona horaria del local,
// sin depender de la zona horaria del servidor.

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

export function isDate(value: string): boolean {
  return DATE_RE.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));
}

export function isTime(value: string): boolean {
  return TIME_RE.test(value);
}

/** Fecha de hoy en la zona horaria dada. */
export function todayIn(timeZone: string, now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Próximos `count` días (incluye hoy) en la zona del local. */
export function nextDays(timeZone: string, count: number): string[] {
  const today = todayIn(timeZone);
  return Array.from({ length: count }, (_, i) => addDays(today, i));
}

/** Instante ISO → "HH:MM" en la zona horaria dada. */
export function timeIn(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(
    new Date(iso)
  );
}

/** "2026-12-28" + "10:30" en `timeZone` → instante en ISO (UTC). */
export function zonedToUtcIso(date: string, hhmm: string, timeZone: string): string {
  const asIfUtc = Date.parse(`${date}T${hhmm}:00Z`);
  let ts = asIfUtc - offsetMinutes(new Date(asIfUtc), timeZone) * 60_000;
  // Segunda pasada por si el offset cambia justo en ese día (horario de verano).
  ts = asIfUtc - offsetMinutes(new Date(ts), timeZone) * 60_000;
  return new Date(ts).toISOString();
}

/** Minutos que la hora local de `timeZone` está adelantada respecto de UTC. */
function offsetMinutes(instant: Date, timeZone: string): number {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(instant)
      .map((x) => [x.type, x.value])
  );
  const localAsUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute);
  const instantMinute = Math.floor(instant.getTime() / 60_000) * 60_000;
  return Math.round((localAsUtc - instantMinute) / 60_000);
}
