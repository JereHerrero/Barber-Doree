"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { bookAppointment, fetchSlots, type BookingConfirmation } from "../actions";
import type { BookingBarber, BookingService } from "@/lib/booking/queries";
import { googleCalendarUrl, whatsappConfirmationUrl, type BookedAppointment } from "@/lib/booking/links";
import { BarberAvatar } from "./BarberAvatar";
import { LoyaltyCardView } from "./LoyaltyCardView";
import { formatDayMonth, formatDuration, formatLongDate, formatPrice, formatWeekday, whatsappStorageKey } from "./format";
import { badgeClass, eyebrowClass, inputClass, optionCard, panelClass, primaryButton, secondaryButton } from "./ui";

export type ShopContact = {
  name: string;
  address: string | null;
  /** Horas de aviso para cancelar, o null si el local no lo definió. */
  cancellationHours: number | null;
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
  const titleRef = useRef<HTMLHeadingElement>(null);
  const focusedStep = useRef<Step>(1);

  const availableBarbers = service ? barbers.filter((b) => b.service_ids.includes(service.id)) : [];

  // El botón tocado desaparece al cambiar de paso: llevamos el foco al título nuevo.
  useEffect(() => {
    if (focusedStep.current === step) return;
    focusedStep.current = step;
    titleRef.current?.focus({ preventScroll: true });
  }, [step]);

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

  function chosenSoFar(): Choice[] {
    const items: Choice[] = [];
    if (service && step > 1) {
      const detail = `${formatPrice(service.price)}, ${formatDuration(service.duration_minutes)}`;
      items.push({ step: 1, label: "servicio", value: service.name, detail });
    }
    if (barber && step > 2) items.push({ step: 2, label: "barbero", value: barber.name });
    if (date && time && step > 3) items.push({ step: 3, label: "día y horario", value: `${formatLongDate(date)}, ${time} hs` });
    return items;
  }

  if (success && service && barber && date && time) {
    return (
      <div ref={topRef} className="grid scroll-mt-24 gap-4 lg:grid-cols-2 lg:items-start lg:gap-6">
        <div className="space-y-4">
          <SuccessSummary success={success} service={service} barber={barber} date={date} time={time} />
          <button type="button" onClick={restart} className="min-h-11 w-full text-sm font-medium text-muted underline-offset-4 hover:text-ivory hover:underline">
            Reservar otro turno
          </button>
        </div>
        <LoyaltyCardView card={success.card} />
      </div>
    );
  }

  if (services.length === 0) {
    return <p className="text-muted">Todavía no hay servicios para reservar online. Llamanos para pedir tu turno.</p>;
  }

  if (step === 1) {
    return (
      <div ref={topRef} className="scroll-mt-24">
        <StepTitle step={step} titleRef={titleRef} />
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {services.map((s) => (
            <li key={s.id}>
              <button type="button" onClick={() => pickService(s)} className={`${optionCard} group flex h-full flex-col justify-between gap-4`}>
                <span className="flex items-start justify-between gap-4">
                  <span className="text-lg font-medium leading-snug text-ivory">{s.name}</span>
                  <span className="shrink-0 font-display text-xl text-bronze-soft">{formatPrice(s.price)}</span>
                </span>
                <span className="flex items-center justify-between gap-4">
                  <span className={badgeClass}>{formatDuration(s.duration_minutes)}</span>
                  <span className="text-sm font-medium text-muted transition group-hover:text-bronze-soft">Reservar</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  return (
    <div ref={topRef} className="grid scroll-mt-24 gap-4 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start lg:gap-6">
      <Choices items={chosenSoFar()} onChange={(s) => (s === 3 ? backToSlots() : goTo(s))} />

      <div className={`${panelClass} min-w-0 lg:order-first`}>
      <StepTitle step={step} titleRef={titleRef} />

      {step === 2 &&
        (availableBarbers.length === 0 ? (
          <p className="text-muted">Ningún barbero hace este servicio por ahora. Elegí otro servicio.</p>
        ) : (
          <ul className="space-y-2">
            {availableBarbers.map((b) => (
              <li key={b.id}>
                <button type="button" onClick={() => pickBarber(b)} className={`${optionCard} flex items-center gap-4`}>
                  <BarberAvatar name={b.name} photoUrl={b.photo_url} />
                  <span className="text-lg font-medium text-ivory">{b.name}</span>
                </button>
              </li>
            ))}
          </ul>
        ))}

      {step === 3 && (
        <div className="space-y-5">
          <div className="-mx-4 flex snap-x scroll-px-4 gap-2 overflow-x-auto px-4 py-1 sm:-mx-6 sm:scroll-px-6 sm:px-6">
            {dates.map((d) => (
              <button
                key={d}
                type="button"
                aria-pressed={date === d}
                onClick={() => loadSlots(d)}
                className={`flex min-h-16 min-w-16 shrink-0 snap-start flex-col items-center justify-center rounded-xl border px-2 transition-colors ${pickState(date === d)}`}
              >
                <span className="text-sm first-letter:uppercase">{formatWeekday(d)}</span>
                <span className="font-semibold">{formatDayMonth(d)}</span>
              </button>
            ))}
          </div>

          <div aria-live="polite" className="text-muted">
            {!date && <p>Elegí un día para ver los horarios.</p>}
            {date && pending && <p>Buscando horarios…</p>}
            {date && slots?.length === 0 && <p>No quedan horarios libres ese día. Probá con otro.</p>}
          </div>

          {slots && slots.length > 0 && (
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-6 lg:grid-cols-7">
              {slots.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => pickTime(t)}
                  className={`min-h-12 rounded-lg border font-medium tabular-nums transition-colors ${pickState(time === t)}`}
                >
                  {t}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {step === 4 && (
        <form
          className="max-w-md space-y-5"
          onSubmit={(e) => {
            e.preventDefault();
            confirm();
          }}
        >
          <label className="block space-y-1.5">
            <span className="block text-sm font-medium text-muted">Nombre</span>
            <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={80} required className={inputClass} />
          </label>
          <label className="block space-y-1.5">
            <span className="block text-sm font-medium text-muted">WhatsApp</span>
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
            <span className="block text-sm text-muted">Con este número encontrás después tu tarjeta de sellos.</span>
          </label>

          <button type="submit" disabled={pending} className={primaryButton}>
            {pending ? "Reservando…" : "Reservar turno"}
          </button>
          {shop.cancellationHours !== null && shop.cancellationHours > 0 && (
            <p className="text-sm text-muted">Si no podés venir, avisanos {shop.cancellationHours} h antes.</p>
          )}
        </form>
      )}

      {error && (
        <div className="mt-5 max-w-md rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300" role="alert">
          <p>{error}</p>
          {step === 4 && (
            <button type="button" onClick={backToSlots} className="min-h-11 font-semibold underline underline-offset-4">
              Elegir otro horario
            </button>
          )}
        </div>
      )}
      </div>
    </div>
  );
}

type StepTitleProps = { step: Step; titleRef: React.RefObject<HTMLHeadingElement | null> };

function StepTitle({ step, titleRef }: StepTitleProps) {
  return (
    <div className="mb-5">
      <p className={eyebrowClass}>Paso {step} de 4</p>
      <h3 ref={titleRef} tabIndex={-1} className="mt-1 text-lg font-semibold text-ivory outline-none">
        {STEP_TITLES[step]}
      </h3>
      <div className="mt-3 grid grid-cols-4 gap-1.5" aria-hidden>
        {[1, 2, 3, 4].map((n) => (
          <span key={n} className={`h-1 rounded-full ${n <= step ? "bg-bronze" : "bg-line"}`} />
        ))}
      </div>
    </div>
  );
}

function pickState(selected: boolean): string {
  return selected ? "border-bronze bg-bronze text-ink" : "border-line bg-ink/40 text-ivory hover:border-bronze/50";
}

type Choice = { step: Step; label: string; value: string; detail?: string };

/** Lo ya elegido, siempre a la vista y con acceso directo para cambiarlo. */
function Choices({ items, onChange }: { items: Choice[]; onChange: (step: Step) => void }) {
  return (
    <ul aria-label="Tu reserva" className="rounded-2xl border border-line bg-ink-2 px-4 sm:px-6">
      {items.map((c) => (
        <li key={c.step} className="flex items-center gap-4 border-b border-line py-2.5 last:border-0">
          <div className="min-w-0 flex-1">
            <p className="font-medium leading-snug text-ivory first-letter:uppercase">{c.value}</p>
            {c.detail && <p className="text-sm text-muted">{c.detail}</p>}
          </div>
          <button
            type="button"
            onClick={() => onChange(c.step)}
            aria-label={`Cambiar ${c.label}`}
            className="-mr-2 min-h-11 shrink-0 px-2 text-sm font-medium text-bronze-soft underline-offset-4 hover:underline"
          >
            Cambiar
          </button>
        </li>
      ))}
    </ul>
  );
}

type SuccessProps = { success: Success; service: BookingService; barber: BookingBarber; date: string; time: string };

function SuccessSummary({ success, service, barber, date, time }: SuccessProps) {
  const rows: [string, string][] = [
    ["Servicio", service.name],
    ["Barbero", barber.name],
    ["Precio", formatPrice(service.price)],
    ["Duración", formatDuration(service.duration_minutes)],
  ];
  return (
    <div className={`${panelClass} space-y-6`}>
      <div role="status">
        <h3 className="font-medium text-bronze-soft">Turno reservado, {success.card.customerName}</h3>
        <p className="mt-2 font-display text-3xl leading-tight text-ivory first-letter:uppercase">
          {formatLongDate(date)}, {time} hs
        </p>
      </div>

      <dl className="border-t border-line text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4 border-b border-line py-3">
            <dt className="text-muted">{label}</dt>
            <dd className="text-right font-medium text-ivory">{value}</dd>
          </div>
        ))}
      </dl>

      <div className="grid gap-3">
        <a href={whatsappConfirmationUrl(success.appointment)} target="_blank" rel="noopener noreferrer" className={primaryButton}>
          Confirmar por WhatsApp
        </a>
        <a href={googleCalendarUrl(success.appointment)} target="_blank" rel="noopener noreferrer" className={secondaryButton}>
          Agregar a Google Calendar
        </a>
      </div>
    </div>
  );
}
