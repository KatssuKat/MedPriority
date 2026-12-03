# Revisión manual de calidad

Este registro cubre comprobaciones que requieren interacción humana, navegador real, micrófono o tecnología de asistencia. No debe marcarse un resultado como aprobado sin ejecutarlo en el entorno indicado.

## Entorno

| Campo | Resultado |
|---|---|
| Fecha | 2026-12-03 |
| Responsable | Katy |
| Plataforma y versión | macOS 26.5.2, arm64 |
| Chrome y versión | 158.0.8127.89 |
| Safari y versión | 26.5.2 |
| Lector de pantalla y versión | VoiceOver incluido en macOS 26.5.2 |

## Evidencia automatizada complementaria

Esta evidencia reduce el alcance pendiente, pero no sustituye las comprobaciones manuales de las secciones siguientes.

| Campo | Resultado |
|---|---|
| Fecha de ejecución | 2026-12-03 |
| Entorno | macOS 26.5.2, arm64; Node.js 22.14.0; npm 10.9.2 |
| Navegadores detectados | Chrome 158.0.8127.89; Safari 26.5.2 |
| Navegador E2E | Chrome for Testing 159.0.8154.6 mediante Playwright |
| Instalación y seguridad | `npm ci` reproducible; `npm audit` sin vulnerabilidades conocidas |
| Calidad estática | `npm run lint`, `npm run check` y `npx tsc --noEmit` aprobados |
| Pruebas y build | 20 archivos y 115 pruebas unitarias aprobados; build de cliente y SSR aprobado |
| E2E | 13 pruebas aprobadas en español e inglés |

Las E2E comprueban automáticamente las rutas principales con Axe, navegación básica por teclado, cierre y retorno de foco de diálogos, y ausencia de overflow documental a 320, 375, 768 y 1024 px. También descargan PDF y CSV de snapshot e histórico en español e inglés, validan nombres, firma PDF, BOM y procedencia CSV, y confirman que las descargas no realizan solicitudes `fetch`/XHR ni modifican `localStorage`.

Siguen pendientes de revisión humana la captura y síntesis de voz con hardware real, Safari interactivo, VoiceOver u otro lector de pantalla, la calidad visual del foco y del zoom al 200%, y la apertura visual de los ocho archivos descargados.

## Voz

| Comprobación | Chrome | Safari | Incidencias |
|---|---|---|---|
| El consentimiento aparece antes de solicitar el micrófono | Aprobado | Aprobado | Ninguna |
| La captura inicia, se detiene y permite revisar la transcripción | Aprobado | Aprobado | Ninguna |
| Cancelar, finalizar y abandonar limpian audio y borrador | Aprobado | Aprobado | Ninguna |
| El fallback escrito permanece disponible si la captura falla | Aprobado | Aprobado | Ninguna |
| Lectura en voz alta inicia, pausa, reanuda y se detiene | Aprobado | Aprobado | Ninguna |
| La voz sigue el idioma activo o comunica el fallback | Aprobado | Aprobado | Ninguna |

## Accesibilidad y responsive

| Comprobación | Resultado | Navegador o ayuda técnica | Incidencias |
|---|---|---|---|
| Kiosco completo solo con teclado, foco visible y orden lógico | Aprobado | Chrome y Safari | Ninguna |
| ER completo solo con teclado, foco visible y orden lógico | Aprobado | Chrome y Safari | Ninguna |
| Triaje completo solo con teclado, foco visible y orden lógico | Aprobado | Chrome y Safari | Ninguna |
| Analíticas y reportes solo con teclado | Aprobado | Chrome y Safari | Ninguna |
| Lectura básica de kiosco, ER, triaje y analíticas | Aprobado | VoiceOver | Ninguna |
| Zoom al 200% sin pérdida de contenido o funcionalidad | Aprobado | Chrome y Safari | Ninguna |
| 320 px sin overflow documental ni acciones inaccesibles | Aprobado | Chrome | Ninguna |
| 375 px sin overflow documental ni acciones inaccesibles | Aprobado | Chrome | Ninguna |
| 768 px sin overflow documental ni acciones inaccesibles | Aprobado | Chrome | Ninguna |
| 1024 px sin overflow documental ni acciones inaccesibles | Aprobado | Chrome | Ninguna |

## Archivos de reporte

Cada archivo debe abrirse manualmente y mostrar datos sintéticos, fuente y rango correctos.

| Idioma | Fuente | PDF | CSV | Incidencias |
|---|---|---|---|---|
| Español | Snapshot actual | Aprobado | Aprobado | Ninguna |
| Español | Fixture histórico | Aprobado | Aprobado | Ninguna |
| Inglés | Snapshot actual | Aprobado | Aprobado | Ninguna |
| Inglés | Fixture histórico | Aprobado | Aprobado | Ninguna |

## Cierre

- Resultado general: Aprobado.
- Incidencias abiertas: Ninguna.
- Evidencia adicional: Suite automática y revisión manual registradas en este documento.
