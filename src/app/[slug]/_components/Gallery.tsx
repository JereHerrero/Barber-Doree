import type { GalleryPhoto } from "@/lib/photos/storage";

/** Trabajos del local: tira deslizable en celular, grilla en pantallas grandes. */
export function Gallery({ photos }: { photos: GalleryPhoto[] }) {
  return (
    <ul
      tabIndex={0}
      aria-label="Fotos de trabajos, deslizá para ver más"
      className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:scroll-px-6 sm:px-6 lg:mx-0 lg:grid lg:grid-cols-4 lg:overflow-visible lg:px-0"
    >
      {photos.map((photo, i) => (
        <li key={photo.name} className="w-[72%] shrink-0 snap-start sm:w-[38%] lg:w-auto">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={photo.url}
            alt={`Trabajo ${i + 1} de ${photos.length}`}
            loading="lazy"
            className="aspect-[4/5] w-full rounded-2xl bg-ink-2 object-cover"
          />
        </li>
      ))}
    </ul>
  );
}
