import { createServiceClient } from "@/lib/supabase/server";
import type { Barber, BarberService, Service } from "@/lib/types";

// Lecturas del panel. Llamar solo después de validar la sesión del local.

export async function listServices(shopId: string): Promise<Service[]> {
  const { data, error } = await createServiceClient()
    .from("services")
    .select("*")
    .eq("shop_id", shopId)
    .order("is_active", { ascending: false })
    .order("name");
  if (error) throw new Error(`No se pudieron cargar los servicios: ${error.message}`);
  return data as Service[];
}

export async function listBarbersWithServices(
  shopId: string
): Promise<(Barber & { service_ids: string[] })[]> {
  const db = createServiceClient();
  const [barbers, links] = await Promise.all([
    db.from("barbers").select("*").eq("shop_id", shopId).order("is_active", { ascending: false }).order("name"),
    db.from("barber_services").select("barber_id, service_id").eq("shop_id", shopId),
  ]);
  if (barbers.error) throw new Error(`No se pudieron cargar los barberos: ${barbers.error.message}`);
  if (links.error) throw new Error(`No se pudieron cargar los servicios por barbero: ${links.error.message}`);

  const rows = links.data as Pick<BarberService, "barber_id" | "service_id">[];
  return (barbers.data as Barber[]).map((barber) => ({
    ...barber,
    service_ids: rows.filter((r) => r.barber_id === barber.id).map((r) => r.service_id),
  }));
}
