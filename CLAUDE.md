# Barber — Web app multi-local para barberías

Stack: Next.js (App Router) + TypeScript + Tailwind CSS + Supabase (`@supabase/ssr`, `@supabase/supabase-js`).

## Reglas del proyecto

### 1. Mobile-first real y multi-local
- Diseñar primero para celular (~360px); los breakpoints (`sm:`, `md:`…) solo agregan para pantallas grandes.
- Targets táctiles ≥ 44px, sin hover como única interacción, usar `min-h-dvh`.
- Cada barbería es un local identificado por `slug` en la URL (ej: `/barberia-rodri`) → se resuelve a `shop_id`.
- **Toda** tabla de negocio lleva `shop_id` y **toda** query filtra por `shop_id`. Nunca mezclar datos entre locales.

### 2. Clientes sin cuenta
- Sin login ni contraseña para clientes. Se identifican por **WhatsApp** (normalizado, único por `shop_id`) + **`qr_token`** único (aleatorio, no adivinable).
- Supabase Auth no se usa para clientes.

### 3. Reservas
- Se reserva eligiendo **servicio** (corte, color, claritos, etc.) y **barbero habilitado** para ese servicio.
- Cada servicio tiene `duration_minutes`; el turno bloquea `[inicio, inicio + duración)`.
- **Prohibido superponer** turnos del mismo barbero: validarlo en la base (constraint de exclusión / chequeo transaccional), no solo en el front.

### 4. Fidelidad por QR
- El dueño configura por local: cada **X visitas** → **premio**.
- El QR del cliente se genera **en el navegador** a partir de su `qr_token` (sin guardar imágenes).
- Panel del dueño protegido por **PIN** (validado en servidor, nunca el PIN en el cliente), con:
  - Escáner de cámara para leer el QR.
  - Buscador manual (por WhatsApp/nombre) como alternativa.
  - Acciones: **sumar sello** y **canjear premio**.
- Operaciones del panel se ejecutan server-side (Server Actions / Route Handlers) con `createServiceClient()`.

### 5. Código
- Simple, modular y fácil de mantener. Funciones chicas, nombres claros, sin abstracciones prematuras.
- Estructura:
  - `src/app/[slug]/` → páginas públicas por local.
  - `src/lib/supabase/` → `client.ts` (navegador), `server.ts` (servidor + service role).
  - Lógica de dominio en `src/lib/<dominio>/` (ej: `booking`, `loyalty`), separada de la UI.
- `SUPABASE_SERVICE_ROLE_KEY` solo en código de servidor; nunca en componentes `"use client"`.

## Comandos
- `npm install` · `npm run dev` · `npm run build`
