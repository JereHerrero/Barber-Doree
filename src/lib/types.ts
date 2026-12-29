// Tipos que reflejan las tablas de supabase/schema.sql.
// Fechas (timestamptz) llegan como string ISO desde Supabase.

export type WeekDay = "sun" | "mon" | "tue" | "wed" | "thu" | "fri" | "sat";

/** Horario de un día, en hora local del local: "HH:MM". */
export type DaySchedule = { start: string; end: string };

/** Día ausente o null = el barbero no trabaja ese día. */
export type WorkDays = Partial<Record<WeekDay, DaySchedule | null>>;

export type AppointmentStatus = "confirmed" | "completed" | "cancelled";
export type LoyaltyAction = "stamp" | "redeem";

export type Shop = {
  id: string;
  slug: string;
  name: string;
  address: string | null;
  phone: string | null;
  timezone: string;
  pin_hash: string;
  loyalty_goal_visits: number;
  loyalty_reward_text: string;
  /** Texto de referencia para mostrar, ej: "Lunes a sábado, 09:30 a 20:30". No afecta la disponibilidad. */
  opening_hours: string | null;
  /** Horas mínimas de aviso para cancelar. */
  cancellation_notice_hours: number | null;
  created_at: string;
};

/** Lo que se puede mandar al navegador: nunca el pin_hash. */
export type PublicShop = Omit<Shop, "pin_hash">;

export type Barber = {
  id: string;
  shop_id: string;
  name: string;
  photo_url: string | null;
  is_active: boolean;
  work_days: WorkDays;
  created_at: string;
};

export type Service = {
  id: string;
  shop_id: string;
  name: string;
  price: number;
  duration_minutes: number;
  is_active: boolean;
  created_at: string;
};

export type BarberService = {
  shop_id: string;
  barber_id: string;
  service_id: string;
};

export type Customer = {
  id: string;
  shop_id: string;
  name: string;
  whatsapp: string;
  qr_token: string;
  stamps_count: number;
  created_at: string;
};

export type Appointment = {
  id: string;
  shop_id: string;
  barber_id: string;
  service_id: string;
  customer_id: string;
  start_time: string;
  end_time: string;
  status: AppointmentStatus;
  created_at: string;
};

export type LoyaltyLog = {
  id: string;
  shop_id: string;
  customer_id: string;
  action: LoyaltyAction;
  notes: string | null;
  created_at: string;
};
