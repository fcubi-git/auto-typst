# Cómo retomar Auto Typst

Actualizado el 14 de diciembre de 2026. La [app pública](https://auto-typst.perkycaramel32.chatgpt.site/) corresponde al código de aplicación del commit `061b342`. La entrega se divide entre la rama `codex/vite-typst-smoke` (fases 0 y 1) y `codex/studio` (fases 2 a 4). Comprueba el estado de los PR antes de partir de `main`. El segundo cambio se construyó sobre el primero.

## Primeros diez minutos

1. Lee [AGENTS.md](AGENTS.md). Conserva Vite, Vanilla JS ESM y el procesamiento local. Evita introducir un backend, Git dentro de la aplicación o proxies CORS.
2. Usa Node 24, ejecuta `npm ci` y luego `npm run dev`. Abre la dirección que imprime Vite. OPFS requiere HTTPS o localhost.
3. Ejecuta `npm test` y `npm run build`. En esta entrega pasaron doce pruebas de Node. Vite avisa del tamaño del módulo de Monaco, que se carga por separado. El aviso no impide generar `dist/`.
4. Instala Chromium con `npx playwright install chromium` y ejecuta `npm run test:e2e` después del build. Si ya hay Chromium del sistema, usa `CHROMIUM_PATH=/usr/bin/chromium npm run test:e2e`. La última revisión ejecutó las 21 pruebas de navegador en Chromium. Los proveedores de IA y GitHub se simulan en estas pruebas.
5. Para revisar el build manualmente usa `npm run preview`. No lo abras desde file://. Si Playwright espera al servidor sin arrancar, comprueba el puerto 4197 y el host. Vite llegó a escuchar en ::1 mientras la prueba consultaba 127.0.0.1. La configuración actual fija IPv4.

## Dónde intervenir

| Área | Archivos y decisiones |
| --- | --- |
| Coordinación | `src/main.js` envía una instantánea del Map a un Web Worker tras 200 ms sin ediciones. Cada respuesta lleva un identificador y se comprueba la revisión antes de mostrarla. Con la vista oculta sigue validando sin producir SVG. |
| Compilación | `src/compiler/typst-engine.js` reinicia el compilador y monta rutas bajo /@memory/. Las posiciones del diagnóstico empiezan en cero y se convierten una vez a índices de Monaco. El formato 1 corresponde a PDF en typst.ts 0.7.0. |
| Persistencia | `src/fs/opfs-manager.js` mantiene un Map de Uint8Array y encola escrituras. El archivo active apunta a la carpeta de proyecto. Una importación escribe primero en otra carpeta y cambia el puntero al terminar. `zip-io.js` maneja datos binarios sin convertirlos a texto. |
| Editor | `src/editor/monaco-setup.js` mantiene un modelo por .typ. Los marcadores typst y spellcheck deben seguir separados. `layout.js` controla los paneles y `preview.js` usa las clases y atributos del SVG del renderer. Revisa la paginación al actualizarlo. |
| Ortografía | `src/spellcheck/` carga recursos locales bajo demanda en un worker. Vite resuelve los archivos .aff y .dic desde los paquetes dictionary-*. Las licencias están en public/licenses. |
| IA | `src/ai/chat.js` abre los ajustes en un diálogo y muestra una comparación por archivo. Solo Aceptar escribe la propuesta. Rechazar la descarta. La edición manual invalida las propuestas pendientes. `byok-agent.js` valida propuestas en una copia del VFS. `selection-bridge.js` captura el rango y reconstruye el documento para compilarlo sin exponer los demás archivos al proveedor. |

## Fallos reproducidos y decisiones

- Un dólar sin cerrar hacía que la barra de desplazamiento de la vista previa apareciera y desapareciera. El aviso alteraba el alto del contenido, y ResizeObserver cambiaba el ancho y la altura de la hoja en cada fotograma. Mantén #loading fuera de #paper, superpuesto a la vista, y reserva el espacio de la barra. La prueba usa Chromium con barras visibles a 1280 × 900 y compara 15 fotogramas.
- La exportación fallaba en silencio con un documento inválido. Ambos botones usan `src/editor/pdf-export.js`. Los enlaces de descarga y apertura se conservan hasta cerrar el aviso o editar. El PDF anterior solo se genera a petición desde una copia en memoria de los últimos archivos válidos. La copia se pierde al recargar. El Map comparte los Uint8Array con el proyecto, por lo que hay que sustituirlos en cada edición y evitar mutarlos.
- La cinta de `src/editor/insert.js` usa DejaVu Sans Mono local para código. Las tablas admiten hasta 50 filas y 12 columnas, con texto literal. Las imágenes se guardan en OPFS antes de insertar la referencia absoluta desde la raíz del proyecto. Deshacer quita la referencia y conserva el recurso para otras páginas. Los nombres repetidos reciben un sufijo numérico.
- En la barra izquierda los estilos activos se basan en aria-pressed, que actualiza layout.js. Conserva la marca lateral y el contraste de los iconos también con el ratón encima y en móvil.
- El botón de inyección desapareció de la aplicación. La prueba de Node conserva el bloque de código incorrecto para comprobar el diagnóstico del capítulo. La migración solo cambia la plantilla antigua exacta de main.typ a A4 y solo retira el error si el capítulo coincide con el de prueba completo. Para documentos modificados usa Archivo → Usar papel A4. Las configuraciones de página complejas se deben editar a mano.
- Al pegar un capítulo largo, había cientos de escrituras pendientes. La vista mostraba cuatro páginas y al recargar quedaba una. Se agruparon las escrituras por ruta y se avisa al intentar salir con cambios pendientes. En móvil el navegador puede omitir el aviso. Sigue siendo importante esperar a Guardado local.
- Crear un archivo y abrirlo en Monaco no lo incluye por sí solo en Typst. El diálogo añade la directiva al final de main.typ si está marcada la casilla de inclusión. Para un archivo existente usa el icono que aparece en su fila. Comprueba los capítulos anidados antes de incluirlos otra vez directamente.
- Las páginas SVG comparten los glifos y se dibujan en hojas independientes. Conserva height: auto en .sheet para respetar la proporción. Se comprobó el PDF con pdfinfo y pdftotext, incluidas las dimensiones A4 y el texto de los dos archivos. Las fuentes locales incluyen cursiva y negrita cursiva.
- El ejemplo se prerenderiza durante el build. Solo se muestra si el almacén está vacío o sus archivos coinciden con la semilla. OPFS, Monaco y Typst arrancan en paralelo. Se distinguen el tiempo hasta la primera hoja, el tiempo hasta que se puede editar y la primera compilación real. El arranque depende de la red, del equipo y de la caché.
- El panel oculto sigue teniendo una columna asignada de ancho cero. Conserva la posición explícita de los demás paneles para que el editor no desaparezca al ocultar el árbol. La cinta edita sintaxis Typst con una operación de deshacer por acción. El historial de edición de Monaco y el chat se pierden al recargar.
- El compilador pesa unos 28 MB. Vite lo empaqueta en producción como .bin gzip de unos 11 MB. El navegador lo descomprime con DecompressionStream. No apliques Content-Encoding gzip a ese archivo por su contenido interno. En desarrollo se usa el WASM directo. Conserva las fuentes locales y assets:false para evitar descargas remotas.
- El diccionario catalán completo superó 20 segundos al expandir afijos. El worker selecciona raíces candidatas y delega su validación a nspell. Es una heurística que puede omitir formas encadenadas. El tokenizador tampoco es un parser completo de Typst. Prueba comentarios, etiquetas, ecuaciones y directivas al cambiarlo.
- El atajo Ctrl + barra invertida pausa la vista previa. Si falta la vista en pantallas estrechas, actívala con el ojo de la barra izquierda.

## Plantillas, recuperación e idiomas

- El manifiesto OPFS active admite el UUID antiguo y el nuevo JSON con name y previous. El cambio de proyecto se encola tras las escrituras y se bloquea si quedan rutas sin guardar. Solo se elimina la copia más antigua después de escribir el manifiesto. La recuperación intercambia las dos referencias. El ZIP de seguridad se crea a partir de los datos en memoria, también si ha fallado el almacenamiento local.
- Se comprobó el guardado cerrando Chromium y abriéndolo de nuevo con un perfil persistente. El navegador decide si muestra el aviso de cierre con escrituras pendientes. La navegación privada y la limpieza del almacenamiento pueden borrar ambas copias. Evita abrir varias pestañas de edición simultáneas.
- La interfaz se traduce en src/i18n.js antes de cargar los documentos. En messages.json cada entrada española contiene las versiones inglesa y valenciana, en ese orden. El cambio de idioma espera a que se guarden los archivos y recarga la página. Los mensajes externos de Typst y del navegador pueden tener otro idioma.
- src/templates.js genera cinco proyectos en tres idiomas. Cada plantilla contiene un Map de archivos. El libro debe conservar sus tres capítulos tanto en la miniatura como al abrirlo, guardar y exportar el ZIP. Las miniaturas usan el compilador local. El SVG de Typst contiene marcas HTML que hay que serializar como XML para mostrarlo mediante img. Prueba los quince documentos al actualizar el compilador.
- Evita reconstruir dist durante Playwright. Una recarga durante el build puede pedir módulos que ya no están disponibles.

## Datos, seguridad y limitaciones

- Cada origen, perfil y dispositivo conserva su propio proyecto. La URL privada, la pública y localhost tienen almacenes distintos. Exporta un ZIP antes de cambiar de URL, limpiar datos o importar otro proyecto. Espera el estado Guardado local antes de cerrar. Evita editar desde dos pestañas a la vez. No hay sincronización ni historial persistente.
- Importa ZIP de confianza con main.typ en la raíz. El proyecto se reemplaza tras confirmar. No hay límite explícito de expansión. Proyectos grandes pueden agotar memoria o cuota. Los recursos binarios se conservan, pero solo los archivos .typ son editables.
- La clave antigua auto-typst.byok se migra con elección explícita. Las credenciales nuevas se mantienen en memoria y solo se guardan en localStorage sin cifrar si se elige recordarlas. No la pongas en archivos, registros ni variables de Vite. Usa Borrar clave en dispositivos compartidos. El proveedor debe permitir CORS y aceptar la ruta y el modelo configurados. No se verificaron credenciales, cuotas ni modelos reales.
- Cada solicitud envía el archivo activo completo y hasta ocho intercambios de ese archivo durante la sesión. Las respuestas de conversación usan el campo answer y se muestran como texto sin ejecutar HTML. Las API se usan sin estado y sin sincronización periódica. El modo de archivo devuelve cambios por coincidencia exacta y única. La validación es local y se detienen los reintentos si hay errores en otro archivo. Antes se perdían el prefijo y el sufijo de una selección dentro de una línea. Conserva los índices UTF-16 de Monaco y los saltos de línea del modelo. Completar inserta en el extremo derecho de la selección y Editar sustituye el rango original. Una petición puede producir cuatro llamadas por errores de compilación. Se descartan respuestas si cambia el proyecto. El motor comprueba main.typ y sus dependencias. Los archivos desconectados y el significado del texto requieren revisión humana. Ctrl+Z deshace por archivo.
- Antes de ampliar el uso público, prioriza límites de tamaño y cuota en ZIP, recuperación de escrituras fallidas, pruebas en Safari y Firefox y recuperación del historial entre sesiones.

## Volver a publicar

La aplicación pública es un despliegue estático de Sites, proyecto `appgprj_6b1ef5ed3df8819189ffc1d83ea1e31f`. GitHub contiene el código de desarrollo. Un push al repositorio de GitHub no actualiza la web automáticamente.

Tras verificar los tests, publica la carpeta dist completa en el mismo sitio con su manifiesto de alojamiento y conserva el dominio para que los usuarios mantengan acceso a OPFS. No incluyas node_modules, claves ni datos de navegador. Comprueba el estado final del despliegue, el acceso público y la URL. Anota arriba el commit publicado. En el entorno de esta entrega faltaban los scripts auxiliares de Sites y se usó el repositorio de publicación con un archivo tar del build.

## Perfiles de IA

Actualiza los modelos sugeridos en src/ai/byok-agent.js. La lista es estática y puede variar por cuenta. El selector permite escribir otro identificador. Claude usa Messages con acceso directo desde navegador. El proveedor genérico requiere la URL completa de Chat Completions y conserva las URL personalizadas antiguas. Solo se guarda una configuración activa. Cambiar de proveedor borra la clave del formulario para evitar enviarla a otro destino.

## GitHub y sesiones

- La aplicación usa fetch directamente a api.github.com. GET /user valida la identidad. GET /user/repos ofrece hasta 100 sugerencias. El repositorio y la rama se pueden escribir manualmente. Las consultas GraphQL cargan la rama por defecto, visibilidad, identificador estable y referencias. El acceso del usuario no garantiza permiso de escritura del token.
- La primera subida requiere una carpeta nueva. El guardado calcula SHA-256 sobre los bytes y envía adiciones en base64 mediante createCommitOnBranch con expectedHeadOid. Límite local de 50 MiB de datos modificados por operación. Evita reintentar a ciegas si se pierde la respuesta. Comprobar el último commit en GitHub. Ante una rama divergente no actualizar el identificador de referencia automáticamente.
- Las preferencias y huellas están en localStorage bajo auto-typst.destination seguido del UUID OPFS. El seguimiento se separa por id del repositorio, rama y carpeta. Recuperar el proyecto anterior recupera también su destino. Importar un ZIP crea un UUID independiente. Un archivo ausente en la copia local se conserva en remoto.
- src/session.js separa las credenciales de los archivos. El cierre global usa una marca de cierre entre pestañas, cancela solicitudes pendientes y vacía las propuestas y la conversación. Una petición ya recibida por GitHub podría completarse. No se revocan credenciales en los proveedores.
- El aviso beforeunload solo permite quedarse o salir y depende de la interacción previa. Las recargas internas se hacen tras las escrituras locales. Se probó el reinicio de Chromium con perfil persistente y credenciales ficticias en modo temporal, recordado y tras cerrar sesión.
- Se verificaron las consultas de repositorio y rama con la conexión del entorno. El Chromium aislado rechazó el certificado de la red de pruebas. Sigue pendiente validar en la web pública con un token personal limitado a un repositorio de prueba. Nunca pegar tokens en conversaciones ni registros.
