# MedPriority Demo

> Demostración bilingüe de un flujo visual de triaje con datos sintéticos.

## Aviso importante

**No usar para atención clínica.** Este repositorio no ejecuta IA clínica, no monitoriza pacientes, no guarda en la aplicación la información personal o médica introducida en el kiosco, no la envía a sistemas hospitalarios y no se integra con ellos. Las alertas, prioridades y acciones clínicas se simulan localmente. Los archivos PDF y CSV son descargas reales, pero contienen exclusivamente datos sintéticos.

No introduzca información personal, médica o identificable real en el kiosco.

La captura de voz es opcional y depende de Web Speech API. Solo se inicia tras un consentimiento explícito. Según el navegador y su configuración, el audio puede ser procesado por un proveedor externo; MedPriority no guarda el audio ni el borrador de la transcripción y los elimina al cancelar, finalizar o abandonar la sesión.

## Idiomas

La demo está disponible en español e inglés. El idioma inicial se resuelve en este orden:

1. Preferencia guardada en la cookie `mp_locale`.
2. Idioma preferido del navegador.
3. Español como fallback.

Puede cambiarse desde el selector de idioma de la aplicación o del kiosco. La preferencia se guarda en una cookie.

## Estado de funcionalidades

| Funcionalidad | Estado |
|---|---|
| Navegación entre pantallas | Implementada |
| Interfaz bilingüe | Implementada |
| Avisos persistentes de demo | Implementada |
| Kiosco visual y selección local de síntomas/dolor | Simulado localmente |
| Entrada por voz | Disponible según soporte del navegador, con consentimiento, revisión y fallback escrito |
| Lectura en voz alta | Disponible según soporte del navegador, con pausa, reanudación, selección automática de voz y fallback observable |
| Triaje, ESI y alertas | Escenarios predefinidos con procedencia, antigüedad y actor ficticios |
| Tablero ER, filtros y pacientes | Snapshot sintético local |
| Analíticas | Snapshot local derivado y fixtures históricos sintéticos versionados |
| Reportes PDF y CSV | Archivos reales generados y descargados localmente |
| Programación de reportes | Simulada localmente |
| IA, monitorización, envíos y emergencia real | No implementados |

## Módulos

- `/`: resumen de escenarios sintéticos.
- `/kiosk`: flujo de kiosco de demostración. Descarta al finalizar el contenido escrito y solo crea un escenario no identificable en el tablero local.
- `/triage`: caso de triaje sintético predeterminado.
- `/triage/$patientId`: triaje del episodio sintético seleccionado desde el tablero. Las decisiones son simulaciones locales.
- `/er`: tablero de pacientes sintéticos sin conexión ni actualización automática. El control de alta solo crea un escenario predefinido, sin campos clínicos, personales o identificables libres.
- `/admin`: analíticas derivadas del snapshot actual o de fixtures históricos y descargas locales PDF/CSV.

## Analíticas y reportes

El snapshot actual (`currentSnapshot`) refleja exclusivamente el estado sintético de la sesión local. Los períodos históricos (`historicalFixture`) son fixtures inmutables, versionados y con rangos fijos; nunca se infieren desde el snapshot ni desde el reloj del equipo.

PDF y CSV se construyen en el navegador desde el mismo modelo de reporte. Ambos incluyen el carácter sintético de los datos, el tipo de fuente, su identificador y el rango correspondiente. El CSV contiene metadatos y tablas tabulares; el PDF presenta los mismos metadatos y métricas en un documento legible.

La generación y descarga no cargan archivos a un servidor ni realizan solicitudes clínicas. Los archivos y fixtures históricos tampoco se guardan en `localStorage`. Solo los escenarios sintéticos permitidos del tablero pueden persistir localmente hasta 24 horas. La programación de reportes continúa siendo una simulación claramente etiquetada.

## Desarrollo local

Requiere Node.js 22.12 o superior y npm 10.9.2, según `packageManager`.

```bash
npm install
npm run dev
```

Comprobaciones disponibles:

```bash
npm run lint
npm run check
npm test
npx playwright install chromium
npm run test:e2e
npx tsc --noEmit
npm run build
```

GitHub Actions usa las mismas versiones mínimas y ejecuta estas comprobaciones, incluidas las pruebas E2E con Chromium, en cada push y pull request. La evidencia que requiere navegador, micrófono o lector de pantalla real se registra en [`docs/manual-review.md`](docs/manual-review.md).

## Fuera de alcance

La demo no incluye autenticación hospitalaria, PHI, integración FHIR/HL7, base de datos clínica, IA validada, telemetría fisiológica, alertas reales ni cumplimiento regulatorio para producción. Los escenarios sintéticos del tablero pueden conservarse localmente hasta 24 horas; no incluyen datos escritos en el kiosco.

Una integración futura con expediente clínico requiere un backend autenticado y autorizado, auditoría, cifrado, políticas de retención y una integración formal con el sistema objetivo. `localStorage` no es un mecanismo válido para PHI.
