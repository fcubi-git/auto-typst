# AGENTS.md — Especificación y Flujo Agéntico: Typst Studio (Local-First)

## 1. Objetivo y Restricciones Arquitectónicas (Innegociables)
Construir una Single Page Application (SPA) 100 % cliente en **Vite + Vanilla JavaScript (ESM)** —sin backend, sin Git y sin proxies CORS— para edición, compilación y asistencia opcional con IA sobre proyectos multi-carpeta de **Typst 0.12/0.13+**.

1. **Almacenamiento OPFS + VFS Síncrono:**
   - Persistencia real en el navegador mediante *Origin Private File System* (`navigator.storage.getDirectory()`).
   - Capa de caché en memoria (`Map<string, Uint8Array>`) sincronizada bidireccionalmente con OPFS para alimentar de forma síncrona al compilador WASM.
   - Soporte de árbol multi-carpeta (`.typ`, `.svg`, `.png`, `.jpg`) e importación/exportación completa en `.zip` mediante `jszip`.

2. **Compilador y Linter WASM Desacoplado:**
   - Motor `@myriaddreamin/typst.ts`.
   - Compila proyectos multi-archivo en memoria a **SVG** (vista previa) y **PDF** (exportación).
   - Extrae diagnósticos estructurados (`errors` y `warnings` con ruta de archivo, línea, columna y mensaje) de forma totalmente independiente a la IA.

3. **Editor Monaco (`monaco-editor`):**
   - Árbol de directorios lateral, pestañas múltiples, resaltado de sintaxis básico para Typst y subrayado de diagnósticos (`monaco.editor.setModelMarkers`) con namespaces separados (`'typst'` vs `'spellcheck'`).

4. **Corrector Ortográfico Local sin IA:**
   - *Web Worker* dedicado (`nspell`) cargando diccionarios Hunspell (`.aff` / `.dic`) bajo demanda (`ES-ES`, `EN-GB`, `CA-ES`, `Off`) seleccionados desde la barra de estado inferior.
   - Tokenizer previo que excluye comentarios (`//`, `/* */`), código Typst (`#set`, `#let`, `#import`, `#include`), etiquetas (`@ref`) y ecuaciones (`$ ... $`), revisando solo texto en modo *markup*.

5. **Interfaz CSS Grid Colapsable:**
   - 4 columnas redimensionables mediante divisores arrastrables: **Árbol de archivos**, **Editor Monaco + Panel inferior de problemas**, **Vista previa SVG** (zoom, paginación y atajo `Ctrl+\` para ocultar y pausar renderizado) y **Panel de Chat IA**.
   - Barra de estado inferior con contadores de errores/advertencias, tiempo de compilación, versión WASM, posición del cursor, conteo de palabras, selector de diccionario y estado BYOK.

6. **Cliente IA BYOK Opcional (Sin Servidor):**
   - La app arranca y opera al 100 % **sin API Key** (el panel de chat permanece deshabilitado).
   - Al guardar una API Key en `localStorage` (soporte para API REST de Gemini y endpoints compatibles con OpenAI), se habilitan dos modos agénticos:
     - **Modo Global:** Lee/escribe archivos en el proyecto y ejecuta un bucle silencioso de verificación con `typst.ts` (máx. 3 reintentos) antes de confirmar cambios.
     - **Modo Selección (`Context Pill`):** Al seleccionar texto en Monaco (`onDidChangeCursorSelection`), aparece una etiqueta visual sobre el *prompt* (`✂️ archivo (líneas X-Y)`). Al enviar, modifica únicamente ese rango aportando contexto circundante de solo lectura, valida el documento ensamblado en memoria con `typst.ts` y aplica el parche con `editor.executeEdits()` preservando la pila `Ctrl+Z`.

---

## 2. Estructura de Archivos del Proyecto

```text
typst-local-studio/
├── AGENTS.md                   # Este archivo de especificación y control
├── package.json
├── vite.config.js              # Configuración de Workers (Monaco/Hunspell) y WASM
├── index.html                  # Layout CSS Grid + Topbar + Status Bar
├── public/
│   └── dicts/                  # Diccionarios Hunspell (.aff / .dic) ligeros
└── src/
    ├── main.js                 # Orquestador de UI, toggles, divisores y estado global
    ├── styles.css              # Variables CSS Grid, temas y estados colapsados
    ├── fs/
    │   ├── opfs-manager.js     # Lectura/escritura recursiva OPFS <-> Caché RAM
    │   └── zip-io.js           # Importar/Exportar árbol completo con JSZip
    ├── compiler/
    │   └── typst-engine.js     # Inicialización typst.ts, VFS, SVG/PDF y diagnósticos
    ├── editor/
    │   ├── monaco-setup.js     # Configuración Workers, gramática Typst y marcadores
    │   └── selection-bridge.js # Sincronización selección Monaco <-> Context Pill
    ├── spellcheck/
    │   └── hunspell.worker.js  # Worker con nspell + filtrado de sintaxis Typst
    └── ai/
        └── byok-agent.js       # Cliente fetch BYOK + bucle de autocompilación
```

---

## 3. Protocolo de Ejecución por Fases (Pruebas de Humo Obligatorias)

**Regla estricta:** No generes toda la aplicación en una sola iteración. Ejecuta las **4 fases** secuencialmente. Al finalizar cada fase, verifica que `npm run dev` / `npm run build` compila sin errores y valida los criterios de aceptación antes de continuar.

### Fase 0: Scaffolding y Configuración de Vite
- **Tareas:**
  - Inicializar proyecto Vite (`vanilla`).
  - Instalar dependencias: `monaco-editor`, `@myriaddreamin/typst.ts`, `jszip`, `nspell`.
  - Configurar `vite.config.js` para servir correctamente los *Web Workers* de Monaco y los binarios `.wasm` de `typst.ts` (evitando errores de MIME type o `optimizeDeps` sobre WASM).
- **Criterio de aceptación:** `npm run build` termina con código `0` y el servidor local arranca limpio.

### Fase 1: Prueba de Humo 1 — Motor `typst.ts` + VFS Multi-archivo
- **Tareas:**
  - Implementar `src/compiler/typst-engine.js` con acceso a archivos en memoria (`MemoryAccessModel`).
  - Crear un proyecto semilla de prueba con 2 carpetas:
    - `main.typ` (con `#include "capitulos/tema1.typ"` y ecuación `$ Z_L = j omega L $`).
    - `capitulos/tema1.typ` (contenido válido + botón de prueba en UI que inyecte `\textbf{error}` para forzar fallo).
  - Conectar el resultado al panel de vista previa SVG y al panel inferior de problemas.
- **Criterio de aceptación:**
  1. El SVG se renderiza en el panel derecho en menos de 500 ms.
  2. Al inyectar el error, se captura el diagnóstico estructurado (`capitulos/tema1.typ`, línea y mensaje) y aparece en el panel inferior sin requerir API Key.

### Fase 2: Prueba de Humo 2 — Persistencia OPFS + Caché Síncrona + ZIP
- **Tareas:**
  - Implementar `src/fs/opfs-manager.js` y `src/fs/zip-io.js`.
  - Al arrancar la app, comprobar si OPFS tiene archivos: si está vacío, volcar el proyecto semilla; si tiene datos, hidratar la caché en memoria (`Map<string, Uint8Array>`) antes de compilar.
  - Conectar los botones **Importar ZIP**, **Exportar ZIP** y **Exportar PDF** de la barra superior.
- **Criterio de aceptación:** Modificar un archivo, recargar el navegador (`F5`) y comprobar que los cambios persisten desde OPFS y compilan automáticamente. Verificar que el ZIP descargado conserva la jerarquía de carpetas.

### Fase 3: Prueba de Humo 3 — Monaco Editor + Hunspell Worker + Layout Colapsable
- **Tareas:**
  - Implementar `src/editor/monaco-setup.js` con soporte de pestañas, apertura de archivos desde el árbol lateral y subrayado de diagnósticos (`setModelMarkers`).
  - Implementar `src/spellcheck/hunspell.worker.js` conectado al selector de idioma de la barra inferior (`ES-ES`, `EN-GB`, `CA-ES`, `Off`), pintando advertencias ortográficas en azul (`MarkerSeverity.Info`) sin sobreescribir los errores rojos de Typst.
  - Activar todos los toggles de paneles (`Ctrl+\` oculta vista previa y pausa renderizado SVG) y el redimensionamiento mediante divisores.
- **Criterio de aceptación:** Coexistencia simultánea de errores de compilación (rojo) y faltas ortográficas (azul) en Monaco; clic en un problema salta a la línea exacta; ocultar la vista previa detiene la generación SVG.

### Fase 4: Cliente IA BYOK Opcional + Etiqueta de Selección (`Context Pill`)
- **Tareas:**
  - Implementar `src/editor/selection-bridge.js` y `src/ai/byok-agent.js`.
  - Mantener el chat bloqueado por defecto hasta introducir una API Key en `localStorage`.
  - Mostrar `#selection-badge` encima del `<textarea>` cuando exista una selección activa en Monaco.
  - Implementar el flujo de parcheo parcial: enviar selección + 15 líneas de contexto anterior/posterior (solo lectura), ensamblar en memoria, validar con `typst-engine.js` (bucle de autocorrección si falla) y aplicar con `editor.executeEdits()`.
- **Criterio de aceptación:**
  1. Sin API Key, la app opera sin errores ni peticiones externas.
  2. Con API Key, seleccionar un párrafo y pedir una reformulación sustituye únicamente ese rango tras validar que compila, permitiendo deshacer con un solo `Ctrl+Z`.

---

## 4. Convenciones de Código para el Agente
- **JavaScript moderno (ES2022+):** Modular, sin frameworks pesados (React/Vue innecesarios; manipulación directa y limpia del DOM).
- **Gestión de errores explícita:** Nunca silenciar excepciones de compilación WASM ni de lectura OPFS; volcar siempre el detalle técnico en el panel de problemas o en la barra de estado.
- **Sin dependencias ocultas:** Cualquier recurso estático (diccionarios `.aff`/`.dic`, trabajadores) debe resolverse mediante rutas relativas compatibles con `vite build`.