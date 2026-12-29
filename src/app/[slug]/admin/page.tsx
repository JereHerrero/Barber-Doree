import { notFound } from "next/navigation";
import { Inter, Playfair_Display } from "next/font/google";
import { getAdminShop } from "@/lib/admin/session";
import { listBarbersWithServices, listServices } from "@/lib/admin/queries";
import { listAgenda, listAgendaBarbers } from "@/lib/agenda/queries";
import { isDate, todayIn } from "@/lib/booking/time";
import { listGallery } from "@/lib/photos/storage";
import { getShopBySlug } from "@/lib/shops/queries";
import type { PublicShop } from "@/lib/types";
import { login, logout } from "./actions";
import { PinLogin } from "./_components/PinLogin";
import { AdminShell, isAdminTab, type AdminTab } from "./_components/AdminShell";
import { AgendaSection } from "./_components/AgendaSection";
import { LoyaltyDesk } from "./_components/LoyaltyDesk";
import { ServicesSection } from "./_components/ServicesSection";
import { BarbersSection } from "./_components/BarbersSection";
import { GallerySection } from "./_components/GallerySection";
import { LoyaltySection } from "./_components/LoyaltySection";
import { SecuritySection } from "./_components/SecuritySection";
import { SectionHeader } from "./_components/fields";

// Mismas fuentes que la página pública (next/font las comparte).
const body = Inter({ subsets: ["latin"], variable: "--font-body", display: "swap" });
const heading = Playfair_Display({ subsets: ["latin"], variable: "--font-heading", display: "swap" });

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ tab?: string; date?: string; barber?: string }>;
};

export default async function AdminPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const { tab: rawTab, date, barber } = await searchParams;

  const shop = await getAdminShop(slug);
  if (!shop) {
    const publicShop = await getShopBySlug(slug);
    if (!publicShop) notFound();
    return (
      <div className={`${body.variable} ${heading.variable}`}>
        <PinLogin shopName={publicShop.name} action={login.bind(null, slug)} />
      </div>
    );
  }

  const tab: AdminTab = isAdminTab(rawTab) ? rawTab : "agenda";

  return (
    <div className={`${body.variable} ${heading.variable}`}>
      <AdminShell slug={slug} shopName={shop.name} tab={tab} logoutAction={logout.bind(null, slug)}>
        {tab === "agenda" && <AgendaTab shop={shop} date={date} barber={barber} />}
        {tab === "fidelidad" && (
          <div className="space-y-6">
            <SectionHeader title="Fidelidad" subtitle={`Cada ${shop.loyalty_goal_visits} visitas: ${shop.loyalty_reward_text}`} />
            <LoyaltyDesk slug={slug} goal={shop.loyalty_goal_visits} reward={shop.loyalty_reward_text} timezone={shop.timezone} />
            <div className="md:max-w-xl">
              <LoyaltySection shop={shop} />
            </div>
          </div>
        )}
        {tab === "servicios" && (
          <div className="space-y-6">
            <SectionHeader title="Servicios" subtitle="Precio, duración y estado de cada servicio." />
            <div className="max-w-3xl">
              <ServicesSection slug={slug} services={await listServices(shop.id)} />
            </div>
          </div>
        )}
        {tab === "barberos" && (
          <div className="space-y-6">
            <SectionHeader title="Barberos" subtitle="Foto, horarios y servicios habilitados." />
            <div className="max-w-3xl">
              <BarbersTab slug={slug} shopId={shop.id} />
            </div>
          </div>
        )}
        {tab === "galeria" && (
          <div className="space-y-6">
            <SectionHeader title="Galería" subtitle="Fotos de trabajos que se ven en la página del local." />
            <GallerySection slug={slug} photos={await listGallery(shop.id)} />
          </div>
        )}
        {tab === "seguridad" && (
          <div className="space-y-6">
            <SectionHeader title="Seguridad" subtitle="Cambiá el PIN para entrar al panel." />
            <div className="max-w-md">
              <SecuritySection slug={slug} />
            </div>
          </div>
        )}
      </AdminShell>
    </div>
  );
}

async function AgendaTab({ shop, date, barber }: { shop: PublicShop; date?: string; barber?: string }) {
  const today = todayIn(shop.timezone);
  const day = date && isDate(date) ? date : today;
  const barbers = await listAgendaBarbers(shop.id);
  const barberId = barbers.some((b) => b.id === barber) ? barber! : "";
  const items = await listAgenda(shop, day, barberId || undefined);

  return (
    <AgendaSection slug={shop.slug} date={day} today={today} barberId={barberId} barbers={barbers} items={items} />
  );
}

async function BarbersTab({ slug, shopId }: { slug: string; shopId: string }) {
  const [barbers, services] = await Promise.all([listBarbersWithServices(shopId), listServices(shopId)]);
  return <BarbersSection slug={slug} barbers={barbers} services={services} />;
}
