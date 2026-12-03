# Tareas por fase

Este archivo es la única fuente del trabajo ejecutable y de su estado. `task.md` conserva los requisitos históricos, sus decisiones posteriores y la trazabilidad hacia estas fases.

Las casillas solo se marcan después de verificar el comportamiento y sus pruebas. Una fase cerrada no se reabre por diferencias históricas: el trabajo diferido se incorpora de forma explícita a la fase activa.

## Estado general

| Fase | Estado | Resultado principal |
|---|---|---|
| Fase 0 - Demo segura y bilingüe | Cerrada | Transparencia, i18n y simulaciones seguras. |
| Fase 1 - Kiosco y datos compartidos | Cerrada | Kiosco validado, voz segura y repositorio sintético local. |
| Fase 2 - ER y triaje por paciente | Cerrada | Tablero compartido, ordenamiento y triaje parametrizado. |
| Fase 3 - Consolidación, analíticas y reportes | Cerrada | Analíticas derivadas y reportes PDF/CSV locales, reales y bilingües. |
| Fase 4 - Calidad y entrega | Cerrada | Calidad automática y manual verificada, documentada y entregable. |

## Decisiones vigentes para las fases activas

- `currentSnapshot` representa exclusivamente el estado sintético actual de la sesión local.
- `historicalFixture` representa períodos históricos sintéticos, inmutables y versionados.
- El snapshot no se usa para inventar llegadas, altas, series, tendencias o comparaciones.
- Los fixtures históricos usan rangos fijos y no dependen de `Date.now()` ni del reloj del equipo.
- Los reportes PDF y CSV se generan localmente en el navegador desde un mismo modelo de reporte.
- La programación de reportes continúa siendo una simulación local claramente etiquetada.
- Las analíticas, los reportes y sus descargas no realizan solicitudes clínicas ni añaden persistencia.

## Fase 3 - Consolidación, analíticas y reportes

### F3.0 - Reconciliar requisitos históricos diferidos

- [x] Completar lectura en voz alta con pausa, reanudación, selección de una voz compatible con el idioma y fallback observable.
- [x] Ampliar las pruebas de lectura en voz alta para inicio, pausa, reanudación, detención, incompatibilidad, cambio de idioma y error.
- [x] Retirar la búsqueda global deshabilitada de `AppShell`; la búsqueda funcional continuará en ER.
- [x] Mostrar por separado el texto libre y los síntomas seleccionados en la revisión efímera del kiosco, sin persistirlos.
- [x] Registrar el actor ficticio de demostración al reconocer una alerta.
- [x] Etiquetar signos vitales, ECG y recomendación con procedencia y antigüedad sintéticas explícitas.
- [x] Completar el panel de razonamiento de triaje con explicación, entradas, limitaciones y carácter simulado.
- [x] Documentar que el alta ER crea un escenario predefinido y no ofrece entrada clínica o identificable libre.

### F3.1 - Contratos y procedencia analítica

- [x] Crear tipos discriminados para `currentSnapshot` y `historicalFixture`.
- [x] Incluir en el histórico `schemaVersion`, `fixtureId`, `fixtureVersion`, `isSynthetic`, zona horaria, fecha de anclaje y rangos exactos.
- [x] Mantener la versión del fixture histórico independiente de la versión de `localStorage`.
- [x] Impedir por tipos que un snapshot actual contenga series temporales, tendencias o comparaciones históricas.
- [x] Mantener códigos y nombres internos independientes del idioma.
- [x] Validar los contratos históricos en runtime y rechazar versiones desconocidas o datos incoherentes.

### F3.2 - Fixtures históricos versionados

- [x] Crear fixtures sintéticos para día, semana, mes y año hasta la fecha.
- [x] Definir para cada período un rango actual y un rango anterior comparable, ambos fijos.
- [x] Modelar buckets con llegadas, altas, casos críticos, suma de espera y cantidad de observaciones.
- [x] Incluir distribución ESI histórica solo cuando sus totales cuadren con los encuentros del período.
- [x] Verificar que los buckets estén ordenados, no se solapen y pertenezcan al rango declarado.
- [x] Rechazar fechas inválidas, rangos invertidos, valores negativos y totales incoherentes.
- [x] Mantener los fixtures inmutables, sin identificadores personales y fuera de `localStorage`.

### F3.3 - Selectores del snapshot y del histórico

- [x] Derivar del snapshot pacientes presentes, críticos, espera media, capacidad, saturación, distribución ESI y ocupación por zona.
- [x] Reutilizar las mismas fórmulas de snapshot en resumen, ER y analíticas.
- [x] Excluir esperas desconocidas del denominador y definir los casos vacío y sobre capacidad.
- [x] Actualizar el snapshot al crear un escenario de kiosco, añadir un escenario ER, reconocer una alerta o cambiar ESI.
- [x] Derivar llegadas, altas, críticos, espera, series y comparaciones exclusivamente desde el fixture histórico seleccionado.
- [x] Calcular la espera histórica como promedio ponderado por observaciones.
- [x] Separar `direction` (`up`, `down`, `flat`) de `impact` (`positive`, `negative`, `neutral`).
- [x] Asegurar que cambiar el período histórico no modifique el snapshot y viceversa.
- [x] Evitar dependencias de locale, zona horaria implícita o reloj real dentro de los selectores.

### F3.4 - Pantalla de analíticas conectada

- [x] Conectar `/admin` con los pacientes de `DemoDataProvider`.
- [x] Separar visualmente "Snapshot sintético actual de la sesión" y "Período histórico sintético".
- [x] Hacer que el selector de período recalcule únicamente la sección histórica.
- [x] Mostrar ID, versión, rango y fecha de anclaje del fixture histórico.
- [x] Eliminar KPIs, series, porcentajes ESI, totales y zonas hardcodeadas de la ruta.
- [x] Mostrar únicamente zonas respaldadas por el dominio y sus capacidades compartidas.
- [x] Evitar presentar pacientes presentes como pacientes atendidos o datos locales como datos vivos.
- [x] Aplicar formatters con locale explícito a números, porcentajes, fechas, horas y duraciones.
- [x] Mantener SSR determinista y sin avisos de hidratación.

### F3.5 - Gráficas y tablas equivalentes

- [x] Representar llegadas y altas históricas por bucket con ejes, unidades, escala y leyenda.
- [x] Identificar explícitamente los minutos y el período en la visualización de espera histórica.
- [x] Derivar distribución ESI y ocupación por zona desde el snapshot actual.
- [x] Añadir título, descripción y resumen textual a cada gráfica.
- [x] Proporcionar una tabla de datos equivalente para cada gráfica significativa.
- [x] Manejar distribución vacía y porcentajes con total cero.
- [x] Exponer conteo, capacidad y saturación mediante semántica de progreso apropiada.
- [x] No depender solo del color o la dirección de un icono para comunicar tendencias.
- [x] Marcar SVG decorativos correctamente y respetar `prefers-reduced-motion`.

### F3.6 - Modelo común de reportes

- [x] Crear constructores separados para reportes de snapshot e históricos.
- [x] Producir un modelo común con procedencia, locale, advertencia de demo, resumen y secciones tabulares.
- [x] Capturar una copia del snapshot en el momento de solicitar la descarga.
- [x] Conservar en reportes históricos el fixture, versión, rango y granularidad seleccionados.
- [x] Evitar que PDF y CSV recalculen métricas de forma independiente.
- [x] Rechazar la generación cuando la fuente no esté marcada como sintética.
- [x] No presentar la hora de generación como hora de observación clínica.

### F3.7 - Descargas CSV

- [x] Generar CSV UTF-8 real para snapshot e histórico.
- [x] Aplicar escape compatible con RFC 4180 para comas, comillas y saltos de línea.
- [x] Neutralizar valores de texto que puedan interpretarse como fórmulas de hoja de cálculo.
- [x] Incluir fuente, versión, período, sección, métrica, valor y unidad de forma inequívoca.
- [x] Localizar encabezados y etiquetas visibles sin traducir los códigos de dominio.
- [x] Crear nombres de archivo seguros que distingan fuente, locale y versión.
- [x] Generar la descarga con `Blob` y sin solicitudes de red.

### F3.8 - Descargas PDF

- [x] Añadir una librería PDF compatible con navegador, SSR y el entorno de despliegue.
- [x] Cargar la librería PDF de forma diferida al solicitar la descarga.
- [x] Generar un PDF válido para snapshot e histórico desde el modelo común.
- [x] Incluir título, idioma, aviso de demo, procedencia, versión, rango y métricas.
- [x] Representar correctamente caracteres españoles e ingleses.
- [x] Implementar paginación y encabezados de tabla cuando el contenido exceda una página.
- [x] Evitar acceso a `window` o `document` durante SSR.
- [x] Comprobar que el archivo tenga firma PDF y pueda abrirse con un lector estándar.

### F3.9 - Centro de reportes funcional

- [x] Permitir elegir reporte de snapshot o del período histórico seleccionado.
- [x] Ofrecer acciones separadas y accesibles para PDF y CSV.
- [x] Sustituir los textos y resultados de descarga simulada por descargas reales.
- [x] Anunciar éxito únicamente después de crear el archivo.
- [x] Mostrar errores de generación con `role="alert"` y permitir reintentar.
- [x] Revocar las URL creadas con `URL.createObjectURL`.
- [x] Implementar "Ver todos" como expansión o filtro real, o retirar el control.
- [x] Mantener "Programar" como simulación, sin crear tareas ni envíos reales.

### F3.10 - Verificación de analíticas y reportes

- [x] Añadir pruebas unitarias de contratos, validación de fixtures, límites numéricos y selectores.
- [x] Probar snapshot vacío, esperas desconocidas, sobre capacidad y distribución ESI vacía.
- [x] Probar períodos, promedio ponderado, tendencias y comparaciones históricas.
- [x] Demostrar que snapshot e histórico no se modifican entre sí.
- [x] Añadir pruebas de CSV para UTF-8, columnas, escape y neutralización de fórmulas.
- [x] Añadir pruebas de PDF para firma, metadatos, caracteres y número de páginas.
- [x] Verificar que PDF y CSV contengan la misma procedencia y métricas.
- [x] Añadir pruebas de componente bilingües para período, fuentes, formatos, éxito y error.
- [x] Añadir E2E bilingües para cambios de período y descargas PDF/CSV.
- [x] Confirmar que las descargas no realizan solicitudes HTTP ni escriben en `localStorage`.
- [x] Ampliar Axe, teclado y responsive a gráficas, tablas y centro de reportes.

### Criterios de cierre de Fase 3

- [x] No quedan métricas, series, porcentajes o zonas analíticas hardcodeadas en `/admin`.
- [x] Snapshot e histórico están diferenciados en UI, tipos, selectores, pruebas y reportes.
- [x] PDF y CSV se descargan realmente en español e inglés y contienen solo datos sintéticos.
- [x] La programación es la única acción de reportes que permanece simulada.
- [x] Todos los controles visibles tienen un resultado observable y accesible.
- [x] `npm run lint`, `npm run check`, `npx tsc --noEmit`, `npm test`, `npm run build` y `npm run test:e2e` terminan correctamente.

## Fase 4 - Calidad y entrega

### F4.1 - Configuración y endurecimiento

- [x] Revisar individualmente todas las reglas desactivadas en Biome.
- [x] Reactivar las reglas compatibles, priorizando botones, ARIA, variables sin uso y dependencias de hooks.
- [x] Justificar de forma granular cualquier excepción que deba permanecer.
- [x] Evitar nuevas supresiones globales para permitir el código de analíticas o reportes.
- [x] Eliminar de `tsconfig.json` la referencia a `eslint.config.js` si el archivo continúa inexistente.
- [x] Sustituir el nombre de paquete heredado de la plantilla por la identidad del proyecto.
- [x] Confirmar que la generación PDF diferida no aumenta innecesariamente el bundle inicial.

### F4.2 - Revisión manual

- [x] Probar captura y lectura de voz en versiones reales de Chrome y Safari.
- [x] Revisar las rutas principales solo con teclado y confirmar foco visible y orden lógico.
- [x] Realizar una comprobación básica con lector de pantalla en kiosco, ER, triaje y analíticas.
- [x] Verificar zoom al 200% sin pérdida de contenido o funcionalidad.
- [x] Revisar 320, 375, 768 y 1024 px sin overflow documental ni acciones inaccesibles.
- [x] Abrir manualmente PDF y CSV de snapshot e histórico en español e inglés.
- [x] Confirmar que los cuatro tipos de archivo indican datos sintéticos, fuente y rango correctos.
- [x] Registrar fecha, navegador, plataforma, resultado e incidencias de la revisión.

### F4.3 - Documentación final

- [x] Actualizar README para distinguir snapshot actual, fixtures históricos y reportes reales.
- [x] Documentar que PDF y CSV se generan localmente y no se cargan a un servidor.
- [x] Documentar que la programación de reportes continúa simulada.
- [x] Explicar qué datos contiene cada formato y cómo se identifica su procedencia.
- [x] Documentar que `localStorage` no conserva fixtures históricos ni archivos generados.
- [x] Mantener Node mínimo, `packageManager`, README y CI alineados.
- [x] Actualizar la trazabilidad de `task.md` después de cerrar Fases 3 y 4.
- [x] Confirmar que no quedan afirmaciones obsoletas sobre voz, analíticas o reportes.

### F4.4 - Cierre integral

- [x] Ejecutar `npm ci` en un entorno limpio.
- [x] Ejecutar `npm run lint`.
- [x] Ejecutar `npm run check`.
- [x] Ejecutar `npx tsc --noEmit`.
- [x] Ejecutar `npm test`.
- [x] Ejecutar `npm run build`.
- [x] Ejecutar `npm run test:e2e`.
- [x] Ejecutar `npm audit` sin vulnerabilidades conocidas.
- [x] Confirmar que no hay solicitudes clínicas, cargas de reportes ni persistencia nueva.
- [x] Confirmar que todas las casillas se cerraron con evidencia automática o manual.

## Orden de ejecución vigente

1. Reconciliar los requisitos históricos diferidos de F3.0.
2. Definir contratos y procedencia analítica.
3. Crear y validar fixtures históricos.
4. Implementar selectores de snapshot e histórico.
5. Conectar `/admin` y completar sus gráficas accesibles.
6. Crear el modelo común de reportes.
7. Implementar CSV y PDF.
8. Integrar el centro de reportes.
9. Completar pruebas unitarias, de componente y E2E.
10. Revisar Biome y configuración.
11. Ejecutar revisión manual.
12. Actualizar documentación y cerrar la entrega.

## Historial de fases cerradas

### Fase 0 - Demo segura y bilingüe

- [x] Implementar infraestructura i18n aislada para español e inglés, selector y formatos regionales.
- [x] Etiquetar el entorno, pacientes, métricas, alertas y acciones como demo sintética.
- [x] Eliminar afirmaciones de datos vivos, IA real, monitorización, integración y envíos clínicos.
- [x] Crear confirmaciones y feedback seguros para las simulaciones locales.
- [x] Unificar el caso principal, códigos de dominio y fixtures visibles.
- [x] Verificar rutas principales, persistencia del idioma, hidratación SSR y ausencia de solicitudes clínicas.

### Fase 1 - Kiosco y datos compartidos

- [x] Implementar formulario por pasos con React Hook Form y Zod.
- [x] Conservar el borrador al navegar o cambiar idioma y descartarlo al recargar, cancelar o finalizar.
- [x] Implementar texto, síntomas, dolor 0-10 y captura de voz opcional segura.
- [x] Añadir consentimiento, aviso de procesamiento externo, permisos, fallbacks y limpieza de voz.
- [x] Crear modelo de dominio, fixtures centralizados y repositorio local versionado.
- [x] Persistir únicamente escenarios sintéticos permitidos y restaurar el estado inicial.
- [x] Integrar el kiosco con pacientes sintéticos del ER sin persistir datos identificables libres.
- [x] Verificar validación, privacidad, almacenamiento, idioma, accesibilidad y flujo bilingüe kiosco-ER.

### Fase 2 - ER y triaje por paciente

- [x] Parametrizar triaje por identificador y cargar el paciente compartido.
- [x] Ordenar pacientes por ESI, deterioro y espera.
- [x] Implementar búsqueda y filtros ER sobre la fuente compartida.
- [x] Abrir triaje desde la tabla y registrar decisiones locales de ESI y alertas.
- [x] Derivar KPIs y alertas ER desde pacientes sintéticos compartidos.
- [x] Añadir estados de carga, vacío, error y datos desactualizados.

### Calidad transversal completada

- [x] Configurar CI para lint, check, TypeScript, pruebas, build, accesibilidad y responsive.
- [x] Añadir pruebas unitarias de modelos, persistencia, validación, idioma, formatos y KPIs existentes.
- [x] Añadir pruebas de componentes para kiosco, idioma, voz y simulaciones.
- [x] Añadir E2E bilingües del flujo kiosco, ER y triaje.
- [x] Añadir comprobaciones automatizadas de Axe y responsive en rutas principales.
