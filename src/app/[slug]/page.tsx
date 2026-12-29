import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Inter, Playfair_Display } from "next/font/google";
import { getShopBySlug } from "@/lib/shops/queries";
import { BOOKING_DAYS_AHEAD, getBookingCatalog, type BookingBarber } from "@/lib/booking/queries";
import { summarizeWorkDays } from "@/lib/booking/schedule";
import { nextDays } from "@/lib/booking/time";
import { listGallery } from "@/lib/photos/storage";
import { normalizeWhatsapp } from "@/lib/booking/whatsapp";
import type { PublicShop } from "@/lib/types";
import { BarberAvatar } from "./_components/BarberAvatar";
import { Gallery } from "./_components/Gallery";
import { BookingFlow } from "./_components/BookingFlow";
import { CardLookup } from "./_components/CardLookup";
import { shopPath } from "@/lib/shops/home";
import { eyebrowClass } from "./_components/ui";

const body = Inter({ subsets: ["latin"], variable: "--font-body", display: "swap" });
const heading = Playfair_Display({ subsets: ["latin"], variable: "--font-heading", display: "swap" });

const BOOKING_SECTION_ID = "reservar";
const GALLERY_SECTION_ID = "trabajos";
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

  const [{ services, barbers }, photos] = await Promise.all([getBookingCatalog(shop.id), listGallery(shop.id)]);
  const shopContact = { name: shop.name, address: shop.address, whatsapp: shop.phone ? normalizeWhatsapp(shop.phone) : null, cancellationHours: shop.cancellation_notice_hours };

  return (
    <div className={`${body.variable} ${heading.variable} min-h-dvh bg-ink font-sans text-ivory [color-scheme:dark]`}>
      <SiteHeader shopName={shop.name} hasTeam={barbers.length > 0} />

      <main>
        <Hero shop={shop} />

        {photos.length > 0 && (
          <Section id={GALLERY_SECTION_ID} eyebrow="Trabajos" title="Hechos en el local">
            <Gallery photos={photos} />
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

        {barbers.length > 0 && (
          <Section id={TEAM_SECTION_ID} eyebrow="Nuestro equipo" title="Manos que saben" tone="alt">
            <TeamGrid barbers={barbers} />
          </Section>
        )}

        <Section id={LOYALTY_SECTION_ID} eyebrow="Fidelidad" title="Mi tarjeta de fidelidad">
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
              className={`${linkClass} ${l.label === "Mi tarjeta" ? "" : "max-md:hidden"}`}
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

function Hero({ shop }: { shop: PublicShop }) {
  return (
    <section id="top" className="relative isolate scroll-mt-16 overflow-hidden bg-ink">
      <HeroBackdrop />
      <div className={`${containerClass} flex min-h-[calc(100svh-4rem)] flex-col justify-end pb-8 pt-64 md:min-h-[80svh] md:justify-center md:py-16`}>
        <p className={eyebrowClass}>Barbería</p>
        <h1 className="mt-3 max-w-xl font-display text-[3.25rem] leading-none text-ivory sm:text-7xl lg:text-8xl">{shop.name}</h1>
        <p className="mt-4 max-w-md leading-relaxed text-ivory/85 sm:text-lg">
          Cortes clásicos y modernos, con el tiempo que tu estilo merece. Reservá en un minuto.
        </p>

        <ContactLines shop={shop} className="mt-3 md:mt-5" emphasis />

        <div className="mt-5 flex flex-col gap-3 sm:flex-row md:mt-8">
          <a
            href={`#${BOOKING_SECTION_ID}`}
            className="inline-flex min-h-12 items-center justify-center rounded-xl bg-bronze px-7 font-semibold text-ink transition hover:bg-bronze-soft active:scale-[0.98]"
          >
            Reservar turno
          </a>
          <a
            href={`#${LOYALTY_SECTION_ID}`}
            className="inline-flex min-h-12 items-center justify-center rounded-xl border border-ivory/25 bg-ink/60 px-7 font-semibold text-ivory transition hover:border-bronze/50 active:scale-[0.98]"
          >
            Mi tarjeta de fidelidad
          </a>
        </div>
      </div>
    </section>
  );
}

/**
 * Foto real del local, a la vista: arriba en celular y a la derecha en escritorio.
 * Solo se funde con el carbón en el borde donde empieza el texto.
 */
function HeroBackdrop() {
  return (
    <div
      aria-hidden
      className="absolute inset-x-0 -top-20 -z-10 aspect-[4/5] md:inset-y-0 md:left-auto md:right-0 md:aspect-auto md:w-3/5"
    >
      <Image src="/images/hero-barber.jpg" alt="" fill priority sizes="(min-width: 768px) 60vw, 100vw" className="object-cover object-[50%_65%]" />
      <div className="absolute inset-0 bg-ink/15" />
      <div className="absolute inset-x-0 bottom-0 h-3/5 bg-linear-to-t from-ink via-ink/75 via-45% to-transparent md:h-1/3 md:via-ink/40" />
      <div className="absolute inset-y-0 left-0 hidden w-3/5 bg-linear-to-r from-ink via-ink/60 to-transparent md:block" />
    </div>
  );
}

const iconProps = { width: 18, height: 18, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true, className: "shrink-0 text-bronze-soft" } as const;

function PinIcon() {
  return (
    <svg {...iconProps}>
      <path d="M12 21s7-6.2 7-11.5a7 7 0 1 0-14 0C5 14.8 12 21 12 21z" />
      <circle cx="12" cy="9.5" r="2.5" />
    </svg>
  );
}

function PhoneIcon() {
  return (
    <svg {...iconProps}>
      <path d="M5 4h4l2 5-2.5 1.500a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z" />
    </svg>
  );
}

function ClockIcon() {
  return (
    <svg {...iconProps}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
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
            <PinIcon /> {shop.address}
          </a>
        </li>
      )}
      {shop.phone && (
        <li>
          <a href={`tel:${shop.phone.replace(/[^\d+]/g, "")}`} className={linkClass}>
            <PhoneIcon /> {shop.phone}
          </a>
        </li>
      )}
      {shop.opening_hours && (
        <li className="inline-flex min-h-11 items-center gap-2">
          <ClockIcon /> {shop.opening_hours}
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
        return (
          <li
            key={b.id}
            className="flex gap-4 rounded-2xl border border-line bg-ink-2 p-5"
          >
            <BarberAvatar name={b.name} photoUrl={b.photo_url} size="lg" />
            <div className="min-w-0 flex-1">
              <p className="text-lg font-medium text-ivory">{b.name}</p>
              {schedule.length > 0 ? (
                <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-0.5 text-sm text-muted">
                  {schedule.map((line) => (
                    <div key={line.days} className="contents">
                      <dt>{line.days}</dt>
                      <dd className="tabular-nums">{line.hours}</dd>
                    </div>
                  ))}
                </dl>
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
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,28rem)] lg:gap-12">
      <ul className="max-w-md space-y-3 text-lg leading-relaxed text-muted">
        <li>Mostrá tu QR en el local y sumá un sello en cada visita.</li>
        <li>No hay que bajar una app ni crear cuenta: tu tarjeta va con tu WhatsApp.</li>
      </ul>
      <CardLookup slug={slug} shopName={shop.name} goal={shop.loyalty_goal_visits} reward={shop.loyalty_reward_text} />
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
