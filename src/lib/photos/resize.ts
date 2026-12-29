import { MAX_PHOTO_BYTES, PHOTO_MAX_SIDE } from "./limits";

/** Achica una foto en el navegador y la pasa a JPEG, para que suba rápido desde el celular. */
export async function resizePhoto(file: File): Promise<File> {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, PHOTO_MAX_SIDE / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);

  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas no disponible");
  context.fillStyle = "#fff"; // los PNG transparentes quedarían negros
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();

  for (const quality of [0.85, 0.7, 0.5, 0.3]) {
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
    if (blob && blob.size <= MAX_PHOTO_BYTES) return new File([blob], "foto.jpg", { type: "image/jpeg" });
  }
  throw new Error("No se pudo achicar la foto");
}
