// Piezas compartidas por las secciones del panel (tema carbón/bronce, igual que la página pública).

export { inputClass } from "../../_components/ui";

export const cardClass = "rounded-2xl border border-line bg-ink-2";

type FieldProps = { label: string; children: React.ReactNode };

export function Field({ label, children }: FieldProps) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-medium text-muted">{label}</span>
      {children}
    </label>
  );
}

/** Título de sección del panel, con acciones opcionales a la derecha. */
export function SectionHeader({ title, subtitle, children }: { title: string; subtitle?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="font-display text-3xl text-ivory md:text-4xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted first-letter:uppercase">{subtitle}</p>}
      </div>
      {children}
    </div>
  );
}

export function ActiveBadge({ active }: { active: boolean }) {
  return active ? (
    <span className="rounded-full bg-emerald-400/10 px-2 py-0.5 text-xs text-emerald-300">Activo</span>
  ) : (
    <span className="rounded-full bg-ink-3 px-2 py-0.5 text-xs text-muted">Inactivo</span>
  );
}

/** Tarjeta desplegable: el resumen se toca para abrir el formulario de edición. */
export function ItemCard({ summary, children }: { summary: React.ReactNode; children: React.ReactNode }) {
  return (
    <details className={`${cardClass} transition hover:border-bronze/30`}>
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-4 py-3">{summary}</summary>
      <div className="space-y-4 border-t border-line p-4">{children}</div>
    </details>
  );
}
