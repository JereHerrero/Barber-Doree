"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import type { LoyaltyCard } from "@/lib/loyalty/card";
import { eyebrowClass } from "./ui";

// Colores del QR: casi negro sobre marfil claro, contraste alto para cualquier escáner.
const QR_DARK = "#111214";
const QR_LIGHT = "#f6f2ea";

/** Tarjeta de sellos + QR dibujado en el navegador a partir del qr_token. */
export function LoyaltyCardView({ card }: { card: LoyaltyCard }) {
  const [qrSrc, setQrSrc] = useState<string | null>(null);

  useEffect(() => {
    QRCode.toDataURL(card.qrToken, { width: 512, margin: 2, color: { dark: QR_DARK, light: QR_LIGHT } }).then(setQrSrc, () =>
      setQrSrc(null)
    );
  }, [card.qrToken]);

  const filled = Math.min(card.stamps, card.goal);
  const rewardReady = card.stamps >= card.goal;

  return (
    <section className="relative overflow-hidden rounded-2xl border border-bronze/25 bg-ink-2 p-5 text-ivory sm:p-6">
      <div aria-hidden className="pointer-events-none absolute -right-16 -top-16 size-48 rounded-full bg-bronze/10 blur-3xl" />

      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className={eyebrowClass}>Tarjeta de fidelidad</p>
          <h3 className="mt-1 truncate font-display text-2xl">{card.customerName}</h3>
        </div>
        <span className="font-display text-3xl tabular-nums text-bronze-soft">
          {filled}
          <span className="text-lg text-faint">/{card.goal}</span>
        </span>
      </div>

      <div className="relative mt-5 flex flex-wrap gap-2" role="img" aria-label={`${filled} de ${card.goal} sellos`}>
        {Array.from({ length: card.goal }, (_, i) => (
          <span
            key={i}
            className={`flex size-10 items-center justify-center rounded-full border text-sm font-semibold transition ${
              i < filled ? "border-bronze bg-bronze text-ink" : "border-dashed border-line text-faint"
            }`}
          >
            {i < filled ? "✂" : i + 1}
          </span>
        ))}
      </div>

      <p className="relative mt-4 text-sm">
        {rewardReady ? (
          <span className="font-medium text-bronze-soft">¡Tenés tu premio: {card.reward}! Pedilo en tu próxima visita.</span>
        ) : (
          <span className="text-muted">
            Te {card.goal - filled === 1 ? "falta 1 visita" : `faltan ${card.goal - filled} visitas`} para:{" "}
            <strong className="font-medium text-ivory">{card.reward}</strong>
          </span>
        )}
      </p>

      <div className="relative mt-5 rounded-xl border border-line bg-ink p-3">
        <div className="mx-auto w-full max-w-60 rounded-lg p-2" style={{ backgroundColor: QR_LIGHT }}>
          {qrSrc ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={qrSrc} alt="Tu código QR de fidelidad" className="aspect-square w-full" />
          ) : (
            <div className="aspect-square w-full animate-pulse rounded bg-neutral-300" />
          )}
        </div>
        <p className="mt-3 text-center text-sm text-muted">Mostrá este QR en el local para sumar tu sello.</p>
      </div>

      <CopyCardLink />
    </section>
  );
}

/** Copia el enlace directo a la sección "Mi tarjeta" del local. */
function CopyCardLink() {
  const [copied, setCopied] = useState(false);

  async function copy() {
    const url = `${window.location.origin}${window.location.pathname}#fidelidad`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Copiá este enlace:", url);
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      className="relative mt-3 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-line text-sm font-medium text-muted transition hover:border-bronze/40 hover:text-ivory"
    >
      <span aria-hidden>{copied ? "✓" : "🔗"}</span>
      <span aria-live="polite">{copied ? "¡Enlace copiado!" : "Copiar enlace de mi tarjeta"}</span>
    </button>
  );
}
