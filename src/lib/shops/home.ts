// Local que se sirve en la raíz del dominio: "/" y "/admin" en vez de "/barberia-rodri/...".
// Sin dependencias: lo importa también next.config.ts (rewrites/redirects).

export const HOME_SHOP_SLUG = "barberia-rodri";

/** URL pública de una página del local. Ej: shopPath(slug, "/admin"). */
export function shopPath(slug: string, subpath = ""): string {
  if (slug === HOME_SHOP_SLUG) return subpath || "/";
  return `/${slug}${subpath}`;
}
