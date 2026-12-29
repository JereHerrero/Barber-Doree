import { createServiceClient } from "@/lib/supabase/server";
import { MAX_GALLERY_PHOTOS, MAX_PHOTO_BYTES } from "./limits";

// Fotos en Supabase Storage, separadas por local: "<shop_id>/galeria/…" y
// "<shop_id>/barberos/…". El bucket se crea en supabase/schema.sql.

const BUCKET = "shop-photos";
const NAME_RE = /^[\w-]+\.jpg$/;

export type GalleryPhoto = { name: string; url: string };

/** Fotos de la galería, las más nuevas primero. Si algo falla devuelve [] para no romper la página. */
export async function listGallery(shopId: string): Promise<GalleryPhoto[]> {
  const folder = galleryFolder(shopId);
  const { data, error } = await storage().list(folder, {
    limit: MAX_GALLERY_PHOTOS,
    sortBy: { column: "name", order: "desc" },
  });
  if (error) {
    console.error(`No se pudo leer la galería: ${error.message}`);
    return [];
  }
  return data.filter((f) => NAME_RE.test(f.name)).map((f) => ({ name: f.name, url: publicUrl(`${folder}/${f.name}`) }));
}

/** Los dos guardados devuelven un mensaje de error, o null si salió bien. */
export async function addGalleryPhoto(shopId: string, file: unknown): Promise<string | null> {
  if ((await listGallery(shopId)).length >= MAX_GALLERY_PHOTOS) {
    return `La galería admite hasta ${MAX_GALLERY_PHOTOS} fotos. Borrá alguna para subir otra.`;
  }
  const saved = await upload(galleryFolder(shopId), file);
  return "error" in saved ? saved.error : null;
}

export async function removeGalleryPhoto(shopId: string, name: string): Promise<string | null> {
  if (!NAME_RE.test(name)) return "Foto inválida.";
  const { error } = await storage().remove([`${galleryFolder(shopId)}/${name}`]);
  return error ? "No se pudo borrar la foto. Probá de nuevo." : null;
}

/** Reemplaza la foto del barbero (solo si es del local) y borra la anterior. */
export async function setBarberPhoto(shopId: string, barberId: string, file: unknown): Promise<string | null> {
  const db = createServiceClient();
  const { data: barber } = await db.from("barbers").select("photo_url").eq("shop_id", shopId).eq("id", barberId).maybeSingle();
  if (!barber) return "Barbero inválido.";

  const folder = `${shopId}/barberos`;
  const saved = await upload(folder, file);
  if ("error" in saved) return saved.error;

  const { error } = await db.from("barbers").update({ photo_url: publicUrl(saved.path) }).eq("shop_id", shopId).eq("id", barberId);
  if (error) {
    await storage().remove([saved.path]);
    return "No se pudo guardar la foto del barbero.";
  }

  const oldPrefix = publicUrl(`${folder}/`);
  const oldUrl = barber.photo_url as string | null;
  if (oldUrl?.startsWith(oldPrefix)) await storage().remove([`${folder}/${oldUrl.slice(oldPrefix.length)}`]);
  return null;
}

function storage() {
  return createServiceClient().storage.from(BUCKET);
}

function galleryFolder(shopId: string): string {
  return `${shopId}/galeria`;
}

function publicUrl(path: string): string {
  return storage().getPublicUrl(path).data.publicUrl;
}

async function upload(folder: string, file: unknown): Promise<{ path: string } | { error: string }> {
  if (!(file instanceof File) || file.size === 0) return { error: "Elegí una foto." };
  if (file.size > MAX_PHOTO_BYTES) return { error: "La foto es muy pesada." };

  const bytes = new Uint8Array(await file.arrayBuffer());
  const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (!isJpeg) return { error: "El archivo no es una foto válida." };

  // La fecha adelante ordena la galería; el resto evita nombres repetidos.
  const path = `${folder}/${Date.now()}-${crypto.randomUUID()}.jpg`;
  const { error } = await storage().upload(path, bytes, { contentType: "image/jpeg", cacheControl: "31536000" });
  if (error) {
    console.error(`No se pudo subir la foto: ${error.message}`);
    return { error: "No se pudo subir la foto. Probá de nuevo." };
  }
  return { path };
}
