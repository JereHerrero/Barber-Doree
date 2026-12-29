import type { PublicShop } from "@/lib/types";
import { saveLoyalty } from "../actions";
import { ActionForm, SubmitButton } from "./ActionForm";
import { Field, ItemCard, inputClass } from "./fields";

/** Configuración del programa: cada X visitas → premio. */
export function LoyaltySection({ shop }: { shop: PublicShop }) {
  return (
    <ItemCard
      summary={
        <div className="min-w-0 flex-1">
          <p className="font-medium">⚙️ Configurar premio</p>
          <p className="truncate text-sm text-muted">
            Cada {shop.loyalty_goal_visits} visitas: {shop.loyalty_reward_text}
          </p>
        </div>
      }
    >
      <ActionForm action={saveLoyalty.bind(null, shop.slug)} className="space-y-4">
        <Field label="Cada cuántas visitas">
          <input
            name="loyalty_goal_visits"
            type="number"
            inputMode="numeric"
            min={1}
            max={100}
            required
            defaultValue={shop.loyalty_goal_visits}
            className={inputClass}
          />
        </Field>
        <Field label="Premio">
          <input
            name="loyalty_reward_text"
            required
            maxLength={120}
            defaultValue={shop.loyalty_reward_text}
            placeholder="Corte gratis"
            className={inputClass}
          />
        </Field>
        <SubmitButton>Guardar</SubmitButton>
      </ActionForm>
    </ItemCard>
  );
}
