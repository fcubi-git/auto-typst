# Cómo retomar Auto Typst

Actualizado el 13 de diciembre de 2026. La [app pública](https://auto-typst.perkycaramel32.chatgpt.site/) corresponde al código de aplicación del commit `23b961d`. La entrega se divide entre la rama `codex/vite-typst-smoke` (fases 0 y 1) y `codex/studio` (fases 2 a 4). Comprueba el estado de los PR antes de partir de `main`. El segundo cambio se construyó sobre el primero.

## Primeros diez minutos

1. Lee [AGENTS.md](AGENTS.md). Conserva Vite, Vanilla JS ESM y el procesamiento local. Evita introducir un backend, Git dentro de la aplicación o proxies CORS.
2. Usa Node 24, ejecuta `npm ci` y luego `npm run dev`. Abre la dirección que imprime Vite. OPFS requiere HTTPS o localhost.
3. Ejecuta `npm test` y `npm run build`. En esta entrega pasaron cuatro pruebas de Node. Vite avisa del tamaño del paquete principal por Monaco. El aviso no impide generar `dist/`.
4. Instala Chromium con `npx playwright install chromium` y ejecuta `npm run test:e2e` después del build. Si ya hay Chromium del sistema, usa `CHROMIUM_PATH=/usr/bin/chromium npm run test:e2e`. Las tres pruebas de navegador pasaron en Chromium. Los proveedores de IA se simulan.
5. Para revisar el build manualmente usa `npm run preview`. No lo abras desde file://. Si Playwright espera al servidor sin arrancar, comprueba el puerto 4197 y el host. Vite llegó a escuchar en ::1 mientras la prueba consultaba 127.0.0.1. La configuración actual fija IPv4.

## Dónde intervenir

| Área | Archivos y decisiones |
| --- | --- |
| Coordinación | `src/main.js` serializa las llamadas al motor, toma una instantánea del Map y espera 250 ms tras la última edición. Con la vista oculta sigue validando sin producir SVG. |
| Compilación | `src/compiler/typst-engine.js` reinicia el compilador y monta rutas bajo /@memory/. Las posiciones del diagnóstico empiezan en cero y se convierten una vez a índices de Monaco. El formato 1 corresponde a PDF en typst.ts 0.7.0. |
| Persistencia | `src/fs/opfs-manager.js` mantiene un Map de Uint8Array y encola escrituras. El archivo active apunta a la carpeta de proyecto. Una importación escribe primero en otra carpeta y cambia el puntero al terminar. `zip-io.js` maneja datos binarios sin convertirlos a texto. |
| Editor | `src/editor/monaco-setup.js` mantiene un modelo por .typ. Los marcadores typst y spellcheck deben seguir separados. `layout.js` controla los paneles y `preview.js` usa las clases y atributos del SVG del renderer. Revisa la paginación al actualizarlo. |
| Ortografía | `src/spellcheck/` carga recursos locales bajo demanda en un worker. Vite resuelve los archivos .aff y .dic desde los paquetes dictionary-*. Las licencias están en public/licenses. |
| IA | `src/ai/chat.js` gestiona el formulario y aplica los cambios. `byok-agent.js` valida propuestas en una copia del VFS. `selection-bridge.js` captura el rango y reconstruye el documento para compilarlo sin exponer el resto al proveedor. |

## Fallos reproducidos y decisiones

- Typst acepta `\textbf{error}` en texto corriente. El botón introduce `#{ \textbf{error} }` en código. En el capítulo original el primer error debe apuntar a capitulos/tema1.typ, línea 3, columna 4. El botón solo aparece si existe ese archivo.
- La vista de la fase 1 se pregeneraba con la semilla. Al añadir OPFS se retiró esa imagen porque podía mostrar el documento equivocado. El tiempo de la barra mide compilación, no la carga inicial. No se garantiza un arranque en frío inferior a 500 ms.
- El compilador pesa unos 28 MB. Vite lo empaqueta en producción como .bin gzip de unos 11 MB. El navegador lo descomprime con DecompressionStream. No apliques Content-Encoding gzip a ese archivo por su contenido interno. En desarrollo se usa el WASM directo. Conserva las fuentes locales y assets:false para evitar descargas remotas.
- El diccionario catalán completo superó 20 segundos al expandir afijos. El worker selecciona raíces candidatas y delega su validación a nspell. Es una heurística que puede omitir formas encadenadas. El tokenizador tampoco es un parser completo de Typst. Prueba comentarios, etiquetas, ecuaciones y directivas al cambiarlo.
- El atajo Ctrl + barra invertida pausa la vista previa. Si falta la vista en pantallas estrechas, actívala en la barra superior.

## Datos, seguridad y limitaciones

- Cada origen, perfil y dispositivo conserva su propio proyecto. La URL privada, la pública y localhost tienen almacenes distintos. Exporta un ZIP antes de cambiar de URL, limpiar datos o importar otro proyecto. Espera el estado Guardado local antes de cerrar. Evita editar desde dos pestañas a la vez. No hay sincronización ni historial persistente.
- Importa ZIP de confianza con main.typ en la raíz. El proyecto se reemplaza tras confirmar. No hay límite explícito de expansión. Proyectos grandes pueden agotar memoria o cuota. Los recursos binarios se conservan, pero solo los archivos .typ son editables.
- La clave de IA se guarda sin cifrar en localStorage bajo auto-typst.byok. No la pongas en archivos, registros ni variables de Vite. Usa Borrar clave en dispositivos compartidos. El proveedor debe permitir CORS y aceptar la ruta y el modelo configurados. No se verificaron credenciales, cuotas ni modelos reales.
- El modo global comparte los .typ y solo modifica rutas .typ existentes. La selección envía el fragmento y hasta 15 líneas a cada lado. Una petición puede producir cuatro llamadas por errores de compilación. Se descartan respuestas si cambia el proyecto. El motor comprueba main.typ y sus dependencias. Los archivos desconectados y el significado del texto requieren revisión humana. Ctrl+Z deshace por archivo.
- Antes de ampliar el uso público, prioriza límites de tamaño y cuota en ZIP, recuperación de escrituras fallidas, pruebas en Safari y Firefox y una revisión de diferencias antes de aplicar cambios de IA.

## Volver a publicar

La aplicación pública es un despliegue estático de Sites, proyecto `appgprj_6b1ef5ed3df8819189ffc1d83ea1e31f`. GitHub contiene el código de desarrollo. Un push al repositorio de GitHub no actualiza la web automáticamente.

Tras verificar los tests, publica la carpeta dist completa en el mismo sitio con su manifiesto de alojamiento y conserva el dominio para que los usuarios mantengan acceso a OPFS. No incluyas node_modules, claves ni datos de navegador. Comprueba el estado final del despliegue, el acceso público y la URL. Anota arriba el commit publicado. En el entorno de esta entrega faltaban los scripts auxiliares de Sites y se usó el repositorio de publicación con un archivo tar del build.
