import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Inter, Playfair_Display } from "next/font/google";
import { getShopBySlug } from "@/lib/shops/queries";
import { BOOKING_DAYS_AHEAD, getBookingCatalog, type BookingBarber, type BookingService } from "@/lib/booking/queries";
import { summarizeWorkDays } from "@/lib/booking/schedule";
import { nextDays } from "@/lib/booking/time";
import { normalizeWhatsapp } from "@/lib/booking/whatsapp";
import type { PublicShop } from "@/lib/types";
import { BarberAvatar } from "./_components/BarberAvatar";
import { BookingFlow } from "./_components/BookingFlow";
import { CardLookup } from "./_components/CardLookup";
import { formatPrice } from "./_components/format";
import { ServiceList } from "./_components/ServiceList";
import { shopPath } from "@/lib/shops/home";
import { BOOKING_SECTION_ID } from "./_components/serviceSelection";
import { badgeClass, eyebrowClass } from "./_components/ui";

const body = Inter({ subsets: ["latin"], variable: "--font-body", display: "swap" });
const heading = Playfair_Display({ subsets: ["latin"], variable: "--font-heading", display: "swap" });

const SERVICES_SECTION_ID = "servicios";
const TEAM_SECTION_ID = "equipo";
const LOYALTY_SECTION_ID = "fidelidad";

/** Eje horizontal compartido por header y hero: mismo ancho y mismo margen izquierdo. */
const containerClass = "mx-auto w-full max-w-6xl px-4 sm:px-6";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const shop = await getShopBySlug((await params).slug);
  return shop ? { title: `${shop.name} · Reservá tu turno`, description: `Reservá tu turno online en ${shop.name}.` } : {};
}

export default async function ShopPage({ params }: Props) {
  const { slug } = await params;
  const shop = await getShopBySlug(slug);
  if (!shop) notFound();

  const { services, barbers } = await getBookingCatalog(shop.id);
  const shopContact = { name: shop.name, address: shop.address, whatsapp: shop.phone ? normalizeWhatsapp(shop.phone) : null };

  return (
    <div className={`${body.variable} ${heading.variable} min-h-dvh bg-ink font-sans text-ivory [color-scheme:dark]`}>
      <SiteHeader shopName={shop.name} hasTeam={barbers.length > 0} />

      <main>
        <Hero shop={shop} services={services} barbers={barbers} />

        <Section id={SERVICES_SECTION_ID} eyebrow="Servicios" title="Precios claros, sin sorpresas" intro="Tocá un servicio para reservarlo.">
          <ServiceList services={services} />
        </Section>

        {barbers.length > 0 && (
          <Section id={TEAM_SECTION_ID} eyebrow="Nuestro equipo" title="Manos que saben" tone="alt">
            <TeamGrid barbers={barbers} />
          </Section>
        )}

        <Section id={BOOKING_SECTION_ID} eyebrow="Reservas" title="Reservá tu turno" intro="En cuatro pasos y sin crear cuenta.">
          <BookingFlow
            slug={slug}
            shop={shopContact}
            services={services}
            barbers={barbers}
            dates={nextDays(shop.timezone, BOOKING_DAYS_AHEAD)}
          />
        </Section>

        <Section id={LOYALTY_SECTION_ID} eyebrow="Fidelidad" title="Mi tarjeta de fidelidad" tone="alt">
          <LoyaltyBlock shop={shop} slug={slug} />
        </Section>
      </main>

      <Footer shop={shop} slug={slug} />
    </div>
  );
}

/* ---------- Header ---------- */

function SiteHeader({ shopName, hasTeam }: { shopName: string; hasTeam: boolean }) {
  const links = [
    { href: `#${SERVICES_SECTION_ID}`, label: "Servicios" },
    ...(hasTeam ? [{ href: `#${TEAM_SECTION_ID}`, label: "Equipo" }] : []),
    { href: `#${LOYALTY_SECTION_ID}`, label: "Mi tarjeta" },
  ];
  const linkClass = "inline-flex min-h-11 items-center px-3 text-sm text-muted transition hover:text-ivory";

  return (
    <header className="sticky top-0 z-30 border-b border-line/70 bg-ink/85 backdrop-blur-md">
      <div className={`${containerClass} flex h-16 items-center justify-between gap-3`}>
        <a href="#top" className="min-w-0 truncate font-display text-lg text-ivory sm:text-xl">
          {shopName}
        </a>
        <nav aria-label="Secciones" className="flex shrink-0 items-center">
          {links.map((l) => (
            <a
              key={l.href}
              href={l.href}
              // En celular solo queda "Mi tarjeta" + Reservar, para no saturar.
              className={`${linkClass} ${l.label === "Mi tarjeta" ? "" : "hidden md:inline-flex"}`}
            >
              {l.label}
            </a>
          ))}
          <a
            href={`#${BOOKING_SECTION_ID}`}
            className="ml-1 inline-flex min-h-11 items-center rounded-full bg-bronze px-4 text-sm font-semibold text-ink transition hover:bg-bronze-soft active:scale-[0.98] sm:px-5"
          >
            Reservar
          </a>
        </nav>
      </div>
    </header>
  );
}

/* ---------- Hero ---------- */

type HeroProps = { shop: PublicShop; services: BookingService[]; barbers: BookingBarber[] };

function Hero({ shop, services, barbers }: HeroProps) {
  const fromPrice = services.length > 0 ? Math.min(...services.map((s) => s.price)) : null;

  return (
    <section id="top" className="relative isolate scroll-mt-16 overflow-hidden bg-ink">
      <HeroBackdrop />
      <div
        className={`${containerClass} flex min-h-[calc(100dvh-4rem)] flex-col justify-end pb-8 pt-20 md:min-h-[66dvh] md:justify-center md:pb-20 md:pt-14 lg:pb-24`}
      >
        <div>
          <p className={eyebrowClass}>Barbería</p>
          <h1 className="mt-3 max-w-3xl font-display text-[2.75rem] leading-[1.02] text-ivory sm:text-6xl lg:text-7xl">{shop.name}</h1>
          <p className="mt-4 max-w-md text-base leading-relaxed text-ivory/80 sm:text-lg">
            Cortes clásicos y modernos, con el tiempo que tu estilo merece. Reservá en un minuto.
          </p>
        </div>

        <ul className="mt-6 flex flex-wrap gap-2 md:mt-8">
          {fromPrice !== null && <li className={heroChip}>Desde {formatPrice(fromPrice)}</li>}
          {services.length > 0 && <li className={heroChip}>{services.length} servicios</li>}
          {barbers.length > 0 && <li className={heroChip}>{barbers.length === 1 ? "1 barbero" : `${barbers.length} barberos`}</li>}
        </ul>

        <ContactLines shop={shop} className="mt-4 md:mt-5" emphasis />

        <div className="mt-7 flex flex-col gap-3 sm:flex-row md:mt-8">
          <a
            href={`#${BOOKING_SECTION_ID}`}
            className="inline-flex min-h-12 items-center justify-center rounded-xl bg-bronze px-7 font-semibold text-ink transition hover:bg-bronze-soft active:scale-[0.98]"
          >
            Reservar turno
          </a>
          <a
            href={`#${LOYALTY_SECTION_ID}`}
            className="inline-flex min-h-12 items-center justify-center rounded-xl border border-ivory/25 bg-ink/75 px-7 font-semibold text-ivory backdrop-blur-sm transition hover:border-bronze/50 active:scale-[0.98]"
          >
            Mi tarjeta de fidelidad
          </a>
        </div>

        <TrustBar cancellationHours={shop.cancellation_notice_hours} />
      </div>
    </section>
  );
}

/** Foto real del local + overlays: oscurece de izquierda a derecha y funde el piso claro en el carbón. */
function HeroBackdrop() {
  return (
    <div aria-hidden className="absolute inset-0 -z-10">
      <Image
        src="/images/hero-barber.jpg"
        alt=""
        fill
        priority
        sizes="100vw"
        className="object-cover object-[50%_55%]"
      />
      {/* Izquierda → derecha: más denso en celular, donde el texto ocupa todo el ancho.
          En desktop la columna de texto (~45%) queda casi sólida y la foto respira a la derecha. */}
      <div className="absolute inset-0 bg-gradient-to-r from-ink/95 via-ink/80 to-ink/55 md:from-ink md:from-10% md:via-ink/85 md:via-45% md:to-ink/15" />
      {/* Sombra detrás del bloque de texto (abajo a la izquierda): contacto, badges y botones sobre mostrador/piso claro. */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_90%_65%_at_15%_85%,rgb(17_18_20/0.75),transparent_75%)] md:bg-[radial-gradient(ellipse_60%_75%_at_10%_60%,rgb(17_18_20/0.7),transparent_75%)]" />
      {/* Fade inferior progresivo hacia #111214 (sin borde duro): el hero se funde con Servicios. */}
      <div className="absolute inset-x-0 bottom-0 h-4/5 bg-[linear-gradient(to_bottom,transparent,rgb(17_18_20/0.55)_45%,rgb(17_18_20/0.9)_80%,#111214)] md:h-3/5" />
      {/* Toque cálido muy leve, eco del panel dorado. */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_60%_50%_at_75%_45%,rgb(179_150_88/0.10),transparent_70%)]" />
    </div>
  );
}

const heroChip = "rounded-full border border-ivory/20 bg-ink/75 px-3 py-1 text-xs font-medium text-ivory/90 backdrop-blur-sm";

function TrustBar({ cancellationHours }: { cancellationHours: number | null }) {
  const items = [
    { icon: <CheckIcon />, label: "Confirmación inmediata" },
    { icon: <QrIcon />, label: "QR sin app" },
    {
      icon: <UndoIcon />,
      label: cancellationHours ? `Cancelá avisando ${cancellationHours} h antes` : "Cancelación simple",
    },
  ];
  return (
    <ul className="mt-8 grid grid-cols-1 gap-2 border-t border-ivory/15 pt-5 md:mt-10 md:pt-6text-sm text-ivory/85 min-[400px]:grid-cols-3 sm:flex sm:gap-8">
      {items.map((i) => (
        <li key={i.label} className="flex items-center gap-2">
          <span className="text-bronze-soft">{i.icon}</span>
          {i.label}
        </li>
      ))}
    </ul>
  );
}

const iconProps = { width: 16, height: 16, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;

function CheckIcon() {
  return (
    <svg {...iconProps}>
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

function QrIcon() {
  return (
    <svg {...iconProps}>
      <rect x="3" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" />
      <path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 20h4v-3" />
    </svg>
  );
}

function UndoIcon() {
  return (
    <svg {...iconProps}>
      <path d="M9 14 4 9l5-5" />
      <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
    </svg>
  );
}

type ContactLinesProps = {
  shop: PublicShop;
  className?: string;
  /** Sobre la foto del hero: texto más claro y con sombra para que no se pierda. */
  emphasis?: boolean;
};

function ContactLines({ shop, className = "", emphasis = false }: ContactLinesProps) {
  if (!shop.address && !shop.phone && !shop.opening_hours) return null;
  const linkClass = "inline-flex min-h-11 items-center gap-2 transition hover:text-ivory";
  const tone = emphasis ? "text-ivory/90 [text-shadow:0_1px_3px_rgb(0_0_0/0.7)]" : "text-muted";
  return (
    <ul className={`flex flex-col text-sm sm:flex-row sm:flex-wrap sm:gap-x-6 ${tone} ${className}`}>
      {shop.address && (
        <li>
          <a
            href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(shop.address)}`}
            target="_blank"
            rel="noopener noreferrer"
            className={linkClass}
          >
            <span aria-hidden>📍</span> {shop.address}
          </a>
        </li>
      )}
      {shop.phone && (
        <li>
          <a href={`tel:${shop.phone.replace(/[^\d+]/g, "")}`} className={linkClass}>
            <span aria-hidden>📞</span> {shop.phone}
          </a>
        </li>
      )}
      {shop.opening_hours && (
        <li className="inline-flex min-h-11 items-center gap-2">
          <span aria-hidden>🕒</span> {shop.opening_hours}
        </li>
      )}
    </ul>
  );
}

/* ---------- Secciones ---------- */

type SectionProps = {
  id: string;
  eyebrow: string;
  title: string;
  intro?: string;
  /** "alt" alterna un fondo apenas más claro para separar secciones. */
  tone?: "base" | "alt";
  children: React.ReactNode;
};

function Section({ id, eyebrow, title, intro, tone = "base", children }: SectionProps) {
  return (
    <section id={id} className={`scroll-mt-16 border-b border-line/60 py-12 sm:py-16 ${tone === "alt" ? "bg-ink-2/50" : ""}`}>
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <p className={eyebrowClass}>{eyebrow}</p>
        <h2 className="mt-2 font-display text-3xl text-ivory sm:text-4xl">{title}</h2>
        {intro && <p className="mt-2 text-muted">{intro}</p>}
        <div className="mt-7">{children}</div>
      </div>
    </section>
  );
}

function TeamGrid({ barbers }: { barbers: BookingBarber[] }) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {barbers.map((b) => {
        const schedule = summarizeWorkDays(b.work_days);
        const count = b.service_ids.length;
        return (
          <li
            key={b.id}
            className="flex gap-4 rounded-2xl border border-line bg-ink-2 p-5 transition duration-200 hover:-translate-y-0.5 hover:border-bronze/35"
          >
            <BarberAvatar name={b.name} photoUrl={b.photo_url} size="lg" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-lg font-medium text-ivory">{b.name}</p>
                {count > 0 && <span className={badgeClass}>{count === 1 ? "1 servicio" : `${count} servicios`}</span>}
              </div>
              {schedule.length > 0 ? (
                <ul className="mt-2 space-y-0.5 text-sm text-muted">
                  {schedule.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-sm text-faint">Horarios a confirmar</p>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function LoyaltyBlock({ shop, slug }: { shop: PublicShop; slug: string }) {
  const steps = [
    "Reservá tu turno con tu WhatsApp, sin crear cuenta.",
    "Mostrá tu QR en el local y sumá un sello por visita.",
    `Cada ${shop.loyalty_goal_visits} visitas te ganás: ${shop.loyalty_reward_text}.`,
  ];
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,28rem)] lg:gap-12">
      <ol className="space-y-4">
        {steps.map((text, i) => (
          <li key={text} className="flex gap-4">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full border border-bronze/40 font-display text-bronze-soft">
              {i + 1}
            </span>
            <p className="pt-1.5 text-muted">{text}</p>
          </li>
        ))}
      </ol>
      <CardLookup slug={slug} />
    </div>
  );
}

/* ---------- Footer ---------- */

function Footer({ shop, slug }: { shop: PublicShop; slug: string }) {
  return (
    <footer className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="sm:flex sm:items-center sm:gap-6">
          <p className="font-display text-lg text-ivory">{shop.name}</p>
          <ContactLines shop={shop} />
        </div>
        <div className="flex items-center justify-between gap-6 text-xs text-faint">
          <span>© {new Date().getFullYear()}</span>
          <Link href={shopPath(slug, "/admin")} className="inline-flex min-h-11 items-center transition hover:text-muted">
            Acceso dueño
          </Link>
        </div>
      </div>
    </footer>
  );
}
