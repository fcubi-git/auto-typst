# Auto Typst · Plan de mejoras

[v0.53 · Brújula despistada 🧭🙃](https://auto-typst.perkycaramel32.chatgpt.site/) · **37 de 43 propuestas completadas (86 %)**. Se han completado 23 de las 29 mejoras originales y se suman 12 tareas de mantenimiento y dos mejoras de contexto y consumo. El porcentaje cuenta propuestas sin ponderarlas por esfuerzo. La siguiente fase es F.

| Fase | Objetivo | Propuestas | Avance |
|---|---|---|---|
| A | Corregir deficiencias actuales | 06B, 15M, 17B, 28M | ✅ 4/4 · v42 |
| B | Modernización visual general | 04A, 01M, 02M, 03B, 05M | ✅ 5/5 · v43–44 |
| C | Explorador y navegación | 07M, 08M, 09B, 10M, 11M, 12B | ✅ 6/6 · v0.45–0.46 |
| D | Vista previa | 20B, 22M, 21M, 19A | ✅ 4/4 · v0.47–0.48 |
| D.5 | Simplificación y pruebas | 30B–41B | ✅ 12/12 · v0.49 |
| E.1 | Contexto y consumo de IA | 24B, 42B, 43M | ✅ 3/3 · v0.50–0.51 |
| E.2 | Chat e integración con Monaco | 23M, 25M, 26A | ✅ 3/3 · v0.52 |
| F | Edición inteligente | 13A, 14A, 16A, 18M | ☐ 0/4 |
| G | Gestión avanzada | 27A, 29M | ☐ 0/2 |

| Hecho | Propuesta | Dificultad | Prioridad |
|---|---|---|---|
| ✅ | **01M.** Rediseño visual inspirado en Overleaf y VS Code | Media | 🔴 Alta |
| ✅ | **02M.** Cinta de edición agrupada y adaptable | Media | 🔴 Alta |
| ✅ | **03B.** Encabezados homogéneos en los cuatro paneles | Baja | 🔴 Alta |
| ✅ | **04A.** Sistema de componentes visuales. Evaluar Web Awesome | Alta | 🟡 Media |
| ✅ | **05M.** Adaptación de controles al ancho de cada panel | Media | 🔴 Alta |
| ✅ | **06B.** Menú contextual completo. Renombrar, mover, duplicar, eliminar | Baja | 🔴 Alta |
| ✅ | **07M.** Árbol de directorios profesional | Media | 🔴 Alta |
| ✅ | **08M.** Esquema navegable del documento como en Overleaf | Media | 🔴 Alta |
| ✅ | **09B.** Identificación y elección del documento principal | Baja | 🟡 Media |
| ✅ | **10M.** Vista previa de imágenes y recursos del proyecto | Media | 🟡 Media |
| ✅ | **11M.** Pestañas completas. Cerrar, ordenar y recuperar | Media | 🔴 Alta |
| ✅ | **12B.** Migas de pan con la ruta del archivo activo | Baja | 🟡 Media |
| ☐ | **13A.** Autocompletado específico de Typst en Monaco | Alta | 🟡 Media |
| ☐ | **14A.** Ayuda contextual sobre funciones de Typst | Alta | 🟡 Media |
| ✅ | **15M.** Diccionario independiente por archivo y selección automática | Media | 🔴 Alta |
| ☐ | **16A.** Corrección multilingüe dentro de un mismo archivo | Alta | 🟡 Media |
| ✅ | **17B.** Separar errores, advertencias, ortografía e historial IA | Baja | 🔴 Alta |
| ☐ | **18M.** Menú contextual de sugerencias ortográficas y excepciones | Media | 🟡 Media |
| ✅ | **19A.** Sincronización bidireccional entre código y vista previa | Alta | 🔴 Alta |
| ✅ | **20B.** Barra compacta de navegación, páginas y ampliación | Baja | 🟡 Media |
| ✅ | **21M.** Miniaturas navegables de páginas | Media | 🟢 Baja |
| ✅ | **22M.** Conservar posición de lectura y ampliación por documento | Media | 🔴 Alta |
| ✅ | **23M.** Modernización del asistente conversacional | Media | 🔴 Alta |
| ✅ | **24B.** Alcance de los cambios, selección y aviso de contexto enviado | Baja | 🔴 Alta |
| ✅ | **25M.** Acciones de IA desde el menú contextual del editor | Media | 🟡 Media |
| ✅ | **26A.** Propuestas de IA integradas visualmente en Monaco | Alta | 🟡 Media |
| ☐ | **27A.** Pantalla de gestión de proyectos inspirada en Overleaf | Alta | 🟡 Media |
| ✅ | **28M.** Estados inequívocos de guardado local y GitHub | Media | 🔴 Alta |
| ☐ | **29M.** Paleta de comandos mediante Ctrl+Mayús+P | Media | 🟢 Baja |

## Fase E.1 · Contexto y consumo

| Hecho | Propuesta | Resultado |
|---|---|---|
| ✅ | 24B. Alcance de las modificaciones | Una selección bloquea el alcance. La IA sigue leyendo los textos del proyecto en el chat ordinario. |
| ✅ | 42B. Orden estable del contexto | Referencias ordenadas por ruta y archivo activo al final de los archivos Typst. El historial y la pregunta van después del documento. |
| ✅ | 43M. Consumo en Avanzado | Tokens comunicados por el proveedor en la última petición y proporción de entrada reutilizada cuando se conoce. |

## Fase D.5 · Simplificación

| Hecho | Propuesta | Resultado |
|---|---|---|
| ✅ | 30B. ESLint y Prettier | Scripts de análisis, formato y comprobación |
| ✅ | 31B. Revisar duplicación y código obsoleto | Inventario con jscpd, limpieza de selectores y acciones intermedias del árbol |
| ✅ | 32M. Estado del proyecto | Archivo activo, principal, carpeta y vista en project-state.js |
| ✅ | 33M. Separar el explorador de Monaco | El árbol recibe acciones y datos del proyecto |
| ✅ | 34M. Evaluar Wunderbaum | Prototipo aislado. Se conserva la implementación nativa |
| ✅ | 35M. Centralizar validación | Rutas y altas por lotes en la capa de archivos |
| ✅ | 36M. Dividir arranque y editor | Apariencia, explorador y diálogos de proyecto separados |
| ✅ | 37M. Modularizar CSS | Hojas por área con orden de carga explícito |
| ✅ | 38A. Separar responsabilidades de IA | Transporte, ajustes, historial, propuestas y aplicación de cambios |
| ✅ | 39M. Incorporar JSDoc | Comprobación estricta inicial en los módulos indicados en jsconfig.json |
| ✅ | 40M. Ampliar regresiones | Estado, rutas, hilos, cambios ambiguos, reenvíos y navegación |
| ✅ | 41B. Documentar la arquitectura | [Guía y decisiones](ARQUITECTURA.md) |

## Alcance de la fase D

Un clic en una imagen, figura o gráfico selecciona el bloque de origen. En una fórmula selecciona el contenido entre los signos de dólar. Si varios elementos están dentro de una figura, se selecciona la figura completa. El doble clic sobre el texto sigue las inclusiones literales y puede ser aproximado con palabras repetidas o contenido generado. Las preferencias de lectura se guardan en el navegador por proyecto y documento.

La evaluación de Typst 0.15 y la guía de typst-skills siguen aplazadas por separado. Véase [RETOMAR.md](RETOMAR.md).
