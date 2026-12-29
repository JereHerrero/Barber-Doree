// Puente entre las tarjetas de "Servicios" y el flujo de reserva, que viven en
// secciones distintas de la página: un evento del navegador + scroll suave.

export const BOOKING_SECTION_ID = "reservar";
const EVENT = "barber:select-service";

export function selectService(serviceId: string) {
  window.dispatchEvent(new CustomEvent<string>(EVENT, { detail: serviceId }));
  document.getElementById(BOOKING_SECTION_ID)?.scrollIntoView({ block: "start" });
}

/** Se suscribe a la selección; devuelve la función para desuscribirse. */
export function onServiceSelected(handler: (serviceId: string) => void): () => void {
  const listener = (e: Event) => handler((e as CustomEvent<string>).detail);
  window.addEventListener(EVENT, listener);
  return () => window.removeEventListener(EVENT, listener);
}
