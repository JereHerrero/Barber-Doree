import { changePin } from "../actions";
import { ActionForm, SubmitButton } from "./ActionForm";
import { cardClass, Field, inputClass } from "./fields";

const PIN_FIELDS = [
  { name: "current_pin", label: "PIN actual", autoComplete: "current-password" },
  { name: "new_pin", label: "Nuevo PIN (4 a 8 números)", autoComplete: "new-password" },
  { name: "confirm_pin", label: "Confirmar nuevo PIN", autoComplete: "new-password" },
] as const;

/** Cambio de PIN del panel. Todo se valida en el servidor (changePin). */
export function SecuritySection({ slug }: { slug: string }) {
  return (
    <ActionForm action={changePin.bind(null, slug)} className={`${cardClass} space-y-4 p-4 sm:p-5`}>
      {PIN_FIELDS.map((f) => (
        <Field key={f.name} label={f.label}>
          <input
            name={f.name}
            type="password"
            inputMode="numeric"
            pattern="\d{4,8}"
            minLength={4}
            maxLength={8}
            required
            autoComplete={f.autoComplete}
            className={`${inputClass} tracking-[0.3em]`}
          />
        </Field>
      ))}
      <SubmitButton className="w-full sm:w-auto">Cambiar PIN</SubmitButton>
    </ActionForm>
  );
}
