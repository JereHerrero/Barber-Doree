"use client";

import { useActionState } from "react";
import type { ActionState } from "../actions";
import { primaryButton } from "../../_components/ui";

type Props = {
  shopName: string;
  action: (prev: ActionState, form: FormData) => Promise<ActionState>;
};

export function PinLogin({ shopName, action }: Props) {
  const [state, formAction, pending] = useActionState(action, {});

  return (
    <main className="flex min-h-dvh items-center justify-center bg-ink p-4 font-sans text-ivory [color-scheme:dark]">
      <form
        action={formAction}
        className="w-full max-w-sm space-y-5 rounded-2xl border border-line bg-ink-2 p-6 shadow-2xl shadow-black/40"
      >
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-bronze">Panel del dueño</p>
          <h1 className="mt-2 font-display text-3xl text-ivory">{shopName}</h1>
        </div>

        <label className="block space-y-1.5">
          <span className="text-sm font-medium text-muted">PIN</span>
          <input
            name="pin"
            type="password"
            inputMode="numeric"
            autoComplete="current-password"
            pattern="\d{4,8}"
            maxLength={8}
            required
            autoFocus
            className="min-h-14 w-full rounded-xl border border-line bg-ink px-3 text-center text-2xl tracking-[0.5em] text-ivory outline-none focus:border-bronze/70 focus:ring-2 focus:ring-bronze/20"
          />
        </label>

        {state.error && <p className="text-sm text-red-400" role="alert">{state.error}</p>}

        <button type="submit" disabled={pending} className={primaryButton}>
          {pending ? "Validando…" : "Entrar"}
        </button>
      </form>
    </main>
  );
}
