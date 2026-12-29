// Recordatorio de turno por WhatsApp (función pura).

export type ReminderInput = {
  customerName: string;
  /** Solo dígitos, con código de país. */
  customerWhatsapp: string;
  /** "hoy", "mañana" o "el lunes 29 de diciembre". */
  dayLabel: string;
  time: string;
  barberName: string;
  serviceName: string;
};

export function whatsappReminderUrl(r: ReminderInput): string {
  const text =
    `Hola ${r.customerName}, te recordamos tu turno ${r.dayLabel} a las ${r.time} hs ` +
    `con ${r.barberName} para ${r.serviceName}. ¡Te esperamos!`;
  return `https://wa.me/${r.customerWhatsapp}?text=${encodeURIComponent(text)}`;
}
