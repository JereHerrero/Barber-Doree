/** Sellos redondos: dorados los ganados, con número los que faltan y un regalo en el último. */
export function Stamps({ goal, filled }: { goal: number; filled: number }) {
  return (
    <div
      className="grid gap-2"
      style={{ gridTemplateColumns: `repeat(${columnsFor(goal)}, minmax(0, 3.25rem))` }}
      role="img"
      aria-label={`${filled} de ${goal} sellos`}
    >
      {Array.from({ length: goal }, (_, i) => {
        const isReward = i === goal - 1;
        return (
          <span key={i} className={`flex aspect-square items-center justify-center rounded-full ${stampStyle(i < filled, isReward)}`}>
            {isReward ? <GiftIcon /> : i < filled ? <ScissorsIcon /> : i + 1}
          </span>
        );
      })}
    </div>
  );
}

/** Hasta 6 entran en una fila; más, en filas completas cuando se puede (8 → 4, 10 → 5). */
function columnsFor(goal: number): number {
  if (goal <= 6) return goal;
  return [6, 5, 4].find((n) => goal % n === 0) ?? 5;
}

function stampStyle(isFilled: boolean, isReward: boolean): string {
  if (isFilled) return "leaf text-ink";
  if (isReward) return "border border-bronze bg-bronze/10 text-bronze-soft";
  return "border border-bronze/30 font-display text-lg text-muted";
}

const iconProps = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round", strokeLinejoin: "round", className: "size-[45%]" } as const;

function ScissorsIcon() {
  return (
    <svg {...iconProps}>
      <circle cx="6" cy="6" r="3" />
      <circle cx="6" cy="18" r="3" />
      <path d="M20 4 8.1 15.9M14.5 14.5 20 20M8.1 8.1 12 12" />
    </svg>
  );
}

function GiftIcon() {
  return (
    <svg {...iconProps}>
      <path d="M4 12v8h16v-8M3 8h18v4H3zM12 8v12M12 8S10.5 3.5 8 3.5 5.5 8 12 8zM12 8s1.5-4.5 4-4.5S18.5 8 12 8z" />
    </svg>
  );
}
