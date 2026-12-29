"use client";

import dynamic from "next/dynamic";
import { useState, useTransition } from "react";
import type { LoyaltyCustomer, LoyaltyMovement } from "@/lib/loyalty/admin";
import { inputClass, primaryButton, secondaryButton } from "../../_components/ui";
import {
  addLoyaltyStamp,
  findLoyaltyCustomerByQr,
  getLoyaltyMovements,
  redeemLoyaltyReward,
  searchLoyaltyCustomers,
  type LoyaltyResult,
} from "../actions";
import { cardClass } from "./fields";

// La librería de la cámara se descarga solo cuando se abre el escáner.
const QrScanner = dynamic(() => import("./QrScanner"), {
  ssr: false,
  loading: () => <div className="aspect-square w-full animate-pulse rounded-2xl bg-ink-3" />,
});

type Props = { slug: string; goal: number; reward: string; timezone: string };

type Notice = { kind: "error" | "success"; text: string } | null;

/** Mostrador de fidelidad: encontrar al cliente (QR o búsqueda) y sumar sello / canjear. */
export function LoyaltyDesk({ slug, goal, reward, timezone }: Props) {
  const [scanning, setScanning] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<LoyaltyCustomer[] | null>(null);
  const [customer, setCustomer] = useState<LoyaltyCustomer | null>(null);
  const [movements, setMovements] = useState<LoyaltyMovement[] | null>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const [pending, startTransition] = useTransition();
  const [, startMovementsTransition] = useTransition();

  function run<T>(request: () => Promise<LoyaltyResult<T>>, onOk: (value: T) => void) {
    setNotice(null);
    startTransition(async () => {
      const result = await request();
      if (result.ok) onOk(result.value);
      else setNotice({ kind: "error", text: result.error });
    });
  }

  /** Solo lectura y aparte: no bloquea los botones de sello/canje. */
  function loadMovements(customerId: string) {
    startMovementsTransition(async () => {
      const result = await getLoyaltyMovements(slug, customerId);
      setMovements(result.ok ? result.value : []);
    });
  }

  function select(found: LoyaltyCustomer) {
    setCustomer(found);
    setResults(null);
    setMovements(null);
    loadMovements(found.id);
  }

  function onScan(token: string) {
    setScanning(false);
    setCustomer(null);
    run(() => findLoyaltyCustomerByQr(slug, token), select);
  }

  function onSearch(e: React.FormEvent) {
    e.preventDefault();
    setCustomer(null);
    run(
      () => searchLoyaltyCustomers(slug, query),
      (list) => {
        if (list.length === 1) select(list[0]);
        else setResults(list);
      }
    );
  }

  function stamp(target: LoyaltyCustomer) {
    run(
      () => addLoyaltyStamp(slug, target.id),
      (stamps) => {
        setCustomer({ ...target, stamps_count: stamps });
        setNotice({ kind: "success", text: `+1 sello para ${target.name} (${stamps}/${goal}).` });
        loadMovements(target.id);
      }
    );
  }

  function redeem(target: LoyaltyCustomer) {
    if (!window.confirm(`¿Canjear "${reward}" para ${target.name}? Se descuentan ${goal} sellos.`)) return;
    run(
      () => redeemLoyaltyReward(slug, target.id),
      (stamps) => {
        setCustomer({ ...target, stamps_count: stamps });
        setNotice({
          kind: "success",
          text: `Premio canjeado. ${stamps > 0 ? `Le quedan ${stamps} sellos para la próxima.` : "Arranca de cero."}`,
        });
        loadMovements(target.id);
      }
    );
  }

  return (
    <section className="grid gap-5 md:grid-cols-2 md:items-start lg:gap-8">
      {/* Izquierda: encontrar al cliente */}
      <div className="space-y-4">
        <div className={`${cardClass} space-y-3 p-4 sm:p-5`}>
          <h2 className="text-sm font-semibold uppercase tracking-wider text-faint">Escanear tarjeta</h2>
          {scanning ? (
            <QrScanner onResult={onScan} onClose={() => setScanning(false)} />
          ) : (
            <button type="button" onClick={() => setScanning(true)} className={`${primaryButton} min-h-14 text-lg`}>
              📷 Escanear QR del cliente
            </button>
          )}
        </div>

        <form onSubmit={onSearch} className={`${cardClass} space-y-3 p-4 sm:p-5`}>
          <label className="block space-y-1.5">
            <span className="text-sm font-semibold uppercase tracking-wider text-faint">Buscar cliente</span>
            <span className="block text-sm text-muted">¿Sin cámara? Buscá por nombre o WhatsApp.</span>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ej: Juan o 1123456789"
              minLength={2}
              required
              className={inputClass}
            />
          </label>
          <button type="submit" disabled={pending} className={secondaryButton}>
            {pending && !customer ? "Buscando…" : "Buscar cliente"}
          </button>
        </form>

        {results && <SearchResults results={results} onSelect={select} />}
      </div>

      {/* Derecha: tarjeta del cliente y acciones */}
      <div className="space-y-4 md:sticky md:top-8">
        {notice && (
          <p
            role={notice.kind === "error" ? "alert" : "status"}
            className={`rounded-xl px-4 py-3 text-sm ${
              notice.kind === "error" ? "bg-red-500/10 text-red-300" : "bg-emerald-500/10 text-emerald-300"
            }`}
          >
            {notice.text}
          </p>
        )}

        {customer ? (
          <>
            <CustomerCard
              customer={customer}
              goal={goal}
              reward={reward}
              pending={pending}
              onStamp={() => stamp(customer)}
              onRedeem={() => redeem(customer)}
            />
            <Movements movements={movements} timezone={timezone} />
          </>
        ) : (
          <div className={`${cardClass} border-dashed px-6 py-12 text-center`}>
            <p className="font-display text-xl text-ivory">Ningún cliente seleccionado</p>
            <p className="mt-1 text-sm text-muted">Escaneá su QR o buscalo para sumar un sello o canjear el premio.</p>
          </div>
        )}
      </div>
    </section>
  );
}

function SearchResults({ results, onSelect }: { results: LoyaltyCustomer[]; onSelect: (c: LoyaltyCustomer) => void }) {
  if (results.length === 0) return <p className="text-center text-sm text-muted">No encontramos clientes.</p>;
  return (
    <ul className={`${cardClass} divide-y divide-line overflow-hidden`}>
      {results.map((c) => (
        <li key={c.id}>
          <button
            type="button"
            onClick={() => onSelect(c)}
            className="flex min-h-14 w-full items-center justify-between gap-3 px-4 py-2 text-left transition hover:bg-ink-3"
          >
            <span className="min-w-0">
              <span className="block truncate font-medium text-ivory">{c.name}</span>
              <span className="block text-sm text-muted">+{c.whatsapp}</span>
            </span>
            <span className="shrink-0 text-sm text-bronze-soft">{c.stamps_count} sellos</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

type CardProps = {
  customer: LoyaltyCustomer;
  goal: number;
  reward: string;
  pending: boolean;
  onStamp: () => void;
  onRedeem: () => void;
};

function CustomerCard({ customer, goal, reward, pending, onStamp, onRedeem }: CardProps) {
  const canRedeem = customer.stamps_count >= goal;
  const filled = Math.min(customer.stamps_count, goal);
  const extra = customer.stamps_count - goal;

  return (
    <article className="rounded-2xl border border-bronze/30 bg-gradient-to-br from-ink-2 via-ink-2 to-bronze-deep/25 p-5 shadow-2xl shadow-black/40">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate font-display text-2xl text-ivory">{customer.name}</h3>
          <a href={`https://wa.me/${customer.whatsapp}`} target="_blank" rel="noopener noreferrer" className="text-sm text-muted underline-offset-2 hover:underline">
            +{customer.whatsapp}
          </a>
        </div>
        <p className="shrink-0 text-3xl font-semibold tabular-nums text-bronze-soft">
          {customer.stamps_count}
          <span className="text-lg text-faint">/{goal}</span>
        </p>
      </div>

      <div className="mt-4 flex flex-wrap gap-2" role="img" aria-label={`${filled} de ${goal} sellos`}>
        {Array.from({ length: goal }, (_, i) => (
          <span
            key={i}
            className={`flex size-9 items-center justify-center rounded-full border-2 text-sm font-semibold ${
              i < filled ? "border-bronze bg-bronze text-ink" : "border-dashed border-line text-faint"
            }`}
          >
            {i < filled ? "✂" : i + 1}
          </span>
        ))}
      </div>

      <p className="mt-4 text-sm text-ivory/80">
        {canRedeem ? (
          <span className="font-medium text-bronze-soft">
            🎁 Tiene su premio: {reward}
            {extra > 0 && ` (y ${extra} ${extra === 1 ? "sello extra" : "sellos extra"} que le quedan después del canje)`}
          </span>
        ) : (
          <>
            Le {goal - filled === 1 ? "falta 1 visita" : `faltan ${goal - filled} visitas`} para:{" "}
            <strong className="text-ivory">{reward}</strong>
          </>
        )}
      </p>

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <button type="button" onClick={onStamp} disabled={pending} className={`${primaryButton} min-h-14 text-lg`}>
          {pending ? "Guardando…" : "+1 Sello"}
        </button>
        <button
          type="button"
          onClick={onRedeem}
          disabled={pending || !canRedeem}
          className="inline-flex min-h-14 w-full items-center justify-center rounded-xl bg-emerald-500/15 px-5 text-lg font-semibold text-emerald-300 ring-1 ring-emerald-400/30 transition hover:bg-emerald-500/25 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
        >
          🎁 Canjear premio
        </button>
      </div>
    </article>
  );
}

function movementDateFormat(timeZone: string) {
  return new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone });
}

function Movements({ movements, timezone }: { movements: LoyaltyMovement[] | null; timezone: string }) {
  const format = movementDateFormat(timezone);
  return (
    <div className={`${cardClass} p-4 sm:p-5`}>
      <h3 className="text-sm font-semibold uppercase tracking-wider text-faint">Últimos movimientos</h3>
      {movements === null ? (
        <p className="mt-3 text-sm text-muted">Cargando…</p>
      ) : movements.length === 0 ? (
        <p className="mt-3 text-sm text-muted">Todavía no tiene movimientos.</p>
      ) : (
        <ul className="mt-3 divide-y divide-line">
          {movements.map((m) => (
            <li key={m.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
              <span className="flex min-w-0 items-center gap-2">
                <span
                  className={`inline-flex shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${
                    m.action === "stamp" ? "bg-bronze/10 text-bronze-soft" : "bg-emerald-400/10 text-emerald-300"
                  }`}
                >
                  {m.action === "stamp" ? "+1 sello" : "Canje"}
                </span>
                {m.notes && <span className="truncate text-muted">{m.notes}</span>}
              </span>
              <time dateTime={m.created_at} className="shrink-0 tabular-nums text-faint">
                {format.format(new Date(m.created_at))}
              </time>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
