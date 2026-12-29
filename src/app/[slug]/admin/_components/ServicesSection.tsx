import type { Service } from "@/lib/types";
import { saveService, toggleService } from "../actions";
import { ActionForm, SubmitButton } from "./ActionForm";
import { ActiveBadge, Field, ItemCard, inputClass } from "./fields";

type Props = { slug: string; services: Service[] };

export function ServicesSection({ slug, services }: Props) {
  const save = saveService.bind(null, slug);
  const toggle = toggleService.bind(null, slug);

  return (
    <section className="space-y-3">
      <ItemCard summary={<span className="font-medium">+ Nuevo servicio</span>}>
        <ServiceForm action={save} />
      </ItemCard>

      {services.length === 0 && <p className="text-sm text-muted">Todavía no cargaste servicios.</p>}

      {services.map((service) => (
        <ItemCard
          key={service.id}
          summary={
            <>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{service.name}</p>
                <p className="text-sm text-muted">
                  ${Number(service.price).toLocaleString("es-AR")} · {service.duration_minutes} min
                </p>
              </div>
              <ActiveBadge active={service.is_active} />
            </>
          }
        >
          <ServiceForm action={save} service={service} />
          <ActionForm action={toggle}>
            <input type="hidden" name="id" value={service.id} />
            <input type="hidden" name="is_active" value={String(!service.is_active)} />
            <SubmitButton variant="secondary">{service.is_active ? "Desactivar" : "Activar"}</SubmitButton>
          </ActionForm>
        </ItemCard>
      ))}
    </section>
  );
}

type FormProps = {
  action: Parameters<typeof ActionForm>[0]["action"];
  service?: Service;
};

function ServiceForm({ action, service }: FormProps) {
  return (
    <ActionForm action={action} className="space-y-3">
      {service && <input type="hidden" name="id" value={service.id} />}
      <Field label="Nombre">
        <input name="name" required defaultValue={service?.name} placeholder="Corte" className={inputClass} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Precio ($)">
          <input
            name="price"
            type="number"
            inputMode="decimal"
            min={0}
            step="0.01"
            required
            defaultValue={service?.price}
            className={inputClass}
          />
        </Field>
        <Field label="Duración (min)">
          <input
            name="duration_minutes"
            type="number"
            inputMode="numeric"
            min={1}
            max={600}
            required
            defaultValue={service?.duration_minutes ?? 30}
            className={inputClass}
          />
        </Field>
      </div>
      <SubmitButton>{service ? "Guardar cambios" : "Crear servicio"}</SubmitButton>
    </ActionForm>
  );
}
