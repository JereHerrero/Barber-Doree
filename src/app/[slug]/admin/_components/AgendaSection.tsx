import Link from "next/link";
import type { AgendaBarber, AgendaItem } from "@/lib/agenda/queries";
import { whatsappReminderUrl } from "@/lib/agenda/reminder";
import { addDays } from "@/lib/booking/time";
import type { AppointmentStatus } from "@/lib/types";
import { formatLongDate } from "../../_components/format";
import { setAppointmentStatus } from "../actions";
import { ActionForm, SubmitButton } from "./ActionForm";
import { shopPath } from "@/lib/shops/home";
import { AgendaFilters } from "./AgendaFilters";
import { cardClass, SectionHeader } from "./fields";

type Props = {
  slug: string;
  date: string;
  today: string;
  barberId: string;
  barbers: AgendaBarber[];
  items: AgendaItem[];
};

type Action = Parameters<typeof ActionForm>[0]["action"];

export function AgendaSection({ slug, date, today, barberId, barbers, items }: Props) {
  const setStatus = setAppointmentStatus.bind(null, slug);
  const dayLabel = reminderDayLabel(date, today);

  return (
    <section className="space-y-5">
      <SectionHeader title="Agenda" subtitle={formatLongDate(date)} />
      <AgendaKpis items={items} />
      <AgendaFilters slug={slug} date={date} today={today} barberId={barberId} barbers={barbers} />

      {items.length === 0 ? (
        <EmptyAgenda slug={slug} date={date} today={today} />
      ) : (
        <>
          <AgendaTable items={items} dayLabel={dayLabel} action={setStatus} />
          <ul className="space-y-3 lg:hidden">
            {items.map((item) => (
              <AppointmentCard key={item.id} item={item} dayLabel={dayLabel} action={setStatus} />
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

/* ---------- KPIs ---------- */

function AgendaKpis({ items }: { items: AgendaItem[] }) {
  const count = (status: AppointmentStatus) => items.filter((i) => i.status === status).length;
  const kpis = [
    { label: "Turnos del día", value: items.length, accent: "text-ivory" },
    { label: "Por atender", value: count("confirmed"), accent: "text-bronze-soft" },
    { label: "Completados", value: count("completed"), accent: "text-emerald-300" },
    { label: "Cancelados", value: count("cancelled"), accent: "text-muted" },
  ];
  return (
    <dl className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
      {kpis.map((k) => (
        <div key={k.label} className={`${cardClass} px-4 py-3`}>
          <dt className="text-xs font-medium uppercase tracking-wider text-faint">{k.label}</dt>
          <dd className={`mt-1 text-2xl font-semibold tabular-nums ${k.accent}`}>{k.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/* ---------- Vacío ---------- */

function EmptyAgenda({ slug, date, today }: { slug: string; date: string; today: string }) {
  const goTo = (d: string) => shopPath(slug, `/admin?tab=agenda&date=${d}`);
  const other = date === today ? { date: addDays(today, 1), label: "Ver mañana" } : { date: today, label: "Volver a hoy" };
  const linkClass = "inline-flex min-h-11 items-center justify-center rounded-xl px-5 text-sm font-semibold transition active:scale-[0.98]";

  return (
    <div className={`${cardClass} flex flex-col items-center px-6 py-14 text-center`}>
      <span className="flex size-14 items-center justify-center rounded-full border border-bronze/30 bg-bronze/10 text-2xl" aria-hidden>
        ✂
      </span>
      <p className="mt-4 font-display text-2xl text-ivory">Sin turnos para este día</p>
      <p className="mt-1 max-w-sm text-sm text-muted">
        Cuando un cliente reserve desde la web, el turno aparece acá al instante.
      </p>
      <div className="mt-6 flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
        <Link href={goTo(other.date)} className={`${linkClass} bg-bronze text-ink hover:bg-bronze-soft`}>
          {other.label}
        </Link>
        <a
          href={shopPath(slug)}
          target="_blank"
          rel="noopener noreferrer"
          className={`${linkClass} border border-line bg-ink-3/60 text-ivory hover:border-bronze/40`}
        >
          Ver la web pública
        </a>
      </div>
    </div>
  );
}

/* ---------- Escritorio: tabla ---------- */

type ListProps = { items: AgendaItem[]; dayLabel: string; action: Action };

function AgendaTable({ items, dayLabel, action }: ListProps) {
  const th = "px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-faint";
  return (
    <div className={`${cardClass} hidden overflow-hidden lg:block`}>
      <table className="w-full text-sm">
        <thead className="border-b border-line bg-ink-3/40">
          <tr>
            <th className={th}>Horario</th>
            <th className={th}>Cliente</th>
            <th className={th}>WhatsApp</th>
            <th className={th}>Servicio</th>
            <th className={th}>Barbero</th>
            <th className={th}>Estado</th>
            <th className={`${th} text-right`}>Acciones</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {items.map((item) => {
            const cancelled = item.status === "cancelled";
            return (
              <tr key={item.id} className={`align-middle transition hover:bg-ink-3/40 ${cancelled ? "opacity-55" : ""}`}>
                <td className="whitespace-nowrap px-4 py-3 tabular-nums">
                  <span className="font-semibold text-bronze-soft">{item.startLabel}</span>
                  <span className="text-faint"> – {item.endLabel}</span>
                </td>
                <td className={`px-4 py-3 font-medium text-ivory ${cancelled ? "line-through" : ""}`}>{item.customerName}</td>
                <td className="whitespace-nowrap px-4 py-3">
                  <PhoneLink whatsapp={item.customerWhatsapp} />
                </td>
                <td className="px-4 py-3 text-ivory/90">{item.serviceName}</td>
                <td className="px-4 py-3 text-muted">{item.barberName}</td>
                <td className="px-4 py-3">
                  <StatusBadge status={item.status} />
                </td>
                <td className="px-4 py-3">
                  {item.status === "confirmed" ? (
                    <StatusActions item={item} dayLabel={dayLabel} action={action} className="flex justify-end gap-2" compact />
                  ) : (
                    <span className="block text-right text-faint">—</span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/* ---------- Celular / tablet: tarjetas ---------- */

function AppointmentCard({ item, dayLabel, action }: { item: AgendaItem; dayLabel: string; action: Action }) {
  const cancelled = item.status === "cancelled";
  return (
    <li className={`${cardClass} p-4 ${cancelled ? "opacity-60" : ""}`}>
      <div className="flex items-start gap-3">
        <div className="w-14 shrink-0">
          <p className="text-lg font-semibold tabular-nums text-bronze-soft">{item.startLabel}</p>
          <p className="text-xs tabular-nums text-faint">{item.endLabel}</p>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <p className={`truncate font-medium text-ivory ${cancelled ? "line-through" : ""}`}>{item.customerName}</p>
            <StatusBadge status={item.status} />
          </div>
          <p className="truncate text-sm text-ivory/80">
            {item.serviceName} · {item.barberName}
          </p>
          <PhoneLink whatsapp={item.customerWhatsapp} className="min-h-8" />
        </div>
      </div>

      {item.status === "confirmed" && (
        <StatusActions item={item} dayLabel={dayLabel} action={action} className="mt-3 grid grid-cols-3 gap-2" />
      )}
    </li>
  );
}

/* ---------- Piezas compartidas ---------- */

function PhoneLink({ whatsapp, className = "" }: { whatsapp: string; className?: string }) {
  if (!whatsapp) return <span className="text-faint">—</span>;
  return (
    <a href={`tel:+${whatsapp}`} className={`inline-flex items-center tabular-nums text-sm text-muted underline-offset-2 hover:text-ivory hover:underline ${className}`}>
      +{whatsapp}
    </a>
  );
}

type ActionsProps = { item: AgendaItem; dayLabel: string; action: Action; className: string; compact?: boolean };

/** Recordar por WhatsApp / Completar / Cancelar: solo para turnos confirmados. */
function StatusActions({ item, dayLabel, action, className, compact = false }: ActionsProps) {
  const reminderUrl = whatsappReminderUrl({
    customerName: item.customerName,
    customerWhatsapp: item.customerWhatsapp,
    dayLabel,
    time: item.startLabel,
    barberName: item.barberName,
    serviceName: item.serviceName,
  });
  const size = compact ? "px-3 text-xs" : "w-full px-2 text-sm";

  return (
    <div className={className}>
      {item.customerWhatsapp ? (
        <a
          href={reminderUrl}
          target="_blank"
          rel="noopener noreferrer"
          title="Recordar por WhatsApp"
          className={`inline-flex min-h-11 items-center justify-center whitespace-nowrap rounded-xl border border-line bg-ink-3/60 font-semibold text-ivory transition hover:border-bronze/40 active:scale-[0.98] ${size}`}
        >
          {compact ? "Recordar WhatsApp" : "Recordar"}
        </a>
      ) : (
        !compact && <span />
      )}
      <StatusForm action={action} id={item.id} status="completed" variant="success" label="Completar" size={size} />
      <StatusForm
        action={action}
        id={item.id}
        status="cancelled"
        variant="danger"
        label="Cancelar"
        size={size}
        confirm={`¿Cancelar el turno de ${item.customerName} a las ${item.startLabel}? El horario queda libre.`}
      />
    </div>
  );
}

type StatusFormProps = {
  action: Action;
  id: string;
  status: Exclude<AppointmentStatus, "confirmed">;
  variant: "success" | "danger";
  label: string;
  size: string;
  confirm?: string;
};

function StatusForm({ action, id, status, variant, label, size, confirm }: StatusFormProps) {
  return (
    <ActionForm action={action} className="space-y-1 text-center">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="status" value={status} />
      <SubmitButton variant={variant} confirm={confirm} className={`whitespace-nowrap ${size}`}>
        {label}
      </SubmitButton>
    </ActionForm>
  );
}

const STATUS_STYLES: Record<AppointmentStatus, { label: string; className: string }> = {
  confirmed: { label: "Confirmado", className: "bg-bronze/10 text-bronze-soft ring-1 ring-bronze/25" },
  completed: { label: "Completado", className: "bg-emerald-400/10 text-emerald-300 ring-1 ring-emerald-400/20" },
  cancelled: { label: "Cancelado", className: "bg-ink-3 text-muted ring-1 ring-line" },
};

function StatusBadge({ status }: { status: AppointmentStatus }) {
  const { label, className } = STATUS_STYLES[status];
  return <span className={`inline-flex shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${className}`}>{label}</span>;
}

function reminderDayLabel(date: string, today: string): string {
  if (date === today) return "hoy";
  if (date === addDays(today, 1)) return "mañana";
  return `el ${formatLongDate(date)}`;
}
