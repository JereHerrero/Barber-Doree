// Clases compartidas de la página pública (tema carbón/bronce, targets táctiles ≥ 44px).

export const inputClass =
  "min-h-12 w-full rounded-xl border border-line bg-ink px-4 text-base text-ivory placeholder:text-faint outline-none transition focus:border-bronze/70 focus:ring-2 focus:ring-bronze/20";

export const primaryButton =
  "inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-bronze px-5 font-semibold text-ink transition hover:bg-bronze-soft active:scale-[0.98] disabled:opacity-50";

export const secondaryButton =
  "inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-line bg-ink-3/60 px-5 font-semibold text-ivory transition hover:border-bronze/40 hover:bg-ink-3 active:scale-[0.98]";

/** Tarjeta u opción que se puede tocar. */
export const optionCard =
  "w-full rounded-2xl border border-line bg-ink-2 p-5 text-left transition hover:border-bronze/50 hover:bg-ink-3 active:scale-[0.99]";

export const panelClass = "rounded-2xl border border-line bg-ink-2 p-4 sm:p-6";

/** Tarjeta de fidelidad: se distingue de los paneles por el borde dorado y un brillo suave arriba. */
export const loyaltyCardClass =
  "rounded-2xl border border-bronze/40 bg-ink-2 bg-linear-to-br from-bronze/15 to-transparent to-50% p-5 text-ivory sm:p-6";

export const eyebrowClass = "text-[11px] font-semibold uppercase tracking-[0.28em] text-bronze";

export const badgeClass =
  "inline-flex items-center rounded-full border border-line bg-ink/60 px-2.5 py-0.5 text-xs font-medium text-muted";
