import { createServiceClient } from "@/lib/supabase/server";
import { addDays, timeIn, zonedToUtcIso } from "@/lib/booking/time";
import type { Appointment, AppointmentStatus, Barber, Customer, PublicShop, Service } from "@/lib/types";

// Agenda del panel. Llamar solo después de validar la sesión del local.

export type AgendaItem = {
  id: string;
  status: AppointmentStatus;
  /** "HH:MM" en la zona del local. */
  startLabel: string;
  endLabel: string;
  customerName: string;
  customerWhatsapp: string;
  serviceName: string;
  barberName: string;
};

export type AgendaBarber = Pick<Barber, "id" | "name" | "is_active">;

export async function listAgendaBarbers(shopId: string): Promise<AgendaBarber[]> {
  const { data, error } = await createServiceClient()
    .from("barbers")
    .select("id, name, is_active")
    .eq("shop_id", shopId)
    .order("is_active", { ascending: false })
    .order("name");
  if (error) throw new Error(`No se pudieron cargar los barberos: ${error.message}`);
  return data as AgendaBarber[];
}

type AppointmentRow = Pick<Appointment, "id" | "barber_id" | "service_id" | "customer_id" | "start_time" | "end_time" | "status">;

/** Turnos que empiezan en `date` (día local del local), ordenados por hora. */
export async function listAgenda(shop: PublicShop, date: string, barberId?: string): Promise<AgendaItem[]> {
  const db = createServiceClient();
  let query = db
    .from("appointments")
    .select("id, barber_id, service_id, customer_id, start_time, end_time, status")
    .eq("shop_id", shop.id)
    .gte("start_time", zonedToUtcIso(date, "00:00", shop.timezone))
    .lt("start_time", zonedToUtcIso(addDays(date, 1), "00:00", shop.timezone))
    .order("start_time");
  if (barberId) query = query.eq("barber_id", barberId);

  const { data, error } = await query;
  if (error) throw new Error(`No se pudieron cargar los turnos: ${error.message}`);
  const rows = data as AppointmentRow[];
  if (rows.length === 0) return [];

  const customerIds = [...new Set(rows.map((r) => r.customer_id))];
  const [customers, services, barbers] = await Promise.all([
    db.from("customers").select("id, name, whatsapp").eq("shop_id", shop.id).in("id", customerIds),
    db.from("services").select("id, name").eq("shop_id", shop.id),
    db.from("barbers").select("id, name").eq("shop_id", shop.id),
  ]);
  if (customers.error || services.error || barbers.error) throw new Error("No se pudieron cargar los datos de los turnos.");

  const customerById = new Map((customers.data as Pick<Customer, "id" | "name" | "whatsapp">[]).map((c) => [c.id, c]));
  const serviceName = new Map((services.data as Pick<Service, "id" | "name">[]).map((s) => [s.id, s.name]));
  const barberName = new Map((barbers.data as Pick<Barber, "id" | "name">[]).map((b) => [b.id, b.name]));

  return rows.map((r) => {
    const customer = customerById.get(r.customer_id);
    return {
      id: r.id,
      status: r.status,
      startLabel: timeIn(r.start_time, shop.timezone),
      endLabel: timeIn(r.end_time, shop.timezone),
      customerName: customer?.name ?? "Cliente",
      customerWhatsapp: customer?.whatsapp ?? "",
      serviceName: serviceName.get(r.service_id) ?? "Servicio",
      barberName: barberName.get(r.barber_id) ?? "Barbero",
    };
  });
}
