import type { DaySchedule, WeekDay, WorkDays } from "@/lib/types";

// Resumen legible de los horarios de un barbero: agrupa días seguidos con el
// mismo horario. Ej: [{ days: "Lun a Vie", hours: "10:00–20:00" }].

const ORDER: WeekDay[] = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
const LABELS: Record<WeekDay, string> = {
  mon: "Lun",
  tue: "Mar",
  wed: "Mié",
  thu: "Jue",
  fri: "Vie",
  sat: "Sáb",
  sun: "Dom",
};

type Group = { from: WeekDay; to: WeekDay; schedule: DaySchedule };

export function summarizeWorkDays(workDays: WorkDays): { days: string; hours: string }[] {
  const groups: Group[] = [];
  let prevWorked = false;
  for (const day of ORDER) {
    const schedule = workDays[day];
    const last = groups.at(-1);
    if (!schedule) {
      prevWorked = false;
      continue;
    }
    if (last && prevWorked && sameSchedule(last.schedule, schedule)) last.to = day;
    else groups.push({ from: day, to: day, schedule });
    prevWorked = true;
  }
  return groups.map((g) => ({ days: dayRange(g), hours: `${g.schedule.start}–${g.schedule.end}` }));
}

function sameSchedule(a: DaySchedule, b: DaySchedule): boolean {
  return a.start === b.start && a.end === b.end;
}

function dayRange({ from, to }: Group): string {
  if (from === to) return LABELS[from];
  const consecutive = ORDER.indexOf(to) - ORDER.indexOf(from) === 1;
  return `${LABELS[from]}${consecutive ? " y " : " a "}${LABELS[to]}`;
}
