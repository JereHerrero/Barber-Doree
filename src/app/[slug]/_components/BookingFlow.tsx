"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { bookAppointment, fetchSlots, type BookingConfirmation } from "../actions";
import type { BookingBarber, BookingService } from "@/lib/booking/queries";
import { googleCalendarUrl, whatsappConfirmationUrl, type BookedAppointment } from "@/lib/booking/links";
import { BarberAvatar } from "./BarberAvatar";
import { LoyaltyCardView } from "./LoyaltyCardView";
import { formatDayMonth, formatLongDate, formatPrice, formatWeekday, whatsappStorageKey } from "./format";
import { onServiceSelected } from "./serviceSelection";
import { badgeClass, eyebrowClass, inputClass, optionButton, optionState, panelClass, primaryButton, secondaryButton } from "./ui";

export type ShopContact = {
  name: string;
  address: string | null;
  /** Teléfono del local normalizado (solo dígitos), o null. */
  whatsapp: string | null;
};

type Props = {
  slug: string;
  shop: ShopContact;
  services: BookingService[];
  barbers: BookingBarber[];
  /** Días reservables ("YYYY-MM-DD"), calculados en la zona del local. */
  dates: string[];
};

type Step = 1 | 2 | 3 | 4;
const STEP_TITLES: Record<Step, string> = {
  1: "Elegí el servicio",
  2: "Elegí el barbero",
  3: "Elegí día y horario",
  4: "Tus datos",
};

type Success = BookingConfirmation & { appointment: BookedAppointment };

export function BookingFlow({ slug, shop, services, barbers, dates }: Props) {
  const [step, setStep] = useState<Step>(1);
  const [service, setService] = useState<BookingService | null>(null);
  const [barber, setBarber] = useState<BookingBarber | null>(null);
  const [date, setDate] = useState<string | null>(null);
  const [time, setTime] = useState<string | null>(null);
  const [slots, setSlots] = useState<string[] | null>(null);
  const [name, setName] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<Success | null>(null);
  const [pending, startTransition] = useTransition();
  const topRef = useRef<HTMLDivElement>(null);

  const availableBarbers = service ? barbers.filter((b) => b.service_ids.includes(service.id)) : [];

  function goTo(next: Step) {
    setError(null);
    setStep(next);
    // Si el inicio del flujo quedó arriba de la pantalla, lo volvemos a mostrar.
    const top = topRef.current;
    if (top && top.getBoundingClientRect().top < 0) top.scrollIntoView({ block: "start" });
  }

  function pickService(s: BookingService) {
    setService(s);
    setBarber(null);
    setDate(null);
    setTime(null);
    setSlots(null);
    setSuccess(null);
    goTo(2);
  }

  // Tocar un servicio en la sección "Servicios" lo preselecciona acá.
  useEffect(
    () =>
      onServiceSelected((id) => {
        const s = services.find((x) => x.id === id);
        if (s) pickService(s);
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [services]
  );

  function pickBarber(b: BookingBarber) {
    setBarber(b);
    setDate(null);
    setTime(null);
    setSlots(null);
    goTo(3);
  }

  function loadSlots(day: string) {
    if (!service || !barber) return;
    setDate(day);
    setTime(null);
    setSlots(null);
    setError(null);
    startTransition(async () => {
      const result = await fetchSlots(slug, service.id, barber.id, day);
      if (result.ok) setSlots(result.value);
      else setError(result.error);
    });
  }

  function pickTime(t: string) {
    setTime(t);
    goTo(4);
  }

  function confirm() {
    if (!service || !barber || !date || !time) return;
    setError(null);
    startTransition(async () => {
      const result = await bookAppointment(slug, { serviceId: service.id, barberId: barber.id, date, time, name, whatsapp });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      localStorage.setItem(whatsappStorageKey(slug), whatsapp);
      setSuccess({
        ...result.value,
        appointment: {
          shopName: shop.name,
          shopAddress: shop.address,
          shopWhatsapp: shop.whatsapp,
          serviceName: service.name,
          barberName: barber.name,
          customerName: result.value.card.customerName,
          whenText: `${formatLongDate(date)} a las ${time} hs`,
          startTime: result.value.startTime,
          endTime: result.value.endTime,
        },
      });
      topRef.current?.scrollIntoView({ block: "start" });
    });
  }

  function backToSlots() {
    goTo(3);
    if (date) loadSlots(date);
  }

  function restart() {
    setSuccess(null);
    setService(null);
    setBarber(null);
    setDate(null);
    setTime(null);
    setSlots(null);
    goTo(1);
  }

  if (success && service && barber && date && time) {
    return (
      <div ref={topRef} className="grid scroll-mt-24 gap-4 lg:grid-cols-2 lg:items-start lg:gap-6">
        <SuccessSummary success={success} service={service} barber={barber} date={date} time={time} />
        <div className="space-y-2">
          <LoyaltyCardView card={success.card} />
          <button type="button" onClick={restart} className="min-h-11 w-full text-sm font-medium text-muted underline-offset-4 hover:text-ivory hover:underline">
            Reservar otro turno
          </button>
        </div>
      </div>
    );
  }

  if (services.length === 0) {
    return <p className={`${panelClass} text-muted`}>Este local todavía no cargó servicios.</p>;
  }

  return (
    <div ref={topRef} className="grid scroll-mt-24 gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
      <div className={`${panelClass} space-y-5`}>
      <StepHeader step={step} onBack={step > 1 ? () => goTo((step - 1) as Step) : undefined} />

      {step === 1 && (
        <ul className="space-y-2">
          {services.map((s) => (
            <li key={s.id}>
              <button type="button" onClick={() => pickService(s)} className={`${optionButton} ${optionState(service?.id === s.id)}`}>
                <span className="flex items-center justify-between gap-3">
                  <span className="font-medium text-ivory">{s.name}</span>
                  <span className="font-semibold tabular-nums text-bronze-soft">{formatPrice(s.price)}</span>
                </span>
                <span className={`${badgeClass} mt-2`}>{s.duration_minutes} min</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {step === 2 && service && (
        <div className="space-y-3">
          <SelectedChip label={`${service.name} · ${formatPrice(service.price)}`} />
          {availableBarbers.length === 0 ? (
            <p className="text-muted">No hay barberos disponibles para este servicio.</p>
          ) : (
            <ul className="space-y-2">
              {availableBarbers.map((b) => (
                <li key={b.id}>
                  <button type="button" onClick={() => pickBarber(b)} className={`${optionButton} ${optionState(barber?.id === b.id)} flex items-center gap-3`}>
                    <BarberAvatar name={b.name} photoUrl={b.photo_url} />
                    <span className="font-medium text-ivory">{b.name}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {step === 3 && service && barber && (
        <div className="space-y-4">
          <SelectedChip label={`${service.name} con ${barber.name}`} />
          <div className="-mx-4 flex snap-x gap-2 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:px-6">
            {dates.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => loadSlots(d)}
                className={`flex min-h-16 min-w-16 shrink-0 snap-start flex-col items-center justify-center rounded-xl border px-2 transition ${
                  date === d ? "border-bronze bg-bronze text-ink" : "border-line bg-ink/40 text-ivory hover:border-bronze/40"
                }`}
              >
                <span className="text-xs capitalize opacity-80">{formatWeekday(d)}</span>
                <span className="text-sm font-semibold">{formatDayMonth(d)}</span>
              </button>
            ))}
          </div>

          {!date && <p className="text-sm text-muted">Elegí un día para ver los horarios.</p>}
          {date && pending && <p className="text-sm text-muted">Buscando horarios…</p>}
          {date && slots && slots.length === 0 && <p className="text-muted">No hay horarios libres ese día. Probá con otro.</p>}
          {slots && slots.length > 0 && (
            <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-6 lg:grid-cols-5 xl:grid-cols-6">
              {slots.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => pickTime(t)}
                  className={`min-h-11 rounded-lg border text-sm font-medium tabular-nums transition ${
                    time === t ? "border-bronze bg-bronze text-ink" : "border-line bg-ink/40 text-ivory hover:border-bronze/50"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {step === 4 && service && barber && date && time && (
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            confirm();
          }}
        >
          <div className="rounded-xl border border-line bg-ink/40 p-4 text-sm lg:hidden">
            <p className="font-medium text-ivory">
              {service.name} · <span className="text-bronze-soft">{formatPrice(service.price)}</span>
            </p>
            <p className="mt-1 text-muted">
              Con {barber.name} · <span className="capitalize">{formatLongDate(date)}</span> · {time} hs ({service.duration_minutes} min)
            </p>
          </div>

          <label className="block space-y-1.5">
            <span className="text-sm font-medium text-muted">Nombre</span>
            <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={80} required className={inputClass} />
          </label>
          <label className="block space-y-1.5">
            <span className="text-sm font-medium text-muted">WhatsApp</span>
            <input
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="Ej: 11 2345 6789"
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
              required
              className={inputClass}
            />
            <span className="block text-xs text-faint">Con él te identificamos para tu tarjeta de fidelidad. Sin contraseñas.</span>
          </label>

          <button type="submit" disabled={pending} className={primaryButton}>
            {pending ? "Reservando…" : "Confirmar turno"}
          </button>
        </form>
      )}

      {error && (
        <div className="space-y-1 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300" role="alert">
          <p>{error}</p>
          {step === 4 && (
            <button type="button" onClick={backToSlots} className="min-h-11 font-medium text-red-200 underline">
              Elegir otro horario
            </button>
          )}
        </div>
      )}
      </div>
      <BookingSummary step={step} service={service} barber={barber} date={date} time={time} />
    </div>
  );
}

function StepHeader({ step, onBack }: { step: Step; onBack?: () => void }) {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="flex size-11 shrink-0 items-center justify-center rounded-full border border-line text-xl text-ivory transition hover:border-bronze/40 hover:bg-ink-3"
            aria-label="Volver al paso anterior"
          >
            ←
          </button>
        )}
        <div>
          <p className={eyebrowClass}>Paso {step} de 4</p>
          <h3 className="text-lg font-semibold text-ivory">{STEP_TITLES[step]}</h3>
        </div>
      </div>
      <div className="grid grid-cols-4 gap-1.5" aria-hidden>
        {[1, 2, 3, 4].map((n) => (
          <span key={n} className={`h-1 rounded-full transition-colors duration-300 ${n <= step ? "bg-bronze" : "bg-line"}`} />
        ))}
      </div>
    </div>
  );
}

function SelectedChip({ label }: { label: string }) {
  return <p className="inline-flex rounded-full border border-line bg-ink/40 px-3 py-1.5 text-sm text-muted lg:hidden">{label}</p>;
}

type SuccessProps = { success: Success; service: BookingService; barber: BookingBarber; date: string; time: string };

function SuccessSummary({ success, service, barber, date, time }: SuccessProps) {
  const rows: [string, string][] = [
    ["Servicio", `${service.name} · ${formatPrice(service.price)}`],
    ["Barbero", barber.name],
    ["Fecha", formatLongDate(date)],
    ["Hora", `${time} hs (${service.duration_minutes} min)`],
  ];
  return (
    <div className={`${panelClass} space-y-5 border-bronze/30`}>
      <div className="text-center">
        <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-bronze text-2xl text-ink">✓</span>
        <h3 className="mt-3 font-display text-2xl text-ivory">¡Turno reservado!</h3>
        <p className="mt-1 text-sm text-muted">Te esperamos, {success.card.customerName}.</p>
      </div>

      <dl className="divide-y divide-line rounded-xl border border-line bg-ink/40 text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4 px-4 py-3">
            <dt className="text-muted">{label}</dt>
            <dd className="text-right font-medium text-ivory first-letter:uppercase">{value}</dd>
          </div>
        ))}
      </dl>

      <div className="grid gap-2 sm:grid-cols-2">
        <a href={whatsappConfirmationUrl(success.appointment)} target="_blank" rel="noopener noreferrer" className={primaryButton}>
          Enviar confirmación por WhatsApp
        </a>
        <a href={googleCalendarUrl(success.appointment)} target="_blank" rel="noopener noreferrer" className={secondaryButton}>
          Agregar a Google Calendar
        </a>
      </div>
    </div>
  );
}

type SummaryProps = {
  step: Step;
  service: BookingService | null;
  barber: BookingBarber | null;
  date: string | null;
  time: string | null;
};

/** Resumen fijo al costado del asistente (solo escritorio). */
function BookingSummary({ step, service, barber, date, time }: SummaryProps) {
  const rows: [string, string | null][] = [
    ["Servicio", service?.name ?? null],
    ["Barbero", barber?.name ?? null],
    ["Fecha", date ? formatLongDate(date) : null],
    ["Hora", time ? `${time} hs` : null],
  ];
  return (
    <aside className={`${panelClass} sticky top-24 hidden space-y-5 lg:block`} aria-label="Resumen de tu reserva">
      <div>
        <p className={eyebrowClass}>Tu reserva</p>
        <p className="mt-1 text-sm text-muted">Paso {step} de 4</p>
      </div>
      <dl className="space-y-3 text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4 border-b border-line pb-3 last:border-0 last:pb-0">
            <dt className="text-muted">{label}</dt>
            <dd className={`text-right first-letter:uppercase ${value ? "font-medium text-ivory" : "text-faint"}`}>{value ?? "—"}</dd>
          </div>
        ))}
      </dl>
      <div className="flex items-end justify-between rounded-xl border border-line bg-ink/40 p-4">
        <div>
          <p className="text-xs text-muted">Total</p>
          {service && <p className="mt-0.5 text-xs text-faint">{service.duration_minutes} min</p>}
        </div>
        <p className="font-display text-2xl tabular-nums text-bronze-soft">{service ? formatPrice(service.price) : "—"}</p>
      </div>
      <p className="text-xs leading-relaxed text-faint">Confirmación inmediata. Sin crear cuenta: te identificamos por tu WhatsApp.</p>
    </aside>
  );
}
