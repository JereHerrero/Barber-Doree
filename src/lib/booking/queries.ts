import { createServiceClient } from "@/lib/supabase/server";
import { getAvailableSlots } from "@/lib/availability";
import { addDays, zonedToUtcIso } from "./time";
import type { Appointment, Barber, BarberService, PublicShop, Service } from "@/lib/types";

// Lecturas públicas del flujo de reserva. Toda query filtra por shop_id.

export type BookingService = Pick<Service, "id" | "name" | "price" | "duration_minutes">;
export type BookingBarber = Pick<Barber, "id" | "name" | "photo_url" | "work_days"> & { service_ids: string[] };

/** Cuántos días hacia adelante se puede reservar. */
export const BOOKING_DAYS_AHEAD = 14;

/** Servicios activos y barberos activos con los servicios que hacen. */
export async function getBookingCatalog(
  shopId: string
): Promise<{ services: BookingService[]; barbers: BookingBarber[] }> {
  const db = createServiceClient();
  const [services, barbers, links] = await Promise.all([
    db.from("services").select("id, name, price, duration_minutes").eq("shop_id", shopId).eq("is_active", true).order("name"),
    db.from("barbers").select("id, name, photo_url, work_days").eq("shop_id", shopId).eq("is_active", true).order("name"),
    db.from("barber_services").select("barber_id, service_id").eq("shop_id", shopId),
  ]);
  if (services.error || barbers.error || links.error) throw new Error("No se pudo cargar el catálogo del local.");

  const rows = links.data as Pick<BarberService, "barber_id" | "service_id">[];
  return {
    services: (services.data as BookingService[]).map((s) => ({ ...s, price: Number(s.price) })),
    barbers: (barbers.data as Omit<BookingBarber, "service_ids">[]).map((b) => ({
      ...b,
      service_ids: rows.filter((r) => r.barber_id === b.id).map((r) => r.service_id),
    })),
  };
}

/**
 * Horarios libres ("HH:MM") de un barbero para un servicio en un día.
 * null si el servicio/barbero no existe, está inactivo, es de otro local
 * o el barbero no hace ese servicio.
 */
export async function getSlotsForDay(
  shop: PublicShop,
  barberId: string,
  serviceId: string,
  date: string
): Promise<string[] | null> {
  const db = createServiceClient();
  const [service, barber, link] = await Promise.all([
    db.from("services").select("duration_minutes").eq("shop_id", shop.id).eq("id", serviceId).eq("is_active", true).maybeSingle(),
    db.from("barbers").select("work_days").eq("shop_id", shop.id).eq("id", barberId).eq("is_active", true).maybeSingle(),
    db.from("barber_services").select("barber_id").eq("shop_id", shop.id).eq("barber_id", barberId).eq("service_id", serviceId).maybeSingle(),
  ]);
  if (service.error || barber.error || link.error) throw new Error("No se pudo calcular la disponibilidad.");
  if (!service.data || !barber.data || !link.data) return null;

  const dayStart = zonedToUtcIso(date, "00:00", shop.timezone);
  const dayEnd = zonedToUtcIso(addDays(date, 1), "00:00", shop.timezone);
  const { data: appointments, error } = await db
    .from("appointments")
    .select("start_time, end_time, status")
    .eq("shop_id", shop.id)
    .eq("barber_id", barberId)
    .neq("status", "cancelled")
    .lt("start_time", dayEnd)
    .gt("end_time", dayStart);
  if (error) throw new Error("No se pudieron leer los turnos.");

  return getAvailableSlots({
    date,
    workDays: (barber.data as Pick<Barber, "work_days">).work_days,
    durationMinutes: (service.data as Pick<Service, "duration_minutes">).duration_minutes,
    appointments: appointments as Pick<Appointment, "start_time" | "end_time" | "status">[],
    timeZone: shop.timezone,
  });
}
