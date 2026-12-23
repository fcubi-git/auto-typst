# Auto Typst · arquitectura desde la v0.49

La aplicación usa módulos JavaScript ESM y Vite. El navegador mantiene el proyecto local, ejecuta Monaco y compila Typst en un worker con WebAssembly. La edición y la exportación funcionan sin cuenta. GitHub y los proveedores de IA son integraciones opcionales por HTTPS directo. Las nuevas herramientas de análisis se instalan solo para desarrollo.

## Dónde intervenir

| Cambio | Módulo responsable |
|---|---|
| Arranque, coordinación del render y revisión del documento | `src/main.js` |
| Archivo activo, principal, carpeta elegida y pestañas de vista previa | `src/project-state.js` |
| Importación, copia, sustitución y recuperación de proyectos | `src/project-dialogs.js` |
| Árbol, menú contextual y ordenación | `src/explorer/tree.js` |
| Crear, subir, borrar y confirmar | `src/explorer/operations.js` |
| F2, Supr, gestos y arrastre | `src/explorer/move.js` |
| Validación de altas, reescritura de referencias, persistencia | `src/fs/paths.js`, `relocate.js` y `opfs-manager.js` |
| Editor, modelos y revisión temporal de borradores | `src/editor/monaco-setup.js` |
| Tipografía y tema de Monaco | `src/editor/appearance.js` |
| Pestañas de edición, esquema y preferencias de navegación por proyecto | `src/editor/navigation.js` |
| Vista previa y salto al código | `src/editor/preview.js`, `preview-sync.js` y `graphic-map.js` |
| Estilos generales | `src/styles.css` importa por orden de cascada las hojas de `src/styles/`. Las hojas específicas de editor se cargan después. |

## Cómo se actualiza un proyecto

1. El explorador recibe acciones y datos. Construye el menú solo al abrirlo. No importa Monaco ni escribe en OPFS.
2. Una operación de alta valida nombres y colisiones. Las subidas se preparan en memoria y se envían en un lote a `createMany`. El almacén vuelve a validar dentro de la cola de escritura. Si una escritura falla intenta retirar los archivos iniciados. No hay transacciones de sistema de archivos ante un cierre abrupto.
3. Al mover se calcula un plan con rutas anteriores, nuevas y ediciones de referencias literales. Al confirmar la escritura se actualizan preferencias de lectura, documento principal, pestañas, diccionarios y modelos. Las rutas calculadas dinámicamente en Typst quedan fuera de la reescritura.
4. El archivo editado y el que se compila pueden diferir. El selector oculto de vista previa refleja el estado para compatibilidad. El PDF y la sincronización leen el documento de vista previa a través de la función `entrypoint`. Al retirar ese archivo, la vista recupera el principal.
5. Cada revisión invalida resultados de compilación antiguos. Al revisar una propuesta se conservan los modelos originales hasta aceptar o cancelar. Un error de escritura manual no debe pasar al historial de fallos de IA.

## Asistente de IA

- `settings.js` gestiona perfiles, catálogo del modelo y diagnóstico. La persistencia y el cierre de sesión siguen en `src/session.js`. Guardar una clave no envía una petición de prueba.
- `chat.js` coordina el envío y la revisión. `controls.js` refleja el estado del formulario y `messages.js` muestra avisos, pasos y diferencias. `conversation.js` guarda hasta ocho turnos por hilo en memoria. Cada objeto File identifica un hilo independiente.
- `byok-agent.js` prepara la propuesta, solicita la compilación local y coordina las correcciones. `proposals.js` valida modificaciones y prepara documentos. `apply.js` aplica las ediciones aceptadas en Monaco con deshacer. Los documentos nuevos pasan por el almacén del proyecto.
- `ask.js` coordina progreso, cancelación y diagnóstico durante la petición. `transport.js` implementa las llamadas HTTP y la lectura de respuestas, con los módulos de Gemini y DeepSeek. `providers.js` aporta catálogos y cabeceras. Un protocolo distinto requiere adaptar también adjuntos y diagnóstico. Nunca registrar credenciales ni añadirlas al repositorio.

## Decisión sobre Wunderbaum

Se probó Wunderbaum 0.15.0 en Chromium fuera del proyecto con una raíz, un archivo, una carpeta y un capítulo. F2 abrió el editor de nombre. El prototipo no cubrió la integración completa ni midió el rendimiento con miles de archivos.

Se mantiene el árbol nativo. La biblioteca aportaría edición y arrastre, pero habría que adaptar el diálogo combinado de mover y renombrar, los menús, las restricciones de edición y el estado de carpetas. El árbol nativo usa ahora 204 líneas en un módulo independiente. No hay pruebas de ahorro neto que justifiquen migrar. Reconsiderar si se requiere virtualización, selección múltiple o navegación avanzada por teclado.

## Comprobaciones antes de publicar

Con Node 24, instalar con `npm ci`. Ejecutar `npm run lint`, `npm run typecheck`, `npm run format:check`, `npm test`, `npm run build` y `npm run test:e2e`. Playwright necesita Chromium. Para usar el binario del sistema, establecer `CHROMIUM_PATH=/usr/bin/chromium`.

ESLint analiza el JavaScript de src y Prettier revisa JS y CSS de src. El chequeo estricto de JSDoc se aplica de forma gradual según `jsconfig.json`, empezando por estado, rutas, conversación e importaciones de esos módulos. No genera código. El resto de módulos todavía no tiene cobertura estricta.

La búsqueda inicial con jscpd señaló dos coincidencias en `icons.js` entre la lista de importaciones y el registro de iconos. Se mantienen los nombres explícitos para que Vite pueda excluir los iconos que no se usan. El principal ahorro procede de aislar responsabilidades y de no construir acciones invisibles por cada fila.

## Medición de D.5

Comparación con el commit `4411950`. La regla `complexity` de ESLint 10 cuenta bifurcaciones por función, incluidos cortocircuitos y accesos opcionales. Se puede inspeccionar el umbral con `npm run lint -- --rule 'complexity: [warn, 20]'`.

| Medición | v0.48 | v0.49 |
|---|---:|---:|
| Complejidad de propose | 101 | 59 |
| Complejidad de request | 87 | 29 |
| Líneas de main.js | 580 | 340 |
| Líneas de monaco-setup.js | 656 | 385 |
| Líneas de chat.js | 877 | 409 |
| Líneas JS de src según wc -l | 10.209 | 10.502 |

La separación reparte las decisiones entre funciones y añade interfaces y documentación. La cifra de cada función no mide el coste de todo el flujo. El cambio más importante del árbol es que no crea botones para ocultarlos y luego clonar sus iconos. Solo construye las acciones del elemento que recibe el clic. Quedan tres módulos por encima de la referencia orientativa de 400 líneas. El diagnóstico en connection.js y el ciclo de envío en chat.js deben mantener coordinadas la cancelación y la sesión. gallery.js contiene sobre todo ejemplos. Si esos módulos crecen, revisar los límites antes de añadir más responsabilidades.
