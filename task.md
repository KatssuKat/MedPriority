# Catálogo histórico de requisitos

Este documento conserva los requisitos originales de la demo. No utiliza casillas de ejecución: la disposición indica si cada requisito fue aceptado, sustituido, reducido, descartado o continúa abierto. `phase-tasks.md` es la única fuente del trabajo vigente.

Una fase cerrada no implica cumplimiento literal cuando una decisión posterior sustituyó el alcance. Esas excepciones se documentan explícitamente.

## Disposiciones

| Disposición | Significado |
|---|---|
| Aceptado | Implementado según el alcance vigente. |
| Aceptado con cambios | Implementado con una decisión posterior documentada. |
| Parcial | Solo se cumplieron algunos criterios. |
| Sustituido | Reemplazado por una decisión de seguridad o producto. |
| Abierto | Continúa como trabajo ejecutable en `phase-tasks.md`. |
| Fuera de alcance | No se implementará en esta demo. |

## Trazabilidad

| Requisitos históricos | Fase | Disposición actual | Excepciones o trabajo vigente |
|---|---|---|---|
| Alcance de la demo (`SCOPE`) | Fase 0 | Aceptado | Ninguna. |
| Seguridad y transparencia (`SAFE`) | Fase 0 | Aceptado | Ninguna. |
| Internacionalización (`I18N`) | Fases 0, 1 y 3 | Aceptado | Analíticas y reportes están localizados en español e inglés. |
| Kiosco (`KIOSK`) | Fases 1 y 3 | Aceptado con cambios | El borrador no persiste al recargar por el contrato de privacidad. |
| Datos compartidos (`DATA`) | Fases 1, 2 y 3 | Aceptado con cambios | Snapshot e históricos tienen contratos separados para no inferir historia desde el estado actual. |
| Tablero ER (`ER`) | Fases 2 y 3 | Aceptado con cambios | Alta reducida a escenario predefinido sin campos libres. |
| Triaje (`TRIAGE`) | Fases 2 y 3 | Aceptado | Procedencia, antigüedad, actor y razonamiento son explícitamente sintéticos. |
| Analíticas y reportes (`ANALYTICS`) | Fase 3 | Aceptado con cambios | PDF/CSV son reales; se retiró "View all" y solo la programación permanece simulada. |
| Navegación y experiencia (`UX`) | Fase 3 | Aceptado | La búsqueda funcional pertenece al tablero ER; se retiró el control global inerte. |
| Accesibilidad (`A11Y`) | Fases 3 y 4 | Aceptado | Automatización y revisión manual final completadas sin incidencias abiertas. |
| Calidad y documentación (`QA`) | Fase 4 | Aceptado | Suite integral, audit de dependencias, documentación y revisión manual completados. |

## Decisiones posteriores

- La persistencia del wizard tras recargar fue sustituida por un contrato de privacidad: el borrador se conserva al navegar o cambiar idioma, pero se elimina al recargar, cancelar, completar o abandonar.
- El borrador identificable del kiosco es efímero. Solo síntomas codificados y dolor pasan al escenario sintético persistible.
- El alta manual de pacientes se redujo a la creación de escenarios sintéticos predefinidos, sin entrada clínica o identificable.
- Las analíticas distinguen `currentSnapshot` de `historicalFixture`. El snapshot nunca se utiliza para inferir llegadas, altas, series, tendencias o comparaciones históricas.
- Los períodos históricos proceden de fixtures sintéticos inmutables y versionados, no del reloj del equipo ni de acciones clínicas reales.
- Los reportes PDF y CSV se generan localmente. La programación de reportes continúa siendo una simulación.
- Autenticación hospitalaria, PHI, FHIR/HL7, IA clínica real, monitorización real, alertas reales y uso en producción permanecen fuera de alcance.

## Requisitos originales

### Mantenimiento inicial

- **META-01 — Migrar lint y formato a BiomeJS:** reemplazar ESLint y Prettier por BiomeJS, mantener las reglas recomendadas y el formato existente, revisar que no haya cambios funcionales y validar con `npm run lint`, `npm run check` y `npm run build`.
- **META-02 — Eliminar el acceso "My patients":** retirar el enlace de la página de inicio.

### Alcance de la demo

- **SCOPE-01 — Definir límites de la demo:** documentar que no usa datos reales, no es apta para uso clínico, no envía alertas ni integra sistemas hospitalarios.
- **SCOPE-02 — Usar exclusivamente datos sintéticos:** identificar fixtures, pacientes, métricas y reportes como sintéticos en código y en interfaz.
- **SCOPE-03 — Excluir explícitamente producción clínica:** dejar fuera del alcance autenticación hospitalaria, PHI, integración FHIR/HL7, IA clínica real, monitorización real y alertas de emergencia reales.

### Seguridad y transparencia

- **SAFE-01 — Etiquetar el entorno como demo:** mostrar un aviso persistente de "Demo · Datos sintéticos · No usar para atención clínica" en las vistas de personal y del kiosco.
- **SAFE-02 — Eliminar afirmaciones operativas falsas:** sustituir textos como "Live", "System operational", "auto-refresh", "sent to nurse" y métricas de IA no verificadas por estados de demostración claros.
- **SAFE-03 — Señalizar las acciones simuladas:** etiquetar como simulados los controles de emergencia, validación de prioridad, aceptación/override ESI, reconocimiento de alertas y escalamiento clínico.
- **SAFE-04 — Añadir feedback seguro a acciones simuladas:** mostrar éxito, error o cancelación de la simulación, sin implicar que se notificó a personal real.
- **SAFE-05 — Revisar terminología de emergencia:** sustituir "Code Blue" por una simulación no ambigua o exigir confirmación contextual, dejando claro que no activa ningún protocolo.
- **SAFE-06 — Corregir consistencia clínica de los fixtures:** unificar ESI, alergias, ubicación, estado, signos vitales, contadores y prioridades de cada paciente en todas las pantallas.

### Internacionalización bilingüe

- **I18N-01 — Incorporar infraestructura i18n:** añadir `i18next` y `react-i18next`, con español e inglés como idiomas soportados.
- **I18N-02 — Crear catálogos de traducción por dominio:** separar textos en `common`, `kiosk`, `triage`, `er`, `admin` y `validation` para ambos idiomas.
- **I18N-03 — Eliminar textos visibles hardcodeados:** mover textos de UI, errores, etiquetas, alertas, títulos, tooltips y estados a los catálogos de traducción.
- **I18N-04 — Definir códigos de dominio independientes del idioma:** representar síntomas, estados, zonas, niveles ESI y acciones mediante códigos estables, no textos traducidos.
- **I18N-05 — Añadir selector de idioma:** permitir cambiar entre español e inglés desde el kiosco y desde la aplicación del personal.
- **I18N-06 — Detectar y persistir idioma:** usar el idioma del navegador como valor inicial, guardar la preferencia y conservarla al recargar.
- **I18N-07 — Conservar el formulario al cambiar idioma:** asegurar que el cambio de idioma no borre ni altere datos introducidos.
- **I18N-08 — Localizar formatos regionales:** formatear fechas, horas, números y porcentajes con `Intl` según el idioma activo.
- **I18N-09 — Actualizar idioma del documento y accesibilidad:** cambiar dinámicamente `lang` en HTML y traducir nombres accesibles, anuncios y mensajes de error.
- **I18N-10 — Configurar lectura y reconocimiento de voz por idioma:** seleccionar voces y reconocimiento compatibles con español o inglés, con fallback si el navegador no los soporta.

### Kiosco funcional bilingüe

- **KIOSK-01 — Modelar el registro del kiosco:** definir datos de identidad, contacto, motivo, síntomas, dolor, idioma preferido y estado del registro.
- **KIOSK-02 — Implementar formulario validado:** usar React Hook Form y Zod para datos de identidad, fecha de nacimiento, teléfono, motivo de consulta y síntomas.
- **KIOSK-03 — Validar por paso:** impedir avanzar cuando falten datos requeridos e informar los errores en el idioma activo.
- **KIOSK-04 — Persistir el estado del wizard:** mantener los datos al avanzar, retroceder, cambiar idioma y recargar la página. Este requisito fue sustituido por el contrato de privacidad descrito anteriormente.
- **KIOSK-05 — Añadir atributos de formulario adecuados:** usar `name`, tipos de entrada, `autocomplete`, `inputMode`, labels visibles y ayudas accesibles.
- **KIOSK-06 — Implementar síntomas comunes:** permitir seleccionar y deseleccionar síntomas mediante códigos compartidos y mostrar su traducción correspondiente.
- **KIOSK-07 — Corregir escala de dolor:** iniciar sin valor, expresar correctamente 0 como "Sin dolor" / "No pain" y usar un control accesible para los valores 0 a 10.
- **KIOSK-08 — Implementar entrada escrita de síntomas:** conservar el texto original del paciente, sin traducirlo automáticamente como equivalencia clínica.
- **KIOSK-09 — Implementar entrada por voz opcional:** solicitar permiso explícito, iniciar/detener captura, permitir revisar la transcripción y comunicar errores o incompatibilidad.
- **KIOSK-10 — Implementar lectura en voz alta:** ofrecer iniciar, pausar y detener, usando la voz del idioma elegido y sin prometer funcionalidad no disponible.
- **KIOSK-11 — Implementar accesibilidad del kiosco:** añadir ajustes de texto/contraste si se ofrecen, foco claro, navegación por teclado, anuncios de paso y soporte de movimiento reducido.
- **KIOSK-12 — Simular el botón de emergencia de forma segura:** mostrar instrucciones bilingües para avisar al personal y una confirmación inequívoca de que no se envió alerta real.
- **KIOSK-13 — Crear confirmación dinámica:** mostrar solo los datos introducidos, junto con prioridad, posición y espera explícitamente simuladas.
- **KIOSK-14 — Finalizar y limpiar sesión:** incluir acciones para completar el registro de demostración, iniciar un nuevo registro y borrar datos del kiosco tras finalizar.
- **KIOSK-15 — Adaptar kiosco a móvil y tablet:** revisar cabecera, campos, escala de dolor, resumen y acciones en 320, 375, 768 y 1024 px.

### Datos sintéticos compartidos

- **DATA-01 — Crear modelo de dominio de la demo:** definir tipos para paciente, episodio, síntomas, observaciones, clasificación ESI, alerta, decisión y ubicación.
- **DATA-02 — Centralizar fixtures sintéticos:** eliminar los arrays y textos clínicos duplicados de las rutas y reunirlos en una fuente común.
- **DATA-03 — Crear repositorio local de datos:** encapsular lectura, alta, actualización, filtros y reinicio de datos para que las rutas no dependan de arrays internos.
- **DATA-04 — Persistir la demo en almacenamiento local:** guardar pacientes y decisiones sintéticas en `localStorage` con opción de restaurar el estado inicial.
- **DATA-05 — Derivar métricas desde los datos compartidos:** calcular pacientes, críticos, espera, ocupación y distribución ESI, sin números manuales contradictorios.
- **DATA-06 — Registrar acciones de demostración:** guardar con hora y resultado los cambios de ESI, alertas reconocidas y acciones simuladas.

### Tablero de emergencias

- **ER-01 — Ordenar realmente por acuidad:** ordenar por ESI ascendente, deterioro y tiempo de espera, y mostrar el criterio activo.
- **ER-02 — Implementar filtro de zona:** filtrar los pacientes de la fuente común y reflejar el resultado en KPIs y tabla.
- **ER-03 — Implementar búsqueda de pacientes:** buscar por nombre, MRN y box, con estado vacío claro.
- **ER-04 — Implementar alta de paciente de demostración:** permitir crear un paciente sintético y añadirlo al tablero. El alcance vigente crea un escenario predefinido sin entrada clínica libre.
- **ER-05 — Hacer funcional la apertura de pacientes:** navegar desde cada fila a la vista de triaje del paciente correspondiente.
- **ER-06 — Derivar alertas críticas:** construir el banner desde los pacientes críticos y permitir reconocer una alerta simulada con fecha y usuario de demo.
- **ER-07 — Añadir estados de datos:** cubrir carga, lista vacía, error, desconexión simulada y datos desactualizados.
- **ER-08 — Adaptar la tabla a móvil:** usar desplazamiento horizontal seguro o tarjetas, manteniendo ESI, paciente, estado y espera visibles.
- **ER-09 — Añadir semántica accesible a la tabla:** incluir caption, encabezados con `scope`, acciones con nombres únicos y foco visible.

### Triaje por paciente

- **TRIAGE-01 — Parametrizar la ruta de triaje:** usar un identificador de paciente, por ejemplo `/triage/$patientId`, en lugar de mostrar un caso fijo.
- **TRIAGE-02 — Cargar datos del repositorio local:** mostrar el paciente seleccionado, su episodio y sus datos sintéticos compartidos.
- **TRIAGE-03 — Destacar alergias y riesgos:** presentar alergias, queja principal y factores de riesgo con jerarquía visual y texto accesible.
- **TRIAGE-04 — Identificar datos simulados y su antigüedad:** etiquetar signos vitales, ECG y recomendaciones como demo, incluyendo fuente y marca temporal sintéticas.
- **TRIAGE-05 — Implementar aceptación de ESI simulada:** permitir aceptar una recomendación y registrar la decisión en el repositorio local.
- **TRIAGE-06 — Implementar override de ESI simulado:** permitir cambiar el nivel y exigir un motivo, registrando la decisión y hora.
- **TRIAGE-07 — Implementar panel de razonamiento:** mostrar explicación, datos de entrada, limitaciones y el carácter simulado de la recomendación.
- **TRIAGE-08 — Implementar escalamiento simulado:** usar confirmación y feedback para alertas, sin activar protocolos reales.
- **TRIAGE-09 — Añadir historial local de decisiones:** presentar cambios de nivel, overrides y alertas simuladas del episodio.

### Analíticas y reportes de demostración

- **ANALYTICS-01 — Calcular analíticas desde la fuente compartida:** sustituir series y KPIs hardcodeados por datos derivados de fixtures y acciones locales.
- **ANALYTICS-02 — Implementar selector de período:** permitir cambiar el rango histórico de demostración y recalcular visualizaciones.
- **ANALYTICS-03 — Corregir tendencias:** separar dirección numérica de impacto positivo, negativo o neutro, con iconos y textos coherentes.
- **ANALYTICS-04 — Mejorar gráficas:** añadir ejes, unidades, escalas, leyendas, resumen textual y tabla equivalente accesible.
- **ANALYTICS-05 — Implementar saturación por zona:** calcular ocupación desde pacientes sintéticos y exponer valores mediante semántica de progreso.
- **ANALYTICS-06 — Implementar centro de reportes:** generar y descargar reportes de demostración con datos sintéticos y en el idioma activo.
- **ANALYTICS-07 — Hacer funcionales las acciones de reportes:** habilitar período, programación simulada, "View all" y descargas con feedback observable.

### Navegación, responsive y experiencia

- **UX-01 — Convertir AppShell en layout compartido:** evitar duplicación de navegación y facilitar contexto de idioma, datos y avisos de demo.
- **UX-02 — Implementar navegación móvil:** sustituir la sidebar fija por un drawer o menú colapsable accesible bajo 768 px.
- **UX-03 — Hacer funcional o retirar controles inertes:** resolver búsqueda global, notificaciones y cualquier botón visible sin resultado observable.
- **UX-04 — Separar visualmente modos de uso:** diferenciar kiosco de paciente y vistas del personal, sin representar permisos reales aún.
- **UX-05 — Actualizar navegación activa:** añadir `aria-current="page"` y estados visuales consistentes.
- **UX-06 — Ajustar cabeceras y acciones responsivas:** permitir wrap, apilar acciones y mantener objetivos táctiles adecuados.
- **UX-07 — Corregir metadatos de plantilla:** reemplazar contenido genérico por identidad, títulos y descripciones bilingües de MedPriority.

### Accesibilidad transversal

- **A11Y-01 — Aplicar nombres accesibles:** añadir labels, `aria-label` y texto contextual a búsqueda, iconos, filtros, descargas y acciones de pacientes.
- **A11Y-02 — Normalizar foco visible:** asegurar un indicador de foco con contraste suficiente para todos los controles.
- **A11Y-03 — Mejorar semántica de estados y alertas:** usar regiones de estado, `role="alert"` y `aria-live` de forma controlada.
- **A11Y-04 — Exponer selecciones y progreso:** usar radios, sliders, `aria-pressed`, grupos semánticos y texto de paso actual según corresponda.
- **A11Y-05 — Añadir enlace para saltar al contenido:** permitir omitir navegación repetitiva por teclado.
- **A11Y-06 — Corregir contraste clínico:** verificar contraste AA, añadir texto/iconos y no depender solo del color para urgencia o estado.
- **A11Y-07 — Respetar movimiento reducido:** detener o simplificar ECG, pulsos y animaciones con `prefers-reduced-motion`.
- **A11Y-08 — Hacer gráficas accesibles:** añadir títulos, descripciones, resúmenes y tablas alternativas; marcar como decorativos los SVG sin significado.
- **A11Y-09 — Verificar objetivos táctiles:** asegurar dimensiones y separación suficientes para acciones táctiles, en especial en el kiosco.

### Calidad, pruebas y documentación

- **QA-01 — Añadir pruebas unitarias:** cubrir modelos, validaciones, traducciones, escala de dolor, ordenamiento ESI, filtros y cálculos de KPI.
- **QA-02 — Añadir pruebas de componentes:** verificar wizard del kiosco, cambio de idioma, preservación de datos, errores y reinicio de sesión.
- **QA-03 — Añadir pruebas E2E:** recorrer el kiosco en español e inglés, crear paciente, verlo en ER y abrir su triaje.
- **QA-04 — Añadir pruebas de accesibilidad:** ejecutar comprobaciones automáticas y revisión manual de teclado, foco, lector de pantalla y zoom al 200%.
- **QA-05 — Añadir pruebas visuales responsivas:** revisar las rutas principales en 320, 375, 768 y 1024 px.
- **QA-06 — Crear integración continua:** ejecutar `npm run lint`, `npm run check`, `tsc --noEmit`, pruebas y build en cada cambio.
- **QA-07 — Documentar requisitos de entorno:** declarar versión mínima de Node, comandos de desarrollo y comportamiento de almacenamiento local.
- **QA-08 — Actualizar README:** distinguir funciones implementadas de simulaciones y describir el flujo bilingüe de demostración.
- **QA-09 — Revisar configuración de calidad:** reactivar progresivamente reglas de Biome de accesibilidad y corrección que sean compatibles con el código final.

## Orden histórico de ejecución

1. Etiquetado seguro de demo e infraestructura bilingüe.
2. Kiosco bilingüe validado, efímero y accesible.
3. Modelo compartido, fixtures y repositorio local.
4. Integración del kiosco con el tablero ER.
5. Triaje parametrizado por paciente y decisiones simuladas.
6. Analíticas y reportes derivados de contratos explícitos.
7. Responsive, accesibilidad y navegación transversal.
8. Pruebas, CI y documentación final de la demo.
