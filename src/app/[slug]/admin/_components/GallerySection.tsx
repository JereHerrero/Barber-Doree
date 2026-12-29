import { MAX_GALLERY_PHOTOS } from "@/lib/photos/limits";
import type { GalleryPhoto } from "@/lib/photos/storage";
import { deleteGalleryPhoto, uploadGalleryPhoto } from "../actions";
import { ActionForm, SubmitButton } from "./ActionForm";
import { cardClass } from "./fields";
import { PhotoUpload } from "./PhotoUpload";

export function GallerySection({ slug, photos }: { slug: string; photos: GalleryPhoto[] }) {
  const isFull = photos.length >= MAX_GALLERY_PHOTOS;
  const remove = deleteGalleryPhoto.bind(null, slug);

  return (
    <section className="space-y-5">
      {isFull ? (
        <p className="text-sm text-muted">Llegaste al máximo de {MAX_GALLERY_PHOTOS} fotos. Borrá alguna para subir otra.</p>
      ) : (
        <PhotoUpload action={uploadGalleryPhoto.bind(null, slug)} label="Subir fotos" multiple />
      )}

      {photos.length === 0 ? (
        <p className={`${cardClass} p-5 text-sm text-muted`}>
          Todavía no hay fotos. La galería aparece en la página cuando subas la primera. Las verticales quedan mejor.
        </p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {photos.map((photo, i) => (
            <li key={photo.name} className="space-y-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo.url} alt={`Foto ${i + 1} de la galería`} loading="lazy" className="aspect-[4/5] w-full rounded-xl object-cover" />
              <ActionForm action={remove}>
                <input type="hidden" name="name" value={photo.name} />
                <SubmitButton variant="secondary" confirm="¿Borrar esta foto? No se puede deshacer." className="w-full">
                  Borrar
                </SubmitButton>
              </ActionForm>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
