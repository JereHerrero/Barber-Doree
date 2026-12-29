"use server";

import { refresh } from "next/cache";
import { createServiceClient } from "@/lib/supabase/server";
import { getShopBySlug } from "@/lib/shops/queries";
import { endAdminSession, getAdminShop, startAdminSession } from "@/lib/admin/session";
import { parseBarberForm, parseLoyaltyForm, parseServiceForm } from "@/lib/admin/forms";
import { addGalleryPhoto, removeGalleryPhoto, setBarberPhoto } from "@/lib/photos/storage";
import {
  addStamp,
  findCustomerByQrToken,
  listMovements,
  redeemReward,
  searchCustomers,
  type LoyaltyCustomer,
  type LoyaltyMovement,
} from "@/lib/loyalty/admin";
import type { AppointmentStatus } from "@/lib/types";

// Todas las acciones reciben el slug ligado con .bind(null, slug) y validan
// la sesión ANTES de tocar la base. Toda query filtra por shop_id.

export type ActionState = { error?: string; message?: string };

const SESSION_EXPIRED: ActionState = { error: "Sesión vencida. Recargá e ingresá el PIN." };

function idFrom(form: FormData): string | null {
  const id = form.get("id");
  return typeof id === "string" && id ? id : null;
}

function done(message: string): ActionState {
  refresh();
  return { message };
}

// ---------------------------------------------------------------- Sesión

export async function login(slug: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  const pin = form.get("pin");
  if (typeof pin !== "string" || !/^\d{4,8}$/.test(pin)) {
    return { error: "El PIN es de 4 a 8 números." };
  }

  const shop = await getShopBySlug(slug);
  if (!shop) return { error: "Local inexistente." };

  const { data: valid, error } = await createServiceClient().rpc("verify_shop_pin", {
    p_shop_id: shop.id,
    p_pin: pin,
  });
  if (error) return { error: "No se pudo validar el PIN. Probá de nuevo." };

  if (!valid) {
    await new Promise((r) => setTimeout(r, 800)); // frena intentos por fuerza bruta
    return { error: "PIN incorrecto." };
  }

  await startAdminSession(shop);
  return {};
}

export async function logout(slug: string) {
  await endAdminSession(slug);
}

const PIN_RE = /^\d{4,8}$/;

/** Cambia el PIN del local. La sesión actual sigue válida (no depende del PIN). */
export async function changePin(slug: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  const shop = await getAdminShop(slug);
  if (!shop) return SESSION_EXPIRED;

  const current = form.get("current_pin");
  const next = form.get("new_pin");
  const confirm = form.get("confirm_pin");
  if (typeof current !== "string" || typeof next !== "string" || typeof confirm !== "string") {
    return { error: "Completá los tres campos." };
  }
  if (!PIN_RE.test(next)) return { error: "El nuevo PIN tiene que tener de 4 a 8 números." };
  if (next !== confirm) return { error: "El nuevo PIN y la confirmación no coinciden." };
  if (next === current) return { error: "El nuevo PIN tiene que ser distinto del actual." };

  const db = createServiceClient();
  const { data: valid, error: verifyError } = PIN_RE.test(current)
    ? await db.rpc("verify_shop_pin", { p_shop_id: shop.id, p_pin: current })
    : { data: false, error: null };
  if (verifyError) return { error: "No se pudo validar el PIN. Probá de nuevo." };
  if (!valid) {
    await new Promise((r) => setTimeout(r, 800)); // frena intentos por fuerza bruta
    return { error: "El PIN actual es incorrecto." };
  }

  const { error } = await db.rpc("set_shop_pin", { p_shop_id: shop.id, p_pin: next });
  if (error) return { error: "No se pudo guardar el nuevo PIN. Probá de nuevo." };
  return { message: "PIN actualizado. Usalo la próxima vez que entres." };
}

// ------------------------------------------------------------- Servicios

export async function saveService(slug: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  const shop = await getAdminShop(slug);
  if (!shop) return SESSION_EXPIRED;

  const parsed = parseServiceForm(form);
  if (!parsed.ok) return { error: parsed.error };

  const db = createServiceClient();
  const id = idFrom(form);
  const { error } = id
    ? await db.from("services").update(parsed.value).eq("id", id).eq("shop_id", shop.id)
    : await db.from("services").insert({ ...parsed.value, shop_id: shop.id });

  if (error) return { error: "No se pudo guardar el servicio." };
  return done(id ? "Servicio actualizado." : "Servicio creado.");
}

export async function toggleService(slug: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  const shop = await getAdminShop(slug);
  if (!shop) return SESSION_EXPIRED;

  const id = idFrom(form);
  if (!id) return { error: "Servicio inválido." };

  const { error } = await createServiceClient()
    .from("services")
    .update({ is_active: form.get("is_active") === "true" })
    .eq("id", id)
    .eq("shop_id", shop.id);

  if (error) return { error: "No se pudo cambiar el estado." };
  return done("Listo.");
}

// --------------------------------------------------------------- Barberos

export async function saveBarber(slug: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  const shop = await getAdminShop(slug);
  if (!shop) return SESSION_EXPIRED;

  const parsed = parseBarberForm(form);
  if (!parsed.ok) return { error: parsed.error };
  const { name, work_days, service_ids } = parsed.value;

  const db = createServiceClient();
  let barberId = idFrom(form);

  if (barberId) {
    const { error } = await db
      .from("barbers")
      .update({ name, work_days })
      .eq("id", barberId)
      .eq("shop_id", shop.id);
    if (error) return { error: "No se pudo guardar el barbero." };
  } else {
    const { data, error } = await db
      .from("barbers")
      .insert({ shop_id: shop.id, name, work_days })
      .select("id")
      .single();
    if (error || !data) return { error: "No se pudo crear el barbero." };
    barberId = data.id as string;
  }

  const servicesError = await syncBarberServices(shop.id, barberId, service_ids);
  if (servicesError) return { error: servicesError };
  return done(idFrom(form) ? "Barbero actualizado." : "Barbero creado.");
}

/** Deja en barber_services exactamente los servicios elegidos (solo del mismo local). */
async function syncBarberServices(shopId: string, barberId: string, serviceIds: string[]) {
  const db = createServiceClient();

  const { data: shopServices, error: listError } = await db
    .from("services")
    .select("id")
    .eq("shop_id", shopId);
  if (listError) return "No se pudieron leer los servicios.";

  const allowed = new Set((shopServices ?? []).map((s) => s.id as string));
  const selected = serviceIds.filter((id) => allowed.has(id));

  const { error: deleteError } = await db
    .from("barber_services")
    .delete()
    .eq("shop_id", shopId)
    .eq("barber_id", barberId);
  if (deleteError) return "No se pudieron actualizar los servicios del barbero.";

  if (selected.length === 0) return null;
  const { error: insertError } = await db
    .from("barber_services")
    .insert(selected.map((service_id) => ({ shop_id: shopId, barber_id: barberId, service_id })));
  return insertError ? "No se pudieron guardar los servicios del barbero." : null;
}

export async function toggleBarber(slug: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  const shop = await getAdminShop(slug);
  if (!shop) return SESSION_EXPIRED;

  const id = idFrom(form);
  if (!id) return { error: "Barbero inválido." };

  const { error } = await createServiceClient()
    .from("barbers")
    .update({ is_active: form.get("is_active") === "true" })
    .eq("id", id)
    .eq("shop_id", shop.id);

  if (error) return { error: "No se pudo cambiar el estado." };
  return done("Listo.");
}

// ------------------------------------------------------------------ Fotos

export async function uploadBarberPhoto(slug: string, barberId: string, form: FormData): Promise<ActionState> {
  const shop = await getAdminShop(slug);
  if (!shop) return SESSION_EXPIRED;

  const error = await setBarberPhoto(shop.id, barberId, form.get("photo"));
  return error ? { error } : done("Foto actualizada.");
}

export async function uploadGalleryPhoto(slug: string, form: FormData): Promise<ActionState> {
  const shop = await getAdminShop(slug);
  if (!shop) return SESSION_EXPIRED;

  const error = await addGalleryPhoto(shop.id, form.get("photo"));
  return error ? { error } : done("Listo, ya se ve en la página.");
}

export async function deleteGalleryPhoto(slug: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  const shop = await getAdminShop(slug);
  if (!shop) return SESSION_EXPIRED;

  const error = await removeGalleryPhoto(shop.id, String(form.get("name") ?? ""));
  return error ? { error } : done("Foto borrada.");
}

// --------------------------------------------------------------- Fidelidad

export async function saveLoyalty(slug: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  const shop = await getAdminShop(slug);
  if (!shop) return SESSION_EXPIRED;

  const parsed = parseLoyaltyForm(form);
  if (!parsed.ok) return { error: parsed.error };

  const { error } = await createServiceClient()
    .from("shops")
    .update(parsed.value)
    .eq("id", shop.id);

  if (error) return { error: "No se pudo guardar la configuración." };
  return done("Fidelidad actualizada.");
}

// ------------------------------------------------------------------ Agenda

/** Solo se cierra un turno confirmado. Al cancelarlo, el horario queda libre. */
export async function setAppointmentStatus(slug: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  const shop = await getAdminShop(slug);
  if (!shop) return SESSION_EXPIRED;

  const id = idFrom(form);
  const status = form.get("status");
  if (!id || (status !== "completed" && status !== "cancelled")) return { error: "Acción inválida." };

  const { data, error } = await createServiceClient()
    .from("appointments")
    .update({ status: status satisfies AppointmentStatus })
    .eq("id", id)
    .eq("shop_id", shop.id)
    .eq("status", "confirmed")
    .select("id");

  if (error) return { error: "No se pudo actualizar el turno." };
  if (!data?.length) return { error: "El turno ya no está confirmado." };
  return done(status === "completed" ? "Turno completado." : "Turno cancelado: el horario quedó libre.");
}

// ------------------------------------------------------ Fidelidad (sellos)

export type LoyaltyResult<T> = { ok: true; value: T } | { ok: false; error: string };

const LOYALTY_SESSION_EXPIRED = { ok: false, error: SESSION_EXPIRED.error! } as const;
const LOYALTY_ERROR = { ok: false, error: "Algo salió mal. Probá de nuevo." } as const;
const QR_TOKEN_RE = /^[A-Za-z0-9_-]{8,128}$/;

export async function findLoyaltyCustomerByQr(slug: string, rawToken: string): Promise<LoyaltyResult<LoyaltyCustomer>> {
  try {
    const shop = await getAdminShop(slug);
    if (!shop) return LOYALTY_SESSION_EXPIRED;

    const token = rawToken.trim();
    if (!QR_TOKEN_RE.test(token)) return { ok: false, error: "Ese QR no es una tarjeta de este local." };

    const customer = await findCustomerByQrToken(shop.id, token);
    if (!customer) return { ok: false, error: "Ese QR no es una tarjeta de este local." };
    return { ok: true, value: customer };
  } catch {
    return LOYALTY_ERROR;
  }
}

export async function searchLoyaltyCustomers(slug: string, query: string): Promise<LoyaltyResult<LoyaltyCustomer[]>> {
  try {
    const shop = await getAdminShop(slug);
    if (!shop) return LOYALTY_SESSION_EXPIRED;
    return { ok: true, value: await searchCustomers(shop.id, query.slice(0, 80)) };
  } catch {
    return LOYALTY_ERROR;
  }
}

/** Devuelve los sellos actualizados del cliente. */
export async function addLoyaltyStamp(slug: string, customerId: string): Promise<LoyaltyResult<number>> {
  try {
    const shop = await getAdminShop(slug);
    if (!shop) return LOYALTY_SESSION_EXPIRED;

    const stamps = await addStamp(shop.id, customerId);
    if (stamps === null) return { ok: false, error: "Cliente no encontrado en este local." };
    return { ok: true, value: stamps };
  } catch {
    return LOYALTY_ERROR;
  }
}

/** Devuelve los sellos que le quedan después del canje. */
export async function redeemLoyaltyReward(slug: string, customerId: string): Promise<LoyaltyResult<number>> {
  try {
    const shop = await getAdminShop(slug);
    if (!shop) return LOYALTY_SESSION_EXPIRED;

    const stamps = await redeemReward(shop.id, customerId);
    if (stamps === null) return { ok: false, error: "Todavía no tiene los sellos necesarios." };
    return { ok: true, value: stamps };
  } catch {
    return LOYALTY_ERROR;
  }
}

/** Últimos movimientos del cliente (solo lectura). */
export async function getLoyaltyMovements(slug: string, customerId: string): Promise<LoyaltyResult<LoyaltyMovement[]>> {
  try {
    const shop = await getAdminShop(slug);
    if (!shop) return LOYALTY_SESSION_EXPIRED;
    return { ok: true, value: await listMovements(shop.id, customerId) };
  } catch {
    return LOYALTY_ERROR;
  }
}
