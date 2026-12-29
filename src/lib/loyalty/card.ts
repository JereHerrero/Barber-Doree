import type { Customer, PublicShop } from "@/lib/types";

/** Lo que el navegador necesita para mostrar la tarjeta de fidelidad. */
export type LoyaltyCard = {
  customerName: string;
  stamps: number;
  goal: number;
  reward: string;
  qrToken: string;
};

export function toLoyaltyCard(customer: Customer, shop: PublicShop): LoyaltyCard {
  return {
    customerName: customer.name,
    stamps: customer.stamps_count,
    goal: shop.loyalty_goal_visits,
    reward: shop.loyalty_reward_text,
    qrToken: customer.qr_token,
  };
}
