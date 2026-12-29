"use client";

import { useEffect, useState, useTransition } from "react";
import { fetchLoyaltyCard } from "../actions";
import type { LoyaltyCard } from "@/lib/loyalty/card";
import { LoyaltyCardView } from "./LoyaltyCardView";
import { whatsappStorageKey } from "./format";
import { Stamps } from "./Stamps";
import { inputClass, loyaltyCardClass, primaryButton } from "./ui";

type Props = { slug: string; shopName: string; goal: number; reward: string };

/** "Mi tarjeta": una tarjeta vacía que, con el WhatsApp del cliente, pasa a ser la suya (sellos y QR). */
export function CardLookup({ slug, shopName, goal, reward }: Props) {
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

  if (card) {
    return (
      <div className="space-y-2">
        <LoyaltyCardView card={card} />
        <button
          type="button"
          onClick={() => setCard(null)}
          className="min-h-11 w-full text-sm font-medium text-muted underline-offset-4 hover:text-ivory hover:underline"
        >
          Buscar con otro número
        </button>
      </div>
    );
  }

  return (
    <div className={loyaltyCardClass}>
      <p className="font-display text-2xl text-ivory">{shopName}</p>
      <p className="mb-5 mt-1 text-sm text-muted">
        {goal} visitas y te ganás: <strong className="font-medium text-bronze-soft">{reward}</strong>
      </p>
      <Stamps goal={goal} filled={0} />

      <form
        className="mt-6 space-y-3 border-t border-line pt-5"
        onSubmit={(e) => {
          e.preventDefault();
          search(whatsapp);
        }}
      >
        <label className="block space-y-1.5">
          <span className="block text-sm font-medium text-muted">Tu número de WhatsApp</span>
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
    </div>
  );
}
