import { createServiceClient } from "@/lib/supabase/server";
import { zonedToUtcIso } from "./time";
import type { Appointment, Customer, PublicShop } from "@/lib/types";

// Escrituras del flujo de reserva (solo servidor, service role).

const UNIQUE_VIOLATION = "23505";
const EXCLUSION_VIOLATION = "23P01"; // appointments_no_overlap

/**
 * Busca al cliente por (shop_id, whatsapp) o lo crea. El qr_token lo genera
 * la base (default aleatorio y único) al insertar.
 */
export async function findOrCreateCustomer(shopId: string, name: string, whatsapp: string): Promise<Customer> {
  const existing = await findCustomerByWhatsapp(shopId, whatsapp);
  if (existing) return existing;

  const { data, error } = await createServiceClient()
    .from("customers")
    .insert({ shop_id: shopId, name, whatsapp })
    .select("*")
    .single();
  if (data) return data as Customer;

  // Otra reserva lo creó en paralelo: lo leemos.
  if (error?.code === UNIQUE_VIOLATION) {
    const created = await findCustomerByWhatsapp(shopId, whatsapp);
    if (created) return created;
  }
  throw new Error("No se pudo registrar el cliente.");
}

export async function findCustomerByWhatsapp(shopId: string, whatsapp: string): Promise<Customer | null> {
  const { data, error } = await createServiceClient()
    .from("customers")
    .select("*")
    .eq("shop_id", shopId)
    .eq("whatsapp", whatsapp)
    .maybeSingle();
  if (error) throw new Error("No se pudo buscar el cliente.");
  return data as Customer | null;
}

type NewAppointment = {
  shop: PublicShop;
  barberId: string;
  serviceId: string;
  customerId: string;
  date: string;
  time: string;
};

export type CreateAppointmentResult =
  | { ok: true; startTime: string; endTime: string }
  | { ok: false; slotTaken: boolean };

/** Inserta el turno. end_time lo calcula el trigger; la superposición la frena la constraint. */
export async function createAppointment(input: NewAppointment): Promise<CreateAppointmentResult> {
  const { data, error } = await createServiceClient()
    .from("appointments")
    .insert({
      shop_id: input.shop.id,
      barber_id: input.barberId,
      service_id: input.serviceId,
      customer_id: input.customerId,
      start_time: zonedToUtcIso(input.date, input.time, input.shop.timezone),
    })
    .select("start_time, end_time")
    .single();
  if (data) {
    const row = data as Pick<Appointment, "start_time" | "end_time">;
    return { ok: true, startTime: row.start_time, endTime: row.end_time };
  }
  return { ok: false, slotTaken: error?.code === EXCLUSION_VIOLATION };
}
