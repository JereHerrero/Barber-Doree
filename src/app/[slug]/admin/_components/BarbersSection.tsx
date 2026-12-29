import { WEEK_DAYS } from "@/lib/admin/forms";
import type { Barber, Service, WorkDays } from "@/lib/types";
import { BarberAvatar } from "../../_components/BarberAvatar";
import { saveBarber, toggleBarber, uploadBarberPhoto } from "../actions";
import { ActionForm, SubmitButton } from "./ActionForm";
import { PhotoUpload } from "./PhotoUpload";
import { ActiveBadge, Field, ItemCard, inputClass } from "./fields";

export type BarberWithServices = Barber & { service_ids: string[] };

type Props = { slug: string; barbers: BarberWithServices[]; services: Service[] };

export function BarbersSection({ slug, barbers, services }: Props) {
  const save = saveBarber.bind(null, slug);
  const toggle = toggleBarber.bind(null, slug);

  return (
    <section className="space-y-3">
      <ItemCard summary={<span className="font-medium">+ Nuevo barbero</span>}>
        <BarberForm action={save} services={services} />
      </ItemCard>

      {barbers.length === 0 && <p className="text-sm text-muted">Todavía no cargaste barberos.</p>}

      {barbers.map((barber) => (
        <ItemCard
          key={barber.id}
          summary={
            <>
              <BarberAvatar name={barber.name} photoUrl={barber.photo_url} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{barber.name}</p>
                <p className="truncate text-sm text-muted">{summarizeDays(barber.work_days)}</p>
              </div>
              <ActiveBadge active={barber.is_active} />
            </>
          }
        >
          <PhotoUpload action={uploadBarberPhoto.bind(null, slug, barber.id)} label={barber.photo_url ? "Cambiar foto" : "Subir foto"} />
          <BarberForm action={save} services={services} barber={barber} />
          <ActionForm action={toggle}>
            <input type="hidden" name="id" value={barber.id} />
            <input type="hidden" name="is_active" value={String(!barber.is_active)} />
            <SubmitButton variant="secondary">{barber.is_active ? "Desactivar" : "Activar"}</SubmitButton>
          </ActionForm>
        </ItemCard>
      ))}
    </section>
  );
}

function summarizeDays(workDays: WorkDays): string {
  const days = WEEK_DAYS.filter(({ key }) => workDays[key]).map(({ label }) => label.slice(0, 3));
  return days.length ? days.join(" · ") : "Sin horarios";
}

type FormProps = {
  action: Parameters<typeof ActionForm>[0]["action"];
  services: Service[];
  barber?: BarberWithServices;
};

function BarberForm({ action, services, barber }: FormProps) {
  return (
    <ActionForm action={action} className="space-y-4">
      {barber && <input type="hidden" name="id" value={barber.id} />}
      <Field label="Nombre">
        <input name="name" required defaultValue={barber?.name} className={inputClass} />
      </Field>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Días y horarios</legend>
        {WEEK_DAYS.map(({ key, label }) => {
          const day = barber?.work_days[key];
          return (
            <div key={key} className="grid grid-cols-[1fr_auto_auto] items-center gap-2">
              <label className="flex min-h-11 items-center gap-2">
                <input type="checkbox" name={`day_${key}`} defaultChecked={!!day} className="size-5" />
                <span>{label}</span>
              </label>
              <input
                type="time"
                name={`start_${key}`}
                defaultValue={day?.start ?? "09:00"}
                aria-label={`${label} desde`}
                className="min-h-11 rounded-xl border border-line bg-ink px-2 text-ivory"
              />
              <input
                type="time"
                name={`end_${key}`}
                defaultValue={day?.end ?? "18:00"}
                aria-label={`${label} hasta`}
                className="min-h-11 rounded-xl border border-line bg-ink px-2 text-ivory"
              />
            </div>
          );
        })}
      </fieldset>

      <fieldset className="space-y-1">
        <legend className="text-sm font-medium">Servicios que hace</legend>
        {services.length === 0 && <p className="text-sm text-muted">Primero cargá servicios.</p>}
        {services.map((service) => (
          <label key={service.id} className="flex min-h-11 items-center gap-2">
            <input
              type="checkbox"
              name="service_ids"
              value={service.id}
              defaultChecked={barber?.service_ids.includes(service.id)}
              className="size-5"
            />
            <span>{service.name}</span>
            {!service.is_active && <span className="text-xs text-muted">(inactivo)</span>}
          </label>
        ))}
      </fieldset>

      <SubmitButton>{barber ? "Guardar cambios" : "Crear barbero"}</SubmitButton>
    </ActionForm>
  );
}
