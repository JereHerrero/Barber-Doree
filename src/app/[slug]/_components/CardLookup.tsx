"use client";

import { useEffect, useState, useTransition } from "react";
import { fetchLoyaltyCard } from "../actions";
import type { LoyaltyCard } from "@/lib/loyalty/card";
import { LoyaltyCardView } from "./LoyaltyCardView";
import { whatsappStorageKey } from "./format";
import { inputClass, panelClass, primaryButton } from "./ui";

/** "Mi tarjeta": el cliente ingresa su WhatsApp y ve sus sellos y su QR. */
export function CardLookup({ slug }: { slug: string }) {
  const [whatsapp, setWhatsapp] = useState("");
  const [card, setCard] = useState<LoyaltyCard | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function search(value: string) {
    setError(null);
    startTransition(async () => {
      const result = await fetchLoyaltyCard(slug, value);
      if (result.ok) {
        setCard(result.value);
        localStorage.setItem(whatsappStorageKey(slug), value);
      } else {
        setCard(null);
        setError(result.error);
      }
    });
  }

  // Si ya reservó desde este celular, mostramos su tarjeta directo.
  useEffect(() => {
    const saved = localStorage.getItem(whatsappStorageKey(slug));
    if (saved) {
      setWhatsapp(saved);
      search(saved);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  return (
    <div className="space-y-4">
      <form
        className={`${panelClass} space-y-3`}
        onSubmit={(e) => {
          e.preventDefault();
          search(whatsapp);
        }}
      >
        <label className="block space-y-1.5">
          <span className="text-sm font-medium text-muted">Tu número de WhatsApp</span>
          <input
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="Ej: 11 2345 6789"
            value={whatsapp}
            onChange={(e) => setWhatsapp(e.target.value)}
            className={inputClass}
            required
          />
        </label>
        <button type="submit" disabled={pending} className={primaryButton}>
          {pending ? "Buscando…" : "Ver mi tarjeta"}
        </button>
        {error && (
          <p className="text-sm text-red-300" role="alert">
            {error}
          </p>
        )}
      </form>

      {card && <LoyaltyCardView card={card} />}
    </div>
  );
}
