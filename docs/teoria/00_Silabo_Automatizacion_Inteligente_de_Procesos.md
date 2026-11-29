# Sílabo — Automatización Inteligente de Procesos (ISIA-114)

- **Fuente:** `automatizacion-proyecto/7-AUTOMATIZACIÓN INTELIGENTE DE PROCESOS.pdf`
- **Institución:** Universidad Privada Antenor Orrego (UPAO) · Facultad de Ingeniería · Ingeniería de Sistemas e Inteligencia Artificial
- **Semestre:** 2026-20 (31/08/2026 – 23/12/2026) · Ciclo VII · 3 créditos · 16 semanas (4 h/sem)
- **Docentes:** Carlos Alberto Gaytán Toledo (`cgaytant@upao.edu.pe`) y Luis Vladimir Urrelo Huiman (`lurreloh@upao.edu.pe`)

---

## Sumilla y Competencias

Desarrolla competencias para diseñar, implementar y gestionar soluciones de automatización inteligente de procesos de negocio integrando **RPA**, **low-code/no-code (n8n)**, **Vibe Coding**, **IA Generativa**, **MCP**, **LangChain**, **LangGraph** y **Sistemas Multiagentes**, considerando ética, seguridad, gobernanza y Retorno de Inversión (ROI).

- **CE1 / CE1_CD1:** Soluciones informáticas con estándares de seguridad, privacidad y protección de datos (Ley 29733 y Ley 31814).
- **Atributos del graduado:** `[AG-C02]` Ética, `[AG-C09]` Diseño y Desarrollo de Soluciones, `[AG-C11]` Uso de Herramientas.

---

## Programación Semanal y Mapa de Entregables del Proyecto Integrador (PIC)

### Unidad 01: Fundamentos de la Automatización de Procesos, RPA y Orquestación de Flujos
- **RA1.1:** Diseña e implementa bots de RPA integrados a sistemas empresariales.
- **RA1.2:** Orquesta flujos con plataformas Vibe Coding y low-code/no-code (n8n).

| Semana | Tema Teórico | Entregable de Laboratorio |
| :---: | :--- | :--- |
| **S01** | De los procesos a la hiperautomatización (BPM, escalera 0–4, BPMN 2.0, línea base) | **E1:** Acta de constitución, matriz de idoneidad, diagrama BPMN 2.0 AS-IS y hoja de muestreo/línea base |
| **S02** | Fundamentos de RPA y automatización de flujos (jerarquía de integración, nodos, contratos, idempotencia, errores, credenciales) | **E2:** Flujo determinista del subproceso más repetitivo con evidencia de ejecución y trazabilidad BPMN→Flujo |
| **S03** | De flujos a agentes: orquestación e integración (flujo vs agente, salida estructurada, taxonomía, umbral de confianza) | **E3:** Flujo orquestado con dos integraciones y decisión asistida por modelo, con métricas |
| **S04** | Interoperabilidad: Model Context Protocol (MCP) — problema n×m, primitivas, tools con errores accionables, seguridad | **E4:** Integración documentada de una fuente de datos o servicio mediante MCP |
| **S05** | Anatomía de un agente de IA (modelo, instrucción, memoria, herramientas, ciclo de control) | **E5:** Primer agente funcional con instrucción, memoria y dos herramientas |
| **S06** | Desarrollo asistido por agentes de codificación (especificación → plan → generación → verificación) | **E6:** Prototipo con repositorio versionado y registro del proceso de desarrollo asistido |
| **S07** | Evaluación parcial del PIC (rúbrica Hito 1, autoevaluación, preguntas de jurado) | **Hito H1:** Exposición, demostración en vivo y acta de observaciones |
| **S08** | Evaluación parcial | Prueba de desarrollo |

### Unidad 02: Sistemas Multiagentes, Despliegue, Retorno de la Inversión y Gobernanza
- **RA2.1:** Desarrolla soluciones con Python, LangChain y LangGraph (agentes y multiagentes).
- **RA2.2:** Evalúa soluciones bajo ética, seguridad y ROI.

| Semana | Tema Teórico | Entregable de Laboratorio |
| :---: | :--- | :--- |
| **S09** | Sistemas multiagente: diseño, topologías, contratos, HITL por criterio de irreversibilidad | **E7:** Plan de remediación de observaciones del Hito 1, con cronograma |
| **S10** | Orquestación con grafos de estado (LangGraph) y observabilidad (trazas/OpenTelemetry) | **E8:** Diseño del sistema multiagente con roles, contratos y diagrama de coordinación |
| **S11** | Ingeniería de prompts avanzada (ingeniería de contexto), Deep Agents y evaluación | **E9:** Grafo de orquestación con estado persistente, manejo de error y trazas registradas |
| **S12** | Despliegue de sistemas multiagente en la nube (AWS, Docker, IaC, seguridad, costos) | **E10:** Suite de evaluación con conjunto de prueba, métricas, prompts versionados y comparación |
| **S13** | Retorno de la inversión en automatización (TCO, ROI, payback, VAN, sensibilidad) | **E11:** Despliegue en nube con punto de acceso, control de acceso, monitoreo y costo estimado |
| **S14** | Gobernanza, seguridad y escalamiento a plataforma (OWASP LLM, NIST AI RMF, Ley 29733/31814) | **E12:** Caso de negocio con línea base, ahorro proyectado, TCO y análisis de retorno |
| **S15** | Evaluación final del PIC (documento técnico, sistema desplegado, repositorio) | **E13:** Modelo de gobernanza con matriz de riesgos, controles, políticas de datos y plan de escalamiento |
| **S16** | Evaluación final / Hito Final | Sustentación oral + demostración del sistema en producción + evaluación final |

---

## Sistema de Evaluación y Actitudes Exigidas

- **Fórmula:** `PROMO = 20%·EP1 + 30%·EVP + 20%·EP2 + 30%·EVF` (donde `EP = 40%·CAT + 60%·CAL`, escala vigesimal).
- **Roles del equipo (3–4 integrantes):**
  1. **Analista de proceso:** responde por `E1 · E12`.
  2. **Arquitecto / desarrollador:** responde por `E2 a E6 · E8 a E11`.
  3. **Calidad y gobernanza:** responde por `E7 · E10 · E13`.
- **Principios actitudinales obligatorios:**
  - Rigor en medición (evidencia verificable, nunca estimaciones intuitivas).
  - Honestidad técnica (declarar uso de IA; todo integrante debe poder explicar el código/entregable).
  - Protección de credenciales y anonimización de datos reales.
  - Prudencia técnica: ubicar intervención humana según criterio de irreversibilidad.
  - Objetividad financiera: declarar supuestos y no inflar beneficios.

## Marco Normativo y Bibliografía Clave
- OMG BPMN 2.0.2 (Secc. 7–10); Dumas et al. *Fundamentals of BPM*; Freund & Rücker *Real-Life BPMN*.
- Nygard *Release It!* (estabilidad, retries, circuit breaker); Kleppmann *DDIA*.
- Anthropic *Building Effective Agents*; Yao et al. *ReAct*; Especificación MCP; LangChain/LangGraph; OpenTelemetry.
- OWASP Top 10 for LLM Applications; NIST AI RMF 1.0; **Ley 31814** (IA en Perú) y **Ley 29733** (Protección de Datos Personales en Perú).
- Sapag Chain *Proyectos de inversión*.
