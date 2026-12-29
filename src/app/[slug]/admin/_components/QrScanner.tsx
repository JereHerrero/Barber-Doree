"use client";

import { useRef, useState } from "react";
import { Scanner, type IScannerError } from "@yudiel/react-qr-scanner";

type Props = {
  onResult: (value: string) => void;
  onClose: () => void;
};

const ERROR_TEXT: Partial<Record<IScannerError["kind"], string>> = {
  "permission-denied": "No diste permiso para usar la cámara. Habilitalo en el navegador o usá el buscador.",
  "no-camera": "No encontramos una cámara en este dispositivo.",
  "in-use": "La cámara está siendo usada por otra app.",
  "insecure-context": "La cámara solo funciona con HTTPS (o en localhost).",
  unsupported: "Este navegador no permite escanear. Usá el buscador.",
};

/** Cámara trasera; entrega el primer QR leído y se cierra. */
export default function QrScanner({ onResult, onClose }: Props) {
  const [error, setError] = useState<string | null>(null);
  const handled = useRef(false);

  return (
    <div className="space-y-3">
      <div className="overflow-hidden rounded-2xl border border-bronze/30 bg-black">
        {error ? (
          <p className="p-6 text-center text-sm text-red-300" role="alert">
            {error}
          </p>
        ) : (
          <Scanner
            formats={["qr_code"]}
            constraints={{ facingMode: "environment" }}
            components={{ finder: true, torch: true }}
            sound={false}
            onScan={(codes) => {
              const value = codes[0]?.rawValue;
              if (!value || handled.current) return;
              handled.current = true;
              navigator.vibrate?.(80);
              onResult(value);
            }}
            onError={(e) => setError(ERROR_TEXT[e.kind] ?? "No se pudo abrir la cámara. Usá el buscador.")}
            classNames={{ container: "aspect-square w-full", video: "h-full w-full object-cover" }}
          />
        )}
      </div>
      <button
        type="button"
        onClick={onClose}
        className="inline-flex min-h-12 w-full items-center justify-center rounded-xl border border-line bg-ink-3/60 font-semibold text-ivory transition hover:border-bronze/40 hover:bg-ink-3"
      >
        Cerrar cámara
      </button>
    </div>
  );
}
