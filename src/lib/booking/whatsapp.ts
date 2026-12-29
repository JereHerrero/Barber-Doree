/**
 * Normaliza un WhatsApp a solo dígitos (sin "+", espacios ni guiones).
 * Devuelve null si no tiene entre 8 y 15 dígitos.
 */
export function normalizeWhatsapp(raw: string): string | null {
  const digits = raw.replace(/\D/g, "");
  return digits.length >= 8 && digits.length <= 15 ? digits : null;
}
