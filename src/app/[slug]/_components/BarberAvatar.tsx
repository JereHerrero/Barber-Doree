/** Foto del barbero o sus iniciales si no tiene. */
export function BarberAvatar({ name, photoUrl, size = "md" }: { name: string; photoUrl: string | null; size?: "md" | "lg" }) {
  const box = size === "lg" ? "size-16 text-xl" : "size-12 text-base";
  if (photoUrl) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={photoUrl} alt="" className={`${box} shrink-0 rounded-full object-cover ring-1 ring-line`} />;
  }
  return (
    <span
      aria-hidden
      className={`${box} flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-bronze-soft to-bronze-deep font-semibold text-ink ring-1 ring-bronze/30`}
    >
      {initials(name)}
    </span>
  );
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return parts
    .slice(0, 2)
    .map((p) => p.charAt(0).toUpperCase())
    .join("");
}
