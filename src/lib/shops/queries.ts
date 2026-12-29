import { createServiceClient } from "@/lib/supabase/server";
import type { PublicShop } from "@/lib/types";

// Columnas públicas del local: nunca pin_hash.
const BASE_SHOP_COLUMNS =
  "id, slug, name, address, phone, timezone, loyalty_goal_visits, loyalty_reward_text, created_at";
// Agregadas después (ver migración en supabase/schema.sql).
const INFO_SHOP_COLUMNS = "opening_hours, cancellation_notice_hours";

/** Postgres: "undefined_column" — la migración todavía no se corrió. */
const UNDEFINED_COLUMN = "42703";

/** Resuelve el slug de la URL al local. null si no existe. */
export async function getShopBySlug(slug: string): Promise<PublicShop | null> {
  const full = await selectShop(slug, `${BASE_SHOP_COLUMNS}, ${INFO_SHOP_COLUMNS}`);
  if (full.error?.code !== UNDEFINED_COLUMN) return unwrap(full);

  // Base sin migrar: seguimos funcionando sin horario ni política.
  const base = await selectShop(slug, BASE_SHOP_COLUMNS);
  const shop = unwrap(base);
  return shop && { ...shop, opening_hours: null, cancellation_notice_hours: null };
}

function selectShop(slug: string, columns: string) {
  return createServiceClient().from("shops").select(columns).eq("slug", slug).maybeSingle();
}

function unwrap({ data, error }: { data: unknown; error: { message: string } | null }): PublicShop | null {
  if (error) throw new Error(`No se pudo cargar el local: ${error.message}`);
  return data as PublicShop | null;
}
