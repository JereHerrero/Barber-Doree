"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { addDays } from "@/lib/booking/time";
import type { AgendaBarber } from "@/lib/agenda/queries";
import { shopPath } from "@/lib/shops/home";
import { inputClass } from "./fields";

type Props = {
  slug: string;
  date: string;
  today: string;
  barberId: string;
  barbers: AgendaBarber[];
};

const navButton =
  "inline-flex min-h-12 min-w-12 items-center justify-center rounded-xl border border-line bg-ink px-3 text-sm font-medium text-ivory transition hover:border-bronze/40 active:scale-[0.97]";

/** Fecha y barbero viven en la URL: la agenda se renderiza en el servidor. */
export function AgendaFilters({ slug, date, today, barberId, barbers }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function go(next: { date?: string; barber?: string }) {
    const params = new URLSearchParams({ tab: "agenda", date: next.date ?? date });
    const barber = next.barber ?? barberId;
    if (barber) params.set("barber", barber);
    startTransition(() => router.replace(shopPath(slug, `/admin?${params}`), { scroll: false }));
  }

  const tomorrow = addDays(today, 1);
  const chip = (active: boolean) =>
    `${navButton} flex-1 md:flex-none md:px-4 ${active ? "border-bronze bg-bronze/10 text-bronze-soft" : ""}`;

  return (
    <div
      className={`flex flex-col gap-2 rounded-2xl border border-line bg-ink-2 p-2 transition-opacity md:flex-row md:items-center ${pending ? "opacity-60" : ""}`}
      aria-busy={pending}
    >
      <div className="flex gap-2">
        <button type="button" className={navButton} onClick={() => go({ date: addDays(date, -1) })} aria-label="Día anterior">
          ‹
        </button>
        <button type="button" className={chip(date === today)} onClick={() => go({ date: today })}>
          Hoy
        </button>
        <button type="button" className={chip(date === tomorrow)} onClick={() => go({ date: tomorrow })}>
          Mañana
        </button>
        <button type="button" className={navButton} onClick={() => go({ date: addDays(date, 1) })} aria-label="Día siguiente">
          ›
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2 md:ml-auto md:flex md:w-auto">
        <input
          type="date"
          value={date}
          onChange={(e) => e.target.value && go({ date: e.target.value })}
          aria-label="Fecha"
          className={`${inputClass} md:w-44`}
        />
        <select
          value={barberId}
          onChange={(e) => go({ barber: e.target.value })}
          aria-label="Barbero"
          className={`${inputClass} md:w-52`}
        >
          <option value="">Todos los barberos</option>
          {barbers.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
              {b.is_active ? "" : " (inactivo)"}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
