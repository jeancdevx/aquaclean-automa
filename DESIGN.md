# DESIGN.md — Identidad de Marca, Tipografía y Sistema de Diseño (AquaClean Automa)

Este documento define el sistema visual, de marca, tipografía, color, espaciado, componentes y movimiento de **AquaClean Automa** (plataforma SaaS multitenant con interfaz web multimodal estilo ChatGPT para el sector lavandería). Integra las disciplinas de **Emil Kowalski (`emil-design-eng`)**, **Elaya Design (`landing-page-design`)** y **`shadcn-svelte` + Tailwind CSS v4**.

> Regla de precedencia: toda interfaz construida en `apps/web-portal` debe resolver sus valores a partir de los tokens de este documento. Queda prohibido improvisar fuentes, tamaños arbitrarios, gradientes en fondos o animaciones genéricas.

---

## 1. Identidad de Marca y Dirección Estética

- **Nombre de la plataforma:** **AquaClean** *(marca blanca adaptable por `tenant_id`: cada lavandería muestra su logotipo, razón social y color de acento controlado sobre el mismo sistema estructural).*
- **Personalidad visual:** **Editorial Swiss Precision + Tactile Textile Care.** Combina la serenidad y limpieza de la alta sastrería/cuidado textil (superficies mate, blancos lino/alabastro, contraste arquitectónico, respiración amplia) con la velocidad e ingeniería de un producto de IA moderno (estilo Linear / Vercel / Claude).
- **Principio rector:** *El diseño es silencioso para que el contenido operativo (fotos de prendas, estado QR, respuestas del agente y aprobaciones HITL) sea el protagonista.*
- **Tono de voz y microcopy (sin clichés de IA):**
  - Frases directas, en *sentence case* (mayúscula solo inicial), sin signos de exclamación innecesarios.
  - Prohibidas las palabras vacías (*"revoluciona"*, *"potencia tu negocio"*, *"sin esfuerzo"*, *"de vanguardia"*, *"transforma tu flujo"*).
  - Mensajes de sistema sobrios y accionables:
    - Confirmación: `"Orden ORD-26-0936 registrada. Ticket enviado por WhatsApp."`
    - Error: `"Falta aceptación del descargo digital. Solicita la firma del cliente antes de registrar."`
  - Cero guiones (`-`) decorativos dentro de oraciones corridas; aplicar `text-wrap: balance` en títulos y `text-wrap: pretty` en párrafos.

---

## 2. Sistema Tipográfico

Se adopta **una sola familia principal sin cursivas ni pesos ultra-bold (`900`)**, acompañada de su par monoespaciado únicamente para datos técnicos y numéricos (regla `landing-page-design` B1):

- **Tipografía principal (UI, encabezados y lectura):** **`Geist`** (`400`, `500`, `600`, `700`).
- **Tipografía monoespaciada (códigos de orden, QR, precios, métricas Brier/ECE, trazas y JSON):** **`Geist Mono`** (`400`, `500`, `600`) con `font-variant-numeric: tabular-nums`.
- **Prohibidas:** `Inter`, `Roboto`, `Arial`, `Open Sans`, `Helvetica`, cursivas (`italic`) y peso `font-black` (`900`).

### Estilos de texto nombrados (Tailwind v4 — sin tamaños arbitrarios)

Cada bloque de texto usa obligatoriamente una clase semántica definida en `app.css`:

| Clase semántica | Paso Tailwind | Tamaño / Interlineado | Peso | Uso exacto |
| :--- | :--- | :---: | :---: | :--- |
| `.heading-1` | `text-6xl` | `60px / 60px` | `600` (Semibold) | Hero principal de landing / portada SaaS (`tracking-tight`) |
| `.heading-2` | `text-5xl` | `48px / 48px` | `600` | Sección *tagline reveal* y titulares mayores |
| `.heading-3` | `text-4xl` | `36px / 40px` | `600` | Títulos de sección y bienvenida del Workspace |
| `.heading-4` | `text-3xl` | `30px / 36px` | `600` | Encabezados de módulo (POS, Planta QR, Panel HITL) |
| `.heading-5` | `text-2xl` | `24px / 32px` | `600` | Subsecciones y cabeceras de drawer/modal |
| `.heading-6` | `text-xl` | `20px / 28px` | `600` | Encabezados de panel lateral y tarjetas destacadas |
| `.title-2` | `text-lg` | `18px / 28px` | `500` (Medium) | Títulos de tarjetas principales y grupos |
| `.title-3` | `text-base` | `16px / 24px` | `500` | Títulos de fila, ítems de orden y navegación primaria |
| `.title-4` | `text-sm` | `14px / 20px` | `500` | Etiquetas de formulario, pestañas y headers de tabla |
| `.body-3` | `text-base` | `16px / 24px` | `400` (Regular) | Mensajes del Chat Web Multimodal y lectura principal |
| `.body-5` | `text-sm` | `14px / 20px` | `500` | Datos clave resaltados en tabla y badges descriptivos |
| `.body-6` | `text-sm` | `14px / 20px` | `400` | Texto secundario, descripciones de estado y observaciones |
| `.button-md` | `text-base` | `16px / 24px` | `600` | Botones primarios (`py-2 px-3` / `8px 12px`) |
| `.button-sm` | `text-sm` | `14px / 20px` | `600` | Botones de barra superior, chat composer y tablas |
| `.caption-3` | `text-xs` | `12px / 16px` | `600` | Estados semánticos, tags de estación QR y chips |
| `.caption-5` | `text-xs` | `12px / 16px` | `400` | Timestamps, metadatos y avisos de IA |

---

## 3. Paleta de Color en `OKLCH` (Modo Oscuro Primario + Modo Claro Lino + Acento Multitenant)

Se utiliza el espacio **`OKLCH`** para contraste perceptualmente uniforme en ambos modos. **Los fondos son siempre planos** (prohibidos los gradientes en fondos; el único gradiente permitido es el texto del titular del Hero: `#FFFFFF → #9B9B9B` en oscuro y `#000000 → #666666` en claro).

### Modo Oscuro (Workspace Técnico, Chat IA, Panel HITL y Observabilidad)
Superficies estrictas de la escala neutra de alto contraste:
- `--bg-canvas`: `#000000` (`oklch(0 0 0)`) — lienzo base
- `--bg-surface`: `#181818` (`oklch(0.21 0 0)`) — barra lateral, tarjetas y panel del chat
- `--bg-elevated`: `#1F1F1F` (`oklch(0.24 0 0)`) — compositor de mensajes, modales y popovers
- `--bg-hover`: `#272727` (`oklch(0.27 0 0)`) — hover de filas y botones secundarios
- `--bg-muted`: `#313131` (`oklch(0.31 0 0)`) — divisores activos, esqueletos de carga y pills
- `--border-subtle`: `oklch(1 0 0 / 0.10)` — bordes finos perimetrales `1px` (nunca en un solo lado de una tarjeta)
- `--fg-primary`: `oklch(0.985 0 0)` · `--fg-secondary`: `oklch(0.72 0 0)` · `--fg-muted`: `oklch(0.55 0 0)`

### Modo Claro (Mostrador POS diurno y Portal del Cliente)
- `--bg-canvas`: `oklch(0.985 0.002 90)` *(blanco lino cálido, sin fatiga ocular en mostrador)*
- `--bg-surface`: `oklch(1 0 0)` *(blanco puro para tarjetas y formularios)*
- `--bg-elevated`: `oklch(0.965 0.003 90)` *(superficie secundaria)*
- `--border-subtle`: `oklch(0.18 0 0 / 0.10)`
- `--fg-primary`: `oklch(0.16 0 0)` · `--fg-secondary`: `oklch(0.42 0 0)` · `--fg-muted`: `oklch(0.58 0 0)`

### Acento de Marca (Parametrizable por `tenant_id`) y Estados Semánticos
- **Acento por defecto AquaClean (Cobalto Textil):** `--accent-brand: oklch(0.62 0.17 245)` *(cada lavandería tenant puede sobreescribir este único token CSS `--tenant-accent` sin romper contrastes ni accesibilidad)*.
- **Estados operativos (alta legibilidad en planta y HITL):**
  - `OK / Conforme / Lista en anaquel`: `oklch(0.68 0.16 155)` (esmeralda limpia)
  - `Revisión HITL / Riesgo de mancha / SLA 80 %`: `oklch(0.76 0.15 75)` (ámbar calibrado)
  - `Error 400 / Daño / Extravío / DLQ`: `oklch(0.63 0.21 25)` (carmín preciso)
  - `Proceso IA / Agente activo`: `oklch(0.67 0.15 245)` (cobalto suave)

---

## 4. Espaciado, Radios Anidados e Iconografía

- **Escala estricta de espaciado:** únicamente `0`, `2px`, `4px`, `8px`, `12px`, `16px`, `24px`, `32px`, `40px`, `48px`, `64px`, `80px`, `96px`.
- **Fórmula de radios anidados (`gap < 32px`):** `inner_radius = outer_radius − gap` (si el resultado es `> 2px`). Ejemplo: tarjeta externa `rounded-2xl` (`16px`) con padding `p-2` (`8px`) ⇒ elemento interno `rounded-lg` (`8px`).
- **Bordes:** siempre en los 4 lados de una tarjeta o sin borde; jamás bordes solo a la izquierda/arriba de una card.
- **Iconografía:** **`Phosphor Icons` (`phosphor-svelte`)** en peso `regular` (`1.5px` óptico) para UI y `fill` para estado activo. Prohibidos Material Icons y Material Symbols.

---

## 5. Ingeniería de Movimiento y Microinteracciones (`emil-design-eng`)

- **Curvas personalizadas obligatorias (nunca `ease`, `linear` o `ease-in` en entradas UI):**
  ```css
  --ease-out: cubic-bezier(0.23, 1, 0.32, 1);
  --ease-in-out: cubic-bezier(0.77, 0, 0.175, 1);
  --ease-drawer: cubic-bezier(0.32, 0.72, 0, 1);
  ```
- **Frecuencia manda sobre estética:**
  - Acciones repetidas `100+` veces/día (atajos de teclado, cambio rápido de campo en POS, escaneo consecutivo de códigos QR en planta): **sin animación** (`0ms`).
  - Microinteracciones UI (`buttons`, `popovers`, `selects`, `tooltips`): **`125ms` a `250ms`**, siempre `< 300ms`.
  - Modales, drawers y toasts: `200ms` a `400ms`.
- **Propiedades animables:** exclusivamente `transform` y `opacity` (nunca `width`, `height`, `top` o `left`).
- **Detalles invisibles obligatorios:**
  - Todo botón/elemento presionable usa `active:scale-[0.97]` (`160ms var(--ease-out)`).
  - Ningún elemento entra desde `scale(0)`: iniciar en `scale(0.95); opacity: 0`.
  - Popovers escalan desde su disparador (`transform-origin: var(--transform-origin)`); modales desde el centro.
  - Tooltips saltan el delay y la transición tras el primero abierto (`data-instant`).
  - Usar transiciones CSS interrumpibles (no `@keyframes` para estados dinámicos).
  - Respeto estricto a `@media (prefers-reduced-motion: reduce)` sustituyendo desplazamientos por fundido simple de opacidad.

---

## 6. Catálogo de Componentes (`shadcn-svelte` + Tailwind v4) y Vistas Clave

Base de primitivos accesibles: **`shadcn-svelte`** sobre `bits-ui` y `@theme` en Tailwind CSS v4.

### Componentes obligatorios del ecosistema
1. **Shell Multitenant (`AppShell.svelte`):** barra lateral colapsable con selector/badge del tenant activo (`TEN-LAVA01`), navegación por rol RBAC y conmutador de tema claro/oscuro.
2. **Chat Multimodal estilo ChatGPT (`MultimodalChatIsland.svelte`):**
   - Columna de lectura centrada (`max-w-3xl`), streaming SSE token-a-token en `.body-3`, tarjetas estructuradas para llamadas MCP (estado de orden, desglose tarifario DMN, vista previa de foto de prenda con resultado de triaje textil) y tarjeta interactiva de **confirmación en dos pasos** (testigo 1-uso) antes de cualquier acción con efecto.
   - Compositor flotante con adjunto de fotografía (drag & drop / cámara), grabación de audio/voz y envío inmediato con `Enter`.
3. **Mostrador POS + Triaje IA (`PosIntakeIsland.svelte`):** captura rápida en 2 columnas (izquierda: fotos de prendas + tarjeta de riesgo `decide()` con indicador visual de 3 zonas HITL; derecha: ítems, peso, cálculo tarifario DMN en `Geist Mono`, toggle de descargo digital y botón de registro idempotente E2).
4. **Estación Planta QR (`PlantQrIsland.svelte`):** interfaz de alto contraste pensada para tablet/móvil en planta (lector de cámara QR, cambio de estación con un toque sin animaciones innecesarias, contador `X / N` prendas escaneadas en ensamblaje).
5. **Panel Gobernanza HITL y DLQ (`AdminHitlIsland.svelte`):** cola de aprobaciones pendientes (`interrupt_before` del Deep Agent mostrando fotos de ingreso vs daño, trazas QR, `dictamen.md` y botón de firma con testigo 1-uso), tabla de Cola de Fallidos (DLQ 6 campos con botón *Reprocesar*) y enlace directo al dashboard de Grafana.

### Cobertura completa de estados (sin excepciones)
Todo componente interactivo implementa los 6 estados: **Hover**, **Active (`scale(0.97)`)**, **Focus visible (`focus-visible:ring-2`)**, **Loading (skeleton con la forma real del layout, nunca spinner circular vacío)**, **Empty (vista guiada accionable)** y **Error (inline y específico, jamás `window.alert()`)**, verificado en móvil a `390px` sin desbordamiento horizontal.

---

## 7. Bloque CSS Base (`@theme` para Tailwind CSS v4)

```css
@import "tailwindcss";

@theme {
  --font-sans: "Geist", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  --font-mono: "Geist Mono", ui-monospace, SFMono-Regular, Menlo, monospace;

  --ease-out: cubic-bezier(0.23, 1, 0.32, 1);
  --ease-in-out: cubic-bezier(0.77, 0, 0.175, 1);
  --ease-drawer: cubic-bezier(0.32, 0.72, 0, 1);

  --color-canvas: var(--bg-canvas);
  --color-surface: var(--bg-surface);
  --color-elevated: var(--bg-elevated);
  --color-accent: var(--tenant-accent, oklch(0.62 0.17 245));

  --radius-sm: 0.375rem;
  --radius-md: 0.5rem;
  --radius-lg: 0.75rem;
  --radius-xl: 1rem;
  --radius-2xl: 1.25rem;
}
```
