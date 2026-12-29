import type { WeekDay, WorkDays } from "@/lib/types";

// Parseo y validación de los formularios del panel (sin dependencias de UI).

export type ParseResult<T> = { ok: true; value: T } | { ok: false; error: string };

export const WEEK_DAYS: { key: WeekDay; label: string }[] = [
  { key: "mon", label: "Lunes" },
  { key: "tue", label: "Martes" },
  { key: "wed", label: "Miércoles" },
  { key: "thu", label: "Jueves" },
  { key: "fri", label: "Viernes" },
  { key: "sat", label: "Sábado" },
  { key: "sun", label: "Domingo" },
];

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

function text(form: FormData, key: string): string {
  const value = form.get(key);
  return typeof value === "string" ? value.trim() : "";
}

export type ServiceInput = { name: string; price: number; duration_minutes: number };

export function parseServiceForm(form: FormData): ParseResult<ServiceInput> {
  const name = text(form, "name");
  const price = Number(text(form, "price"));
  const duration = Number(text(form, "duration_minutes"));

  if (!name) return { ok: false, error: "El nombre es obligatorio." };
  if (!Number.isFinite(price) || price < 0) return { ok: false, error: "Precio inválido." };
  if (!Number.isInteger(duration) || duration <= 0 || duration > 600) {
    return { ok: false, error: "La duración debe ser entre 1 y 600 minutos." };
  }
  return { ok: true, value: { name, price, duration_minutes: duration } };
}

export type BarberInput = { name: string; work_days: WorkDays; service_ids: string[] };

export function parseBarberForm(form: FormData): ParseResult<BarberInput> {
  const name = text(form, "name");
  if (!name) return { ok: false, error: "El nombre es obligatorio." };

  const work_days: WorkDays = {};
  for (const { key, label } of WEEK_DAYS) {
    if (form.get(`day_${key}`) !== "on") continue;
    const start = text(form, `start_${key}`);
    const end = text(form, `end_${key}`);
    if (!TIME_RE.test(start) || !TIME_RE.test(end)) {
      return { ok: false, error: `${label}: completá el horario (HH:MM).` };
    }
    if (start >= end) return { ok: false, error: `${label}: la entrada debe ser antes de la salida.` };
    work_days[key] = { start, end };
  }

  const service_ids = form.getAll("service_ids").filter((v): v is string => typeof v === "string");
  return { ok: true, value: { name, work_days, service_ids } };
}

export type LoyaltyInput = { loyalty_goal_visits: number; loyalty_reward_text: string };

export function parseLoyaltyForm(form: FormData): ParseResult<LoyaltyInput> {
  const goal = Number(text(form, "loyalty_goal_visits"));
  const reward = text(form, "loyalty_reward_text");

  if (!Number.isInteger(goal) || goal < 1 || goal > 100) {
    return { ok: false, error: "Las visitas deben ser un número entre 1 y 100." };
  }
  if (!reward) return { ok: false, error: "Escribí el premio." };
  return { ok: true, value: { loyalty_goal_visits: goal, loyalty_reward_text: reward } };
}
