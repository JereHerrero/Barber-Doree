// Links para después de reservar: confirmación por WhatsApp y Google Calendar.
// Funciones puras: se pueden usar en el navegador.

export type BookedAppointment = {
  shopName: string;
  shopAddress: string | null;
  /** Solo dígitos, o null si el local no cargó teléfono. */
  shopWhatsapp: string | null;
  serviceName: string;
  barberName: string;
  customerName: string;
  /** Texto ya formateado para humanos, ej: "lunes 29 de diciembre a las 10:30 hs". */
  whenText: string;
  /** Instantes ISO (UTC). */
  startTime: string;
  endTime: string;
};

/** wa.me al local con el mensaje redactado (si no hay teléfono, el cliente elige el contacto). */
export function whatsappConfirmationUrl(a: BookedAppointment): string {
  const text =
    `¡Hola ${a.shopName}! Soy ${a.customerName}. ` +
    `Reservé ${a.serviceName} con ${a.barberName} el ${a.whenText}. ¡Nos vemos!`;
  return `https://wa.me/${a.shopWhatsapp ?? ""}?text=${encodeURIComponent(text)}`;
}

export function googleCalendarUrl(a: BookedAppointment): string {
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: `${a.serviceName} · ${a.shopName}`,
    dates: `${toCalendarStamp(a.startTime)}/${toCalendarStamp(a.endTime)}`,
    details: `Turno con ${a.barberName}.`,
  });
  if (a.shopAddress) params.set("location", a.shopAddress);
  return `https://calendar.google.com/calendar/render?${params}`;
}

/** "2026-12-29T13:30:00.000Z" → "20261229T133000Z" */
function toCalendarStamp(iso: string): string {
  return new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}
