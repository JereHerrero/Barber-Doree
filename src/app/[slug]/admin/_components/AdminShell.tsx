import Link from "next/link";
import { shopPath } from "@/lib/shops/home";

export const ADMIN_TABS = [
  { key: "agenda", label: "Agenda", icon: "calendar" },
  { key: "fidelidad", label: "Fidelidad", icon: "qr" },
  { key: "servicios", label: "Servicios", icon: "scissors" },
  { key: "barberos", label: "Barberos", icon: "users" },
  { key: "galeria", label: "Galería", icon: "image" },
] as const;

/** "seguridad" no va en las tabs: se abre desde el pie del sidebar o el candado del header mobile. */
export type AdminTab = (typeof ADMIN_TABS)[number]["key"] | "seguridad";

export function isAdminTab(value: string | undefined): value is AdminTab {
  return value === "seguridad" || ADMIN_TABS.some((t) => t.key === value);
}

type Props = {
  slug: string;
  shopName: string;
  tab: AdminTab;
  logoutAction: () => Promise<void>;
  children: React.ReactNode;
};

/** Marco del panel: rail fijo a la izquierda en md+, header compacto con tabs en celular. */
export function AdminShell({ slug, shopName, tab, logoutAction, children }: Props) {
  return (
    <div className="min-h-dvh bg-ink font-sans text-ivory [color-scheme:dark]">
      <Sidebar slug={slug} shopName={shopName} tab={tab} logoutAction={logoutAction} />
      <MobileHeader slug={slug} shopName={shopName} tab={tab} logoutAction={logoutAction} />
      <main className="md:pl-64">
        <div className="mx-auto max-w-7xl px-4 py-5 sm:px-6 md:py-8 lg:px-10">{children}</div>
      </main>
    </div>
  );
}

type NavProps = Omit<Props, "children">;

function tabHref(slug: string, key: AdminTab) {
  return shopPath(slug, `/admin?tab=${key}`);
}

function Brand({ shopName }: { shopName: string }) {
  return (
    <div className="min-w-0">
      <p className="text-[10px] font-semibold uppercase tracking-[0.28em] text-bronze">Panel del dueño</p>
      <p className="truncate font-display text-xl text-ivory">{shopName}</p>
    </div>
  );
}

function LogoutButton({ action, className }: { action: () => Promise<void>; className: string }) {
  return (
    <form action={action}>
      <button type="submit" className={className}>
        <Icon name="logout" />
        Salir
      </button>
    </form>
  );
}

function Sidebar({ slug, shopName, tab, logoutAction }: NavProps) {
  const item = "flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition";
  return (
    <aside className="fixed inset-y-0 left-0 z-20 hidden w-64 flex-col border-r border-line bg-ink-2 md:flex">
      <div className="border-b border-line px-5 py-5">
        <Brand shopName={shopName} />
      </div>

      <nav aria-label="Secciones del panel" className="flex-1 space-y-1 p-3">
        {ADMIN_TABS.map((t) => {
          const active = t.key === tab;
          return (
            <Link
              key={t.key}
              href={tabHref(slug, t.key)}
              aria-current={active ? "page" : undefined}
              className={`${item} ${
                active ? "bg-bronze/10 text-bronze-soft ring-1 ring-bronze/30" : "text-muted hover:bg-ink-3 hover:text-ivory"
              }`}
            >
              <Icon name={t.icon} />
              {t.label}
            </Link>
          );
        })}
      </nav>

      <div className="space-y-1 border-t border-line p-3">
        <Link
          href={tabHref(slug, "seguridad")}
          aria-current={tab === "seguridad" ? "page" : undefined}
          className={`${item} ${
            tab === "seguridad" ? "bg-bronze/10 text-bronze-soft ring-1 ring-bronze/30" : "text-muted hover:bg-ink-3 hover:text-ivory"
          }`}
        >
          <Icon name="lock" />
          Cambiar PIN
        </Link>
        <a href={shopPath(slug)} target="_blank" rel="noopener noreferrer" className={`${item} text-muted hover:bg-ink-3 hover:text-ivory`}>
          <Icon name="external" />
          Ver web pública
        </a>
        <LogoutButton action={logoutAction} className={`${item} w-full text-muted hover:bg-red-500/10 hover:text-red-300`} />
      </div>
    </aside>
  );
}

function MobileHeader({ slug, shopName, tab, logoutAction }: NavProps) {
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-ink/90 backdrop-blur-md md:hidden">
      <div className="flex items-center justify-between gap-2 px-4 pt-2">
        <Brand shopName={shopName} />
        <div className="flex shrink-0 items-center">
          <Link
            href={tabHref(slug, "seguridad")}
            aria-label="Cambiar PIN"
            aria-current={tab === "seguridad" ? "page" : undefined}
            className={`inline-flex size-11 items-center justify-center rounded-xl transition ${
              tab === "seguridad" ? "text-bronze-soft" : "text-muted hover:text-ivory"
            }`}
          >
            <Icon name="lock" />
          </Link>
          <a
            href={shopPath(slug)}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Ver web pública"
            className="inline-flex size-11 items-center justify-center rounded-xl text-muted transition hover:text-ivory"
          >
            <Icon name="external" />
          </a>
          <LogoutButton
            action={logoutAction}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-2 text-sm text-muted transition hover:text-ivory"
          />
        </div>
      </div>
      <nav aria-label="Secciones del panel" className="flex">
        {ADMIN_TABS.map((t) => (
          <Link
            key={t.key}
            href={tabHref(slug, t.key)}
            aria-current={t.key === tab ? "page" : undefined}
            className={`flex min-h-12 flex-1 items-center justify-center border-b-2 text-sm font-medium transition ${
              t.key === tab ? "border-bronze text-ivory" : "border-transparent text-faint hover:text-muted"
            }`}
          >
            {t.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}

/* ---------- Íconos (trazo, heredan color) ---------- */

type IconName = (typeof ADMIN_TABS)[number]["icon"] | "external" | "logout" | "lock";

const ICON_PATHS: Record<IconName, React.ReactNode> = {
  calendar: (
    <>
      <rect x="3" y="4" width="18" height="17" rx="2" />
      <path d="M3 9h18M8 2v4M16 2v4" />
    </>
  ),
  qr: (
    <>
      <rect x="3" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" />
      <path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 20h4v-3" />
    </>
  ),
  scissors: (
    <>
      <circle cx="6" cy="6" r="3" />
      <circle cx="6" cy="18" r="3" />
      <path d="M20 4 8.1 15.9M14.5 14.5 20 20M8.1 8.1 12 12" />
    </>
  ),
  users: (
    <>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5a6.5 6.5 0 0 1 3.5 5.5" />
    </>
  ),
  image: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <circle cx="8.5" cy="9.5" r="1.5" />
      <path d="m4 18 5-5 3 3 4-4 4 4" />
    </>
  ),
  external: <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />,
  lock: (
    <>
      <rect x="4" y="10" width="16" height="11" rx="2" />
      <path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3" />
    </>
  ),
  logout: <path d="M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 16l-4-4 4-4M6 12h10" />,
};

export function Icon({ name }: { name: IconName }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="shrink-0">
      {ICON_PATHS[name]}
    </svg>
  );
}
