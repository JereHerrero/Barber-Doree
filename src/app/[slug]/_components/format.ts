// Formateo para mostrar en pantalla (es-AR).

const priceFormat = new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 });

export function formatPrice(price: number): string {
  return priceFormat.format(price);
}

/** Las fechas "YYYY-MM-DD" se formatean al mediodía UTC para que no cambie el día. */
function asDate(date: string): Date {
  return new Date(`${date}T12:00:00Z`);
}

export function formatWeekday(date: string): string {
  return asDate(date).toLocaleDateString("es-AR", { weekday: "short", timeZone: "UTC" }).replace(".", "");
}

export function formatDayMonth(date: string): string {
  return asDate(date).toLocaleDateString("es-AR", { day: "numeric", month: "short", timeZone: "UTC" }).replace(".", "");
}

export function formatLongDate(date: string): string {
  return asDate(date).toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
}

export function whatsappStorageKey(slug: string): string {
  return `barber:${slug}:whatsapp`;
}
