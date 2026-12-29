"use client";

import { useState, useTransition } from "react";
import { resizePhoto } from "@/lib/photos/resize";
import type { ActionState } from "../actions";

type Props = {
  /** Server Action que recibe una foto en el campo "photo". */
  action: (form: FormData) => Promise<ActionState>;
  label: string;
  multiple?: boolean;
};

/** Botón para elegir fotos: las achica en el navegador y las sube de a una. */
export function PhotoUpload({ action, label, multiple = false }: Props) {
  const [progress, setProgress] = useState("");
  const [result, setResult] = useState<ActionState>({});
  const [pending, startTransition] = useTransition();

  function upload(files: File[]) {
    if (files.length === 0) return;
    setResult({});
    startTransition(async () => {
      let last: ActionState = {};
      for (const [i, file] of files.entries()) {
        setProgress(files.length > 1 ? `Subiendo ${i + 1} de ${files.length}…` : "Subiendo…");
        last = await uploadOne(action, file);
        if (last.error) break;
      }
      setResult(last);
    });
  }

  return (
    <div className="space-y-2">
      <label
        className={`inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl bg-bronze px-4 font-semibold text-ink transition focus-within:ring-2 focus-within:ring-ivory hover:bg-bronze-soft ${
          pending ? "pointer-events-none opacity-60" : ""
        }`}
      >
        {pending ? progress || "Subiendo…" : label}
        <input
          type="file"
          accept="image/*"
          multiple={multiple}
          disabled={pending}
          className="sr-only"
          onChange={(e) => {
            const files = [...(e.target.files ?? [])];
            e.target.value = ""; // permite volver a elegir la misma foto
            upload(files);
          }}
        />
      </label>
      {result.error && <p className="text-sm text-red-400" role="alert">{result.error}</p>}
      {result.message && <p className="text-sm text-emerald-400" role="status">{result.message}</p>}
    </div>
  );
}

async function uploadOne(action: Props["action"], file: File): Promise<ActionState> {
  const form = new FormData();
  try {
    form.set("photo", await resizePhoto(file));
  } catch {
    return { error: `No se pudo abrir "${file.name}". Probá con una foto JPG o PNG.` };
  }
  try {
    return await action(form);
  } catch {
    return { error: "No se pudo subir la foto. Revisá la conexión y probá de nuevo." };
  }
}
