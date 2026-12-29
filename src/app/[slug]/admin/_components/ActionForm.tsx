"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import type { ActionState } from "../actions";

type Props = {
  action: (prev: ActionState, form: FormData) => Promise<ActionState>;
  children: React.ReactNode;
  className?: string;
};

/** Form ligado a una Server Action que muestra el error o mensaje devuelto. */
export function ActionForm({ action, children, className }: Props) {
  const [state, formAction] = useActionState(action, {});
  return (
    <form action={formAction} className={className}>
      {children}
      {state.error && <p className="text-sm text-red-400" role="alert">{state.error}</p>}
      {state.message && <p className="text-sm text-emerald-400">{state.message}</p>}
    </form>
  );
}

const VARIANTS = {
  primary: "bg-bronze text-ink hover:bg-bronze-soft",
  secondary: "border border-line bg-ink-3/60 text-ivory hover:border-bronze/40 hover:bg-ink-3",
  success: "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-400/30 hover:bg-emerald-500/25",
  danger: "bg-red-500/10 text-red-300 ring-1 ring-red-400/30 hover:bg-red-500/20",
} as const;

type SubmitProps = {
  children: React.ReactNode;
  variant?: keyof typeof VARIANTS;
  /** Si se pasa, pide confirmación antes de enviar. */
  confirm?: string;
  className?: string;
};

export function SubmitButton({ children, variant = "primary", confirm, className = "" }: SubmitProps) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      onClick={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
      className={`inline-flex min-h-11 items-center justify-center rounded-xl px-4 font-semibold transition active:scale-[0.98] disabled:opacity-50 ${VARIANTS[variant]} ${className}`}
    >
      {pending ? "Guardando…" : children}
    </button>
  );
}
