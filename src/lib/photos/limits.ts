// Límites de las fotos. Sin dependencias: los usan el navegador (que las achica) y el servidor.

export const MAX_GALLERY_PHOTOS = 12;
/** Peso máximo por foto ya achicada. Las Server Actions aceptan hasta 1 MB por pedido. */
export const MAX_PHOTO_BYTES = 900_000;
/** Lado mayor de la foto, en píxeles. */
export const PHOTO_MAX_SIDE = 1400;
