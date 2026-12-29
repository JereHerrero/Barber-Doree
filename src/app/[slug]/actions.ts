"use server";

import { getShopBySlug } from "@/lib/shops/queries";
import { BOOKING_DAYS_AHEAD, getSlotsForDay } from "@/lib/booking/queries";
import { createAppointment, findCustomerByWhatsapp, findOrCreateCustomer } from "@/lib/booking/create";
import { addDays, isDate, isTime, todayIn } from "@/lib/booking/time";
import { normalizeWhatsapp } from "@/lib/booking/whatsapp";
import { toLoyaltyCard, type LoyaltyCard } from "@/lib/loyalty/card";
import type { PublicShop } from "@/lib/types";

// Acciones públicas (sin login). Reciben el slug y resuelven el local en el
// servidor: nunca se confía en un shop_id que venga del navegador.

type Result<T> = { ok: true; value: T } | { ok: false; error: string };

const GENERIC_ERROR = "Algo salió mal. Probá de nuevo.";

function isBookableDate(shop: PublicShop, date: string): boolean {
  if (!isDate(date)) return false;
  const today = todayIn(shop.timezone);
  return date >= today && date <= addDays(today, BOOKING_DAYS_AHEAD - 1);
}

export async function fetchSlots(
  slug: string,
  serviceId: string,
  barberId: string,
  date: string
): Promise<Result<string[]>> {
  try {
    const shop = await getShopBySlug(slug);
    if (!shop) return { ok: false, error: "Local inexistente." };
    if (!isBookableDate(shop, date)) return { ok: false, error: "Fecha inválida." };

    const slots = await getSlotsForDay(shop, barberId, serviceId, date);
    if (!slots) return { ok: false, error: "Ese barbero no hace este servicio." };
    return { ok: true, value: slots };
  } catch {
    return { ok: false, error: GENERIC_ERROR };
  }
}

export type BookingRequest = {
  serviceId: string;
  barberId: string;
  date: string;
  time: string;
  name: string;
  whatsapp: string;
};

export type BookingConfirmation = {
  card: LoyaltyCard;
  /** Instantes ISO (UTC) del turno creado. */
  startTime: string;
  endTime: string;
};

export async function bookAppointment(slug: string, req: BookingRequest): Promise<Result<BookingConfirmation>> {
  try {
    const shop = await getShopBySlug(slug);
    if (!shop) return { ok: false, error: "Local inexistente." };

    const name = req.name.trim().slice(0, 80);
    const whatsapp = normalizeWhatsapp(req.whatsapp);
    if (!name) return { ok: false, error: "Escribí tu nombre." };
    if (!whatsapp) return { ok: false, error: "WhatsApp inválido: usá solo números, con código de área." };
    if (!isBookableDate(shop, req.date) || !isTime(req.time)) return { ok: false, error: "Horario inválido." };

    // El horario tiene que ser uno de los ofrecidos (dentro del horario del barbero, no pasado).
    const slots = await getSlotsForDay(shop, req.barberId, req.serviceId, req.date);
    if (!slots) return { ok: false, error: "Ese barbero no hace este servicio." };
    if (!slots.includes(req.time)) return { ok: false, error: "Ese horario ya no está disponible. Elegí otro." };

    const customer = await findOrCreateCustomer(shop.id, name, whatsapp);
    const result = await createAppointment({
      shop,
      barberId: req.barberId,
      serviceId: req.serviceId,
      customerId: customer.id,
      date: req.date,
      time: req.time,
    });
    if (!result.ok) {
      return {
        ok: false,
        error: result.slotTaken ? "Uy, ese horario se acaba de ocupar. Elegí otro." : "No se pudo reservar el turno.",
      };
    }
    return {
      ok: true,
      value: { card: toLoyaltyCard(customer, shop), startTime: result.startTime, endTime: result.endTime },
    };
  } catch {
    return { ok: false, error: GENERIC_ERROR };
  }
}

export async function fetchLoyaltyCard(slug: string, rawWhatsapp: string): Promise<Result<LoyaltyCard>> {
  try {
    const shop = await getShopBySlug(slug);
    if (!shop) return { ok: false, error: "Local inexistente." };

    const whatsapp = normalizeWhatsapp(rawWhatsapp);
    if (!whatsapp) return { ok: false, error: "WhatsApp inválido: usá solo números, con código de área." };

    const customer = await findCustomerByWhatsapp(shop.id, whatsapp);
    if (!customer) return { ok: false, error: "No encontramos una tarjeta con ese WhatsApp. ¡Reservá tu primer turno!" };
    return { ok: true, value: toLoyaltyCard(customer, shop) };
  } catch {
    return { ok: false, error: GENERIC_ERROR };
  }
}
