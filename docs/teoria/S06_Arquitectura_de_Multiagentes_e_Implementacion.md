# Sesión 06 — Arquitectura de Multiagentes y su Implementación

- **Fuente:** `automatizacion-proyecto/Sesión 06 Arquitectura de Multiagentes y su Implementación.pdf`
- **Docente:** Dr. Luis Vladimir Urrelo Huiman · UPAO ISIA · Semana 6
- **Caso de referencia:** Plataforma multitenant **AiVeridia Academy** (ecosistema de procesos analizados y llevados a TO-BE sobre arquitectura multiagente).

---

## 1. Del Catálogo BPMN 2.0 a la Arquitectura Multiagente

- Punto de partida real: procesos manuales interdependientes, con **línea base medida en piloto** (no estimada) y **modelos TO-BE en BPMN 2.0** que guían directamente el diseño de la arquitectura de agentes.
- Enfoque de plataforma **multitenant**: un orquestador central, agentes especializados y **un almacén aislado por tenant** (en el caso ejemplo: por carrera/universidad; en nuestro proyecto: por empresa de lavandería).

---

## 2. Evolución Arquitectónica: v1 → v2 (Con Capa de Decisión Calibrada)

### Arquitectura v1
- Un Orquestador + N agentes especializados + Almacén por tenant.

### Arquitectura v2 (Patrón Senior con Sistema 1 + Compuerta HITL + Calibración)
Incorpora tres mecanismos clave antes de ejecutar acciones críticas:

1. **Capa de Decisión — Sistema 1 (`decide()`):**
   - Decisión tipada y calibrada de baja latencia (`70–500 ms`) que devuelve `p(opción)` y nivel de confianza.
   - Se aplica a: clasificación, enrutamiento, suficiencia de evidencia, evaluación de riesgo y triaje.
2. **Compuerta HITL (Human-in-the-Loop) por Riesgo:**
   - `p ≥ τ_auto` → **Ejecuta automáticamente**.
   - `τ_rev ≤ p < τ_auto` → **Pasa a revisión humana**.
   - `p < τ_rev` → **Escala inmediatamente**.
   - **Principio de seguridad:** *"Una probabilidad nunca concede autorización"* para acciones críticas/irreversibles.
3. **Bucle de Calibración Continua:**
   - Cada decisión humana actúa como etiqueta real.
   - Se miden **Brier Score** y **ECE (Expected Calibration Error)** por tipo de decisión y por **tenant**.
   - Permite reajustar umbrales y activar alarmas de deriva (*drift*).

---

## 3. Especialización de Modelos (Fine-tuning vs Modelo Base)

Ejemplo de referencia del curso (**AiVeridiaAcademy**):
- **Dataset:** 1 512 expedientes históricos anonimizados, 18 430 pares supervisados y 2 100 pares de preferencia.
- **Técnica:** QLoRA sobre Llama 3.1 8B (NF4, rango 16, alfa 32), entrenado en SageMaker (`ml.g5.2xlarge`) e importado a Amazon Bedrock.
- **Resultados medidos sobre 620 casos:**
  - Exactitud normativa: `61.3% → 92.4%`
  - Tasa de alucinación: `11.8% → 3.1%`
  - Concordancia con experto: `64.5% → 87.1%`
  - F1 de extracción de campos: `0.78 → 0.94`

> **Aplicación práctica al proyecto:** Empezar con modelos fundacionales pequeños/rápidos para enrutamiento y extracción estructurada con validación estricta, dejando trazas y etiquetas HITL por tenant para calibración y eventual especialización si el volumen lo justifica.
