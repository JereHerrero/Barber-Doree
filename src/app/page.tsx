import type { Metadata } from "next";
import ShopPage, { generateMetadata as generateShopMetadata } from "./[slug]/page";

// La raíz muestra la landing de Barbe Dorée sin redirigir (la URL queda en "/").
// Reutiliza /[slug] tal cual: los links internos ya son anclas (#reservas, #fidelidad)
// o rutas absolutas (/barberia-rodri/admin), así que funcionan igual desde acá.
const HOME_SHOP_SLUG = "barberia-rodri";

// Igual que /[slug]: catálogo y fechas reservables se leen en cada request, no en el build.
export const dynamic = "force-dynamic";

const homeParams = () => Promise.resolve({ slug: HOME_SHOP_SLUG });

export function generateMetadata(): Promise<Metadata> {
  return generateShopMetadata({ params: homeParams() });
}

export default function Home() {
  return <ShopPage params={homeParams()} />;
}
