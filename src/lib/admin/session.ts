import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { getShopBySlug } from "@/lib/shops/queries";
import { shopPath } from "@/lib/shops/home";
import type { PublicShop } from "@/lib/types";

// Sesión del panel: cookie httpOnly firmada con HMAC.
// Formato del token: "<shop_id>.<expira_en_ms>.<firma>".

const SESSION_HOURS = 12;

function cookieName(slug: string) {
  return `admin_${slug}`;
}

function secret(): string {
  const value = process.env.ADMIN_SESSION_SECRET;
  if (!value || value.length < 32) {
    throw new Error("Falta ADMIN_SESSION_SECRET (mínimo 32 caracteres) en el entorno.");
  }
  return value;
}

function sign(payload: string): string {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}

function isValidToken(token: string, shopId: string): boolean {
  const [tokenShopId, expiresAt, signature] = token.split(".");
  if (!tokenShopId || !expiresAt || !signature) return false;

  const expected = Buffer.from(sign(`${tokenShopId}.${expiresAt}`));
  const received = Buffer.from(signature);
  if (expected.length !== received.length || !timingSafeEqual(expected, received)) return false;

  return tokenShopId === shopId && Number(expiresAt) > Date.now();
}

/** Guarda la sesión del local. Llamar solo después de validar el PIN. */
export async function startAdminSession(shop: PublicShop) {
  const expiresAt = Date.now() + SESSION_HOURS * 60 * 60 * 1000;
  const payload = `${shop.id}.${expiresAt}`;
  const cookieStore = await cookies();
  cookieStore.set(cookieName(shop.slug), `${payload}.${sign(payload)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: shopPath(shop.slug, "/admin"),
    expires: new Date(expiresAt),
  });
}

export async function endAdminSession(slug: string) {
  const cookieStore = await cookies();
  cookieStore.delete({ name: cookieName(slug), path: shopPath(slug, "/admin") });
}

/** Devuelve el local si hay sesión válida para ese slug; si no, null. */
export async function getAdminShop(slug: string): Promise<PublicShop | null> {
  const shop = await getShopBySlug(slug);
  if (!shop) return null;

  const cookieStore = await cookies();
  const token = cookieStore.get(cookieName(slug))?.value;
  return token && isValidToken(token, shop.id) ? shop : null;
}

/** Para Server Actions: corta la ejecución si no hay sesión válida. */
export async function requireAdminShop(slug: string): Promise<PublicShop> {
  const shop = await getAdminShop(slug);
  if (!shop) throw new Error("Sesión vencida. Volvé a ingresar el PIN.");
  return shop;
}
