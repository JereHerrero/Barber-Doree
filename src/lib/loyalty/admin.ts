import { createServiceClient } from "@/lib/supabase/server";
import type { Customer, LoyaltyLog } from "@/lib/types";

// Fidelidad desde el panel (solo servidor). Llamar tras validar la sesión.

/** Lo que el panel necesita del cliente: nunca el qr_token. */
export type LoyaltyCustomer = Pick<Customer, "id" | "name" | "whatsapp" | "stamps_count">;

const COLUMNS = "id, name, whatsapp, stamps_count";
const SEARCH_LIMIT = 10;

export async function findCustomerByQrToken(shopId: string, qrToken: string): Promise<LoyaltyCustomer | null> {
  const { data, error } = await createServiceClient()
    .from("customers")
    .select(COLUMNS)
    .eq("shop_id", shopId)
    .eq("qr_token", qrToken)
    .maybeSingle();
  if (error) throw new Error("No se pudo buscar el cliente.");
  return data as LoyaltyCustomer | null;
}

/** Con 4+ dígitos busca por WhatsApp; si no, por nombre. */
export async function searchCustomers(shopId: string, rawQuery: string): Promise<LoyaltyCustomer[]> {
  const digits = rawQuery.replace(/\D/g, "");
  const name = rawQuery.replace(/[%_\\]/g, "").trim();

  let query = createServiceClient().from("customers").select(COLUMNS).eq("shop_id", shopId);
  if (digits.length >= 4) query = query.like("whatsapp", `%${digits}%`);
  else if (name.length >= 2) query = query.ilike("name", `%${name}%`);
  else return [];

  const { data, error } = await query.order("name").limit(SEARCH_LIMIT);
  if (error) throw new Error("No se pudo buscar el cliente.");
  return data as LoyaltyCustomer[];
}

/** Suma 1 sello y lo registra. Devuelve los sellos nuevos o null si el cliente no es del local. */
export async function addStamp(shopId: string, customerId: string): Promise<number | null> {
  const { data, error } = await createServiceClient().rpc("loyalty_add_stamp", {
    p_shop_id: shopId,
    p_customer_id: customerId,
  });
  if (error) throw new Error("No se pudo sumar el sello.");
  return data as number | null;
}

/** Descuenta la meta y registra el canje. null si no le alcanzan los sellos. */
export async function redeemReward(shopId: string, customerId: string): Promise<number | null> {
  const { data, error } = await createServiceClient().rpc("loyalty_redeem", {
    p_shop_id: shopId,
    p_customer_id: customerId,
  });
  if (error) throw new Error("No se pudo canjear el premio.");
  return data as number | null;
}

export type LoyaltyMovement = Pick<LoyaltyLog, "id" | "action" | "notes" | "created_at">;

/** Últimos sellos/canjes del cliente, del más nuevo al más viejo. */
export async function listMovements(shopId: string, customerId: string, limit = 6): Promise<LoyaltyMovement[]> {
  const { data, error } = await createServiceClient()
    .from("loyalty_logs")
    .select("id, action, notes, created_at")
    .eq("shop_id", shopId)
    .eq("customer_id", customerId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error("No se pudieron cargar los movimientos.");
  return data as LoyaltyMovement[];
}
