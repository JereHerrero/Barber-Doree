"use client";

import type { BookingService } from "@/lib/booking/queries";
import { formatPrice } from "./format";
import { selectService } from "./serviceSelection";
import { badgeClass } from "./ui";

/** Tarjetas de servicios: al tocar una, se preselecciona en la reserva. */
export function ServiceList({ services }: { services: BookingService[] }) {
  if (services.length === 0) {
    return <p className="text-muted">Pronto vas a ver acá nuestros servicios.</p>;
  }
  return (
    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {services.map((s) => (
        <li key={s.id}>
          <button
            type="button"
            onClick={() => selectService(s.id)}
            className="group flex h-full min-h-28 w-full flex-col justify-between gap-4 rounded-2xl border border-line bg-ink-2 p-5 text-left transition duration-200 hover:-translate-y-0.5 hover:border-bronze/40 hover:bg-ink-3 active:scale-[0.99]"
          >
            <span className="flex items-start justify-between gap-4">
              <span className="text-lg font-medium leading-snug text-ivory">{s.name}</span>
              <span className="shrink-0 font-display text-xl tabular-nums text-bronze-soft">{formatPrice(s.price)}</span>
            </span>
            <span className="flex items-center justify-between gap-4">
              <span className={badgeClass}>{s.duration_minutes} min</span>
              <span className="text-sm font-medium text-faint transition group-hover:text-bronze-soft">Reservar →</span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
