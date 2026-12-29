import type { Appointment, WeekDay, WorkDays } from "./types";

// Todo se calcula en "minutos desde las 00:00" del día pedido, en la zona
// horaria del local. Así no dependemos de la zona horaria del servidor.

const WEEK_DAYS: WeekDay[] = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const MINUTES_PER_DAY = 24 * 60;

type BusyAppointment = Pick<Appointment, "start_time" | "end_time"> &
  Partial<Pick<Appointment, "status">>;

export type AvailabilityInput = {
  /** Día pedido en hora local del local: "YYYY-MM-DD". */
  date: string;
  workDays: WorkDays;
  durationMinutes: number;
  /** Turnos del barbero que tocan ese día (los cancelados se ignoran). */
  appointments: BusyAppointment[];
  /** Zona horaria del local (shops.timezone). */
  timeZone: string;
  stepMinutes?: 15 | 30;
  /** Para no ofrecer horarios ya pasados. Default: ahora. */
  now?: Date;
};

/** Devuelve los horarios de inicio libres del día, como "HH:MM". */
export function getAvailableSlots(input: AvailabilityInput): string[] {
  const { date, workDays, durationMinutes, appointments, timeZone } = input;
  const step = input.stepMinutes ?? 15;
  const schedule = workDays[weekDayOf(date)];
  if (!schedule || durationMinutes <= 0) return [];

  const open = toMinutes(schedule.start);
  const close = toMinutes(schedule.end);
  const busy = appointments
    .filter((a) => a.status !== "cancelled")
    .map((a) => ({
      start: minutesFromDayStart(new Date(a.start_time), date, timeZone),
      end: minutesFromDayStart(new Date(a.end_time), date, timeZone),
    }));
  const earliest = Math.max(open, minutesFromDayStart(input.now ?? new Date(), date, timeZone));

  const slots: string[] = [];
  for (let start = firstStepAtOrAfter(open, earliest, step); start + durationMinutes <= close; start += step) {
    const end = start + durationMinutes;
    if (!busy.some((b) => overlaps(start, end, b.start, b.end))) slots.push(toHHMM(start));
  }
  return slots;
}

/** Intervalos semiabiertos [inicio, fin): un turno puede empezar justo cuando termina otro. */
export function overlaps(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return aStart < bEnd && bStart < aEnd;
}

function weekDayOf(date: string): WeekDay {
  return WEEK_DAYS[new Date(`${date}T12:00:00Z`).getUTCDay()];
}

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

function toHHMM(minutes: number): string {
  const h = Math.floor(minutes / 60).toString().padStart(2, "0");
  const m = (minutes % 60).toString().padStart(2, "0");
  return `${h}:${m}`;
}

/** Primer múltiplo de `step` (contando desde la apertura) que sea >= `min`. */
function firstStepAtOrAfter(open: number, min: number, step: number): number {
  return open + Math.max(0, Math.ceil((min - open) / step)) * step;
}

/**
 * Minutos desde las 00:00 de `date` (en `timeZone`) hasta el instante dado.
 * Puede ser negativo (día anterior) o > 1440 (día siguiente).
 */
function minutesFromDayStart(instant: Date, date: string, timeZone: string): number {
  const parts = Object.fromEntries(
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
      .map((p) => [p.type, p.value])
  );
  const localDate = `${parts.year}-${parts.month}-${parts.day}`;
  const dayDiff = (Date.parse(localDate) - Date.parse(date)) / 86_400_000;
  return dayDiff * MINUTES_PER_DAY + Number(parts.hour) * 60 + Number(parts.minute);
}
