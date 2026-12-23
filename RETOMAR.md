# Cómo retomar Auto Typst

Actualizado el 22 de diciembre de 2026. La [app pública](https://auto-typst.perkycaramel32.chatgpt.site/) corresponde al código de aplicación del commit `5f43307`. La entrega se divide entre la rama `codex/vite-typst-smoke` (fases 0 y 1) y `codex/studio` (fases 2 a 4). Comprueba el estado de los PR antes de partir de `main`. El segundo cambio se construyó sobre el primero.

[Plan de mejoras y punto de parada](PLAN-MEJORAS.md) · 37 de 43 propuestas completadas, incluidas las 12 de mantenimiento. E.2 terminada. La siguiente es F.

## Primeros diez minutos

1. Lee [AGENTS.md](AGENTS.md). Conserva Vite, Vanilla JS ESM y el procesamiento local. Evita introducir un backend, Git dentro de la aplicación o proxies CORS.
2. Usa Node 24, ejecuta `npm ci` y luego `npm run dev`. Abre la dirección que imprime Vite. OPFS requiere HTTPS o localhost.
3. Ejecuta `npm test` y `npm run build`. La versión 0.49 añade cuatro pruebas de Node y la comprobación de tipos con JSDoc. Vite avisa del tamaño del módulo de Monaco, que se carga por separado. El aviso no impide generar `dist/`.
4. Instala Chromium con `npx playwright install chromium` y ejecuta `npm run test:e2e` después del build. Si ya hay Chromium del sistema, usa `CHROMIUM_PATH=/usr/bin/chromium npm run test:e2e`. En la versión 22 pasaron 16 pruebas seleccionadas de Chromium sobre IA, adjuntos y versión. En la versión 21 pasaron las 10 pruebas seleccionadas de Chromium sobre ortografía, editor, persistencia, PDF, IA y versión. La versión 20 pasó 26 pruebas de Chromium de interfaz, proyectos, IA y plantillas. La versión 14 pasó las 31 pruebas que tenía entonces. Los proveedores de IA y GitHub se simulan en estas pruebas.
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

## Gráficos y paquetes

- El motor de esta entrega usa Typst 0.14.2. El registro síncrono de `src/compiler/packages.js` anota los paquetes que faltan. El worker los descarga del mismo origen entre pasadas, sin ejecutar otras compilaciones en paralelo. Se descomprimen una vez por sesión del worker. Después de cada `memory.reset()` hay que volver a montar los archivos. Con rutas fuera de `/@memory/` se produjo un error de acceso denegado.
- Para actualizar versiones, revisa las dependencias, guarda los tar.gz originales como `public/packages/*.bin`, actualiza la lista permitida, los hashes y licencias en `public/licenses/typst-packages.txt`, la galería y el mensaje de la IA. El README recoge los diez paquetes principales. Conserva las dependencias con sus versiones exactas, incluidas las tres versiones de CeTZ. Evita cambiar los bytes de una versión ya publicada.
- La galería usa bloques locales para poder repetir las importaciones. El CSV usa una ruta desde la raíz para funcionar también en capítulos. El editor solo abre .typ. Para sustituir los datos se puede subir otro CSV o editar el ZIP. Si falta la cabecera se omitirá el primer punto. Para cambiar el tamaño de los puntos en Lilaq 0.6.0 usa el argumento `size` de `scatter` con un valor por punto.
- Comprueba que un proyecto sin gráficos no pide /packages/ y que cambiar el texto tras insertar un gráfico no vuelve a pedir los paquetes. En una medición local de Chromium con la suite en marcha, la primera hoja apareció en 1,03 s y la recompilación de los ejemplos tardó 49–83 ms. La primera carga de cada biblioteca tuvo un coste adicional. Son referencias locales, no tiempos garantizados.

## Galería, chat y Monaco

- Usa Digidraw 0.9.2. La versión 0.9.4 llama a `range` con `inclusive`, incompatible con Typst 0.14.2. Digidraw requiere CeTZ 0.4.2, Fletcher y Circuiteria usan 0.3.4 y Zap usa 0.5.2. Circuiteria importa Tidy 0.3.0 en ejecución. Pintorita usa Jogs y tarda en inicializarse. En una medición de Node la primera compilación de Pintorita tardó 17 s y las siguientes 4–5 ms al variar únicamente el texto. En Chromium con otras pruebas en paralelo tardó 31 s al insertarlo por primera vez. El tiempo puede aumentar al cambiar el propio diagrama.
- Los bloques de `src/editor/examples.js` se comparten con el asistente. Las miniaturas WebP se obtuvieron renderizando los PDF de los ejemplos y recortando los márgenes. Si cambias un ejemplo regenera su miniatura en public/examples. Scoryst y Pintorita pueden devolver SVG dentro de `image`. Comprobar solo `path` omite estos gráficos.
- `src/ai/library.js` prioriza la petición, la última intervención y los paquetes del texto seleccionado. Adjunta como máximo tres guías con ejemplos. `src/ai/ideas.js` rellena el borrador sin enviar mensajes. Para ver una propuesta con paquetes se compila una instantánea en modo SVG. La aplicación conserva el proyecto y el PDF actuales hasta Aceptar. El proveedor de IA se simula en las pruebas.
- `src/editor/typst-language.js` configura Monarch y el emparejamiento nativo de Monaco. Usa la ruta pública `monaco-editor/editor/contrib/...` porque el paquete ya añade esm/vs. El resaltado es léxico. El motor Typst valida el documento.

## Fallos reproducidos y decisiones

- Un dólar sin cerrar hacía que la barra de desplazamiento de la vista previa apareciera y desapareciera. El aviso alteraba el alto del contenido, y ResizeObserver cambiaba el ancho y la altura de la hoja en cada fotograma. Mantén #loading fuera de #paper, superpuesto a la vista, y reserva el espacio de la barra. La prueba usa Chromium con barras visibles a 1280 × 900 y compara 15 fotogramas.
- La exportación fallaba en silencio con un documento inválido. Ambos botones usan `src/editor/pdf-export.js`. Los enlaces de descarga y apertura se conservan hasta cerrar el aviso o editar. El PDF anterior solo se genera a petición desde una copia en memoria de los últimos archivos válidos. La copia se pierde al recargar. El Map comparte los Uint8Array con el proyecto, por lo que hay que sustituirlos en cada edición y evitar mutarlos.
- La cinta de `src/editor/insert.js` usa DejaVu Sans Mono local para código. Las tablas admiten hasta 50 filas y 12 columnas, con texto literal. Las imágenes se guardan en OPFS antes de insertar la referencia absoluta desde la raíz del proyecto. Deshacer quita la referencia y conserva el recurso para otras páginas. Los nombres repetidos reciben un sufijo numérico.
- En la barra izquierda los estilos activos se basan en aria-pressed, que actualiza layout.js. Conserva la marca lateral y el contraste de los iconos también con el ratón encima y en móvil.
- El botón de inyección desapareció de la aplicación. La prueba de Node conserva el bloque de código incorrecto para comprobar el diagnóstico del capítulo. La migración solo cambia la plantilla antigua exacta de main.typ a A4 y solo retira el error si el capítulo coincide con el de prueba completo. El formato se ajusta editando #set page directamente en el documento.
- Al pegar un capítulo largo, había cientos de escrituras pendientes. La vista mostraba cuatro páginas y al recargar quedaba una. Se agruparon las escrituras por ruta y se avisa al intentar salir con cambios pendientes. En móvil el navegador puede omitir el aviso. Sigue siendo importante esperar a Guardado local.
- Crear un archivo y abrirlo en Monaco no lo incluye por sí solo en Typst. El diálogo añade la directiva al final de main.typ si está marcada la casilla de inclusión. Para un archivo existente usa el icono que aparece en su fila. Comprueba los capítulos anidados antes de incluirlos otra vez directamente.
- Las páginas SVG comparten los glifos y se dibujan en hojas independientes. Conserva height: auto en .sheet para respetar la proporción. Se comprobó el PDF con pdfinfo y pdftotext, incluidas las dimensiones A4 y el texto de los dos archivos. Las fuentes locales incluyen cursiva y negrita cursiva.
- El ejemplo se prerenderiza durante el build. Solo se muestra si el almacén está vacío o sus archivos coinciden con la semilla. OPFS, Monaco y Typst arrancan en paralelo. Se distinguen el tiempo hasta la primera hoja, el tiempo hasta que se puede editar y la primera compilación real. El arranque depende de la red, del equipo y de la caché.
- El panel oculto sigue teniendo una columna asignada de ancho cero. Conserva la posición explícita de los demás paneles para que el editor no desaparezca al ocultar el árbol. La cinta edita sintaxis Typst con una operación de deshacer por acción. El historial de edición de Monaco y el chat se pierden al recargar.
- El compilador pesa unos 28 MB. Vite lo empaqueta en producción como .bin gzip de unos 11 MB. El navegador lo descomprime con DecompressionStream. No apliques Content-Encoding gzip a ese archivo por su contenido interno. En desarrollo se usa el WASM directo. Conserva las fuentes locales y assets:false para evitar descargas remotas.
- El diccionario catalán completo superó 20 segundos al expandir afijos. El worker selecciona raíces candidatas y delega su validación a nspell. Es una heurística que puede omitir formas encadenadas. El corrector trabaja sobre el texto de marcado del archivo activo. Un documento con delimitadores sin cerrar puede cambiar cómo Typst interpreta el resto del archivo.
- El atajo Ctrl + barra invertida pausa la vista previa. Si falta la vista en pantallas estrechas, actívala con el ojo de la barra izquierda.

## Plantillas, recuperación e idiomas

- El cambio de proyecto se encola tras las escrituras y se bloquea si quedan rutas sin guardar. Recuperar el proyecto anterior intercambia los identificadores activo y anterior sin borrar los demás. El ZIP de seguridad se crea a partir de los datos en memoria, también si ha fallado el almacenamiento local.
- Se comprobó el guardado cerrando Chromium y abriéndolo de nuevo con un perfil persistente. El navegador decide si muestra el aviso de cierre con escrituras pendientes. La navegación privada y la limpieza del almacenamiento pueden borrar todos los proyectos locales. Evita abrir varias pestañas de edición simultáneas.
- La interfaz se traduce en src/i18n.js antes de cargar los documentos. En messages.json cada entrada española contiene las versiones inglesa y valenciana, en ese orden. El cambio de idioma espera a que se guarden los archivos y recarga la página. Los mensajes externos de Typst y del navegador pueden tener otro idioma.
- src/templates.js genera siete plantillas y el proyecto en blanco en tres idiomas. Cada plantilla contiene un Map de archivos. El libro debe conservar sus tres capítulos tanto en la miniatura como al abrirlo, guardar y exportar el ZIP. La miniatura de piano se generó a partir de su PDF en public/examples/piano.webp para evitar cargar Scoryst al abrir la galería. Las demás usan el compilador local. El SVG de Typst contiene marcas HTML que hay que serializar como XML para mostrarlo mediante img. Prueba los dieciocho documentos al actualizar el compilador.
- La cabecera del ZIP original está en public/templates/cabecera-docum-vinalopo-26-27.png. Typst evalúa el contador dentro de header para mostrar la imagen solo en la primera página. Solo el proyecto de examen lleva ese PNG en el Map como Uint8Array. Codifica con TextEncoder solo las cadenas. Para ver números como 1/4 utiliza `numbering: "1/1"`. El numerador y el denominador se actualizan automáticamente.
- Piano usa MEI. El lector ABC de esta versión dibujó dos líneas en clave de sol al probar dos voces. En MEI se definen explícitamente G en segunda línea y F en cuarta. Las pruebas comprueban los glifos de ambas claves y los nueve acordes de los ocho compases.
- El modo oscuro se conserva en auto-typst.theme. El control de apariencia queda fuera del formulario de la IA para poder usarlo sin proveedor. La hoja permanece blanca. Al añadir nuevas fuentes locales actualiza tanto seed-engine.js como src/compiler/client.js y revisa la licencia.
- Evita reconstruir dist durante Playwright. Una recarga durante el build puede pedir módulos que ya no están disponibles.

## Datos, seguridad y limitaciones

- Cada origen, perfil y dispositivo conserva su propia lista de proyectos. La URL privada, la pública y localhost tienen almacenes distintos. Exporta un ZIP antes de cambiar de URL, limpiar datos o importar otro proyecto. Espera el estado Guardado local antes de cerrar. Evita editar desde dos pestañas a la vez. No hay sincronización ni historial persistente.
- Importa ZIP de confianza con main.typ en la raíz. Se crea un proyecto independiente tras confirmar. No hay límite explícito de expansión. Proyectos grandes pueden agotar memoria o cuota. Los recursos binarios se conservan, pero solo los archivos .typ son editables.
- La clave antigua auto-typst.byok se migra con elección explícita. Las credenciales nuevas se mantienen en memoria y solo se guardan en localStorage sin cifrar si se elige recordarlas. No la pongas en archivos, registros ni variables de Vite. Usa Borrar clave en dispositivos compartidos. El proveedor debe permitir CORS y aceptar la ruta y el modelo configurados. No se verificaron credenciales, cuotas ni modelos reales.
- Por defecto cada solicitud envía el archivo activo completo y hasta ocho intercambios de ese archivo durante la sesión. Las respuestas de conversación usan el campo answer y se muestran como texto sin ejecutar HTML. Las API se usan sin estado y sin sincronización periódica. El modo de archivo devuelve cambios por coincidencia exacta y única. La validación es local y se detienen los reintentos si hay errores en otro archivo. Antes se perdían el prefijo y el sufijo de una selección dentro de una línea. Conserva los índices UTF-16 de Monaco y los saltos de línea del modelo. Completar inserta en el extremo derecho de la selección y Editar sustituye el rango original. Una petición puede producir cuatro llamadas por errores de compilación. Se descartan respuestas si cambia el proyecto. El motor comprueba main.typ y sus dependencias. Los archivos desconectados y el significado del texto requieren revisión humana. Ctrl+Z deshace por archivo.
- Antes de ampliar el uso público, prioriza límites de tamaño y cuota en ZIP, recuperación de escrituras fallidas, pruebas en Safari y Firefox y recuperación del historial entre sesiones.

## Volver a publicar

La aplicación pública es un despliegue estático de Sites, proyecto `appgprj_6b1ef5ed3df8819189ffc1d83ea1e31f`. GitHub contiene el código de desarrollo. Un push al repositorio de GitHub no actualiza la web automáticamente.

Tras verificar los tests, publica la carpeta dist completa en el mismo sitio con su manifiesto de alojamiento y conserva el dominio para que los usuarios mantengan acceso a OPFS. No incluyas node_modules, claves ni datos de navegador. Comprueba el estado final del despliegue, el acceso público y la URL. Anota arriba el commit publicado. En el entorno de esta entrega faltaban los scripts auxiliares de Sites y se usó el repositorio de publicación con un archivo tar del build.

## Versión 27 · Sol nocturno 🌞🌙

El ojo de src/editor/secret-field.js alterna la visibilidad de las claves y el token en el propio campo. Al ocultar se retira el valor recuperado si no se ha editado. Probar el cambio de proveedor y el cierre del diálogo con credenciales ficticias.

## Versión 26 · Silencio atronador 🤫⚡

- `stage` en Monaco monta modelos provisionales y conserva la pila de deshacer de los originales. `applyDraft` en main muestra el SVG compilado en la vista habitual. Al cancelar, cerrar sesión o aceptar se restauran los modelos. Solo la aceptación escribe en OPFS. Probar también capítulos vacíos, varios archivos, cambio de pestaña y Ctrl+Z.
- `src/ai/advanced.js` mantiene en memoria la última petición de chat o prueba de modelo. No incluir cabeceras, claves ni respuestas de error sin filtrar. El prompt puede contener información personal y se copia aparte. La comprobación de adjuntos usa su propio estado. El reconocimiento de voz depende del navegador. Las pruebas simulan el micrófono y las respuestas de los proveedores.
- Gemini usa un alias inicial y el catálogo de Google. Se respeta la selección guardada. Un fallo de cuota, restricción del origen o modelo inexistente requiere revisar el diagnóstico antes de cambiar la clave.
- `src/spellcheck/diccionario.txt` tiene tres secciones. Se carga como texto en el worker, sin envío remoto. Los términos iniciales se comprobaron con los diccionarios instalados.

## Versión 25 · Hielo ardiente 🧊🔥

Hunspell omite mayúsculas aisladas como P, I, W y Ω. El contador conserva esas palabras. La versión 24 pasó diez pruebas seleccionadas de Chromium y la 25 otras tres sobre versión, diagnósticos y ortografía.

## Versión 24 · Tortuga veloz 🐢💨

- Proyecto agrupa Nuevo, Abrir, Guardar, Guardar copia como, ZIP y PDF. Los comandos de archivo y plantilla están en Edición. Abrir reúne el catálogo local, la recuperación anterior y el acceso al explorador remoto.
- Los atajos O, S y Mayús+S con Ctrl o Cmd se capturan antes de Monaco. No ejecutan comandos detrás de un diálogo. Guardar usa el destino vinculado únicamente si la cuenta, repositorio privado, rama, carpeta y referencia previa coinciden.
- Guardar copia como ofrece una copia local o remota. La segunda crea un commit sin reutilizar el historial del proyecto de origen y luego activa un proyecto local distinto. No existe una transacción conjunta entre GitHub y OPFS. Si falla el almacenamiento local después del commit, revisa la carpeta remota antes de repetir.
- Para una futura sincronización de preferencias, separar el diccionario personal de los documentos y las credenciales. Considerar configuracion/diccionario.txt en UTF-8 con una palabra por línea. No enviar secretos en claro a GitHub. La sincronización de preferencias sigue pendiente.

## Versión 23 · Trueno silencioso ⚡🤫

El guardado remoto está en Archivo → Guardar en GitHub. La versión hereda el color del pie. Los atajos Alt y F10 se gestionan en src/editor/menus.js. Probar también el retorno del foco con Esc. Pasaron el build y cuatro pruebas de Chromium sobre GitHub, menús y versión.

## Versión 22 · Caracol supersónico 🐌🚀

- Las instrucciones estables están en `src/ai/typst-instructions.js`. Cada turno de edición las envía como instrucciones de sistema. El esquema por acción, el alcance y las correcciones siguen en `byok-agent.js`. Los ejemplos específicos de paquetes se eligen en `library.js`. Las pruebas de modelo y PDF usan peticiones independientes.
- `foreignMarkup` comprueba fragmentos generados antes de compilar. Es una heurística. Puede confundir ejemplos literales con marcado y no cubre toda la gramática. Comparte con la compilación el máximo de tres reintentos. Al cambiar las instrucciones ejecuta `npm test` para compilar sus ejemplos.
- Desde v40 no se envían archivos sintéticos para desbloquear el clip. Consulta la nota de v40.
- `attachment.js` prepara el envío directo o la extracción local. PDF.js y SheetJS se importan bajo demanda. Revisar la licencia de ambos al actualizar. La entrada de texto puede ser cualquier archivo UTF-8. Los documentos escaneados requieren un proveedor que interprete el original. Los archivos comprimidos grandes pueden consumir memoria al extraerse.
- Las pruebas de Chromium usan respuestas simuladas. El doble de proveedor lee el PDF de prueba y devuelve sus cifras. Verifica los dos destinos, los nombres duplicados, el rechazo sin reenvío automático y el fallo de la prueba con `npm run test:e2e -- -g adjuntos` después del build.

## Versión 21 · Elefante diminuto 🐘🔬

- El modo `words` del worker de compilación pasa solo el archivo activo a `getSemanticTokens` de Typst. Se reutiliza el WASM local. La ruta temporal queda fuera de `/@memory` y se desmonta en `finally`. No se siguen los archivos incluidos para contar palabras.
- `src/spellcheck/tokenize.js` convierte las posiciones relativas UTF-16 de Typst a desplazamientos de Monaco. Comprueba los bloques literales y la palabra clave `context` si actualizas typst.ts. Esta versión del analizador también etiqueta como texto los hijos de los bloques literales y esa palabra clave.
- El recuento y Hunspell comparten los resultados. Hunspell sigue en su worker independiente, con carga de diccionario bajo demanda. Al cambiar de pestaña, editar o desactivar el diccionario se descartan respuestas antiguas.
- Para reproducir las comprobaciones ejecuta `node --test --test-name-pattern 'solo revisa' smoke.test.js` y, tras el build, `npm run test:e2e -- -g 'ortografía|diagnósticos simultáneos'`. Incluyen nombres inventados, texto anidado, apóstrofos, emojis y una errata de argumento que debe seguir detectando el compilador.

## Versión 20 · Volcán glacial 🌋🧊

- `src/ai/deepseek.js` lee la respuesta progresiva de DeepSeek, ignora los comentarios de mantenimiento y el razonamiento, y descarta transmisiones incompletas. El límite de espera de DeepSeek es de cuatro minutos. Un fallo de red conserva el mensaje sin repetir automáticamente una petición facturable. La comprobación OPTIONS aceptó el origen público. La API con clave se probó con respuestas simuladas. El navegador no distingue todos los errores de red y CORS.
- `src/ai/byok-agent.js` admite `create` individual o en lista. Los nombres son hojas .typ dentro de la carpeta activa. La petición en español de capítulos vacíos se resuelve en local. El atajo de examen reconoce las llamadas a #question numeradas al inicio de una línea. Coloca cada solución antes de la siguiente pregunta y la última al final del documento. Si cambia la estructura de la plantilla, revisar ese anclaje.
- Los archivos nuevos con texto se compilan individualmente como documentos raíz. Una vez aceptados, `createMany` comprueba la existencia de las rutas en OPFS bajo bloqueo antes de escribir. Ante error intenta retirar lo creado. El navegador no garantiza una transacción de varios archivos si se interrumpe el proceso. Los archivos creados no se borran con Ctrl+Z.
- `entrypoint` viaja al worker para la vista y el PDF. La galería y las demás compilaciones aisladas siguen usando main.typ por defecto. Cambiar de raíz invalida el PDF anterior. El selector es de sesión. El guardado del proyecto y las plantillas incluye todos los archivos aunque el PDF solo represente uno.
- Verificar la creación, el rechazo, la persistencia, la respuesta interrumpida y la descarga de los dos PDF con `e2e/ai-files.spec.js` y `smoke.test.js`.

## Versión 19 · Pingüino tropical 🐧🌴

- La integración de GitHub no permitió crear otro repositorio. La rama independiente `plantillas` contiene solo la colección y su README. No fusionarla con la rama del editor. La referencia inicial es `410a57b`. Para migrar, copia esa rama con las ediciones posteriores y cambia `public/config.json`. Comprueba los borradores vinculados al destino antiguo.
- `src/gallery.js` lee la referencia pública y el árbol de GitHub, descarga los archivos por SHA desde raw.githubusercontent.com y utiliza Cache Storage para copias personales y de respaldo. La API anónima tiene límites por IP. No hay promesa de arranque sin red. La galería integrada depende de recursos locales de la aplicación.
- Revalida la identidad y los permisos para las operaciones públicas. La edición de una base guarda su vínculo por ID del proyecto en localStorage. La escritura usa createCommitOnBranch con expectedHeadOid. Un cambio concurrente en esa carpeta requiere abrir de nuevo la base y trasladar las modificaciones. La eliminación requiere el mismo commit de la rama. Las pruebas en `e2e/templates.spec.js` simulan el token y las mutaciones. La lectura del examen se verificó contra GitHub público.
- El modo de proyecto de IA procesa cambios por coincidencia exacta en los .typ existentes. Mantiene historial separado, compila el conjunto en memoria y verifica la revisión antes de aceptar. La compilación solo cubre los archivos alcanzados desde main.typ. Los archivos grandes pueden superar el contexto del proveedor. El deshacer de Monaco es por archivo.

## Versión 18 · Tortuga fugaz 🐢💫

- `src/editor/menus.js` reutiliza las acciones de la cinta. Mantén los imports de `findController` y `features/codicon/register.js` en la configuración de Monaco. Sin el segundo el buscador muestra cuadrados vacíos. Los textos internos de ese control vienen en inglés.
- `src/editor/layout.js` restaura los paneles al salir del modo concentración. A 750 px o menos ofrece vistas individuales. La opción de carpeta crea un primer archivo porque el proyecto conserva rutas de archivos y GitHub omite carpetas vacías.
- El PDF del examen tiene cuatro hojas sin rayado. La rúbrica RLC ocupa dos hojas con 20 alumnos. Si aumentas el valor de `students`, revisa la paginación. Comprueba los tres idiomas con `npm test`.
- En cada publicación cambia también los dos emojis de `#release`.

## GitHub y versión 17 · Caracol supersónico

La casilla de GitHub está activa por defecto. El token validado se conserva sin cifrar en localStorage para el mismo origen y perfil. La preferencia `auto-typst.github.remember` conserva la elección incluso si se desmarca. El control sigue disponible tras conectar. Desconectar GitHub o cerrar sesión elimina la copia local. Se comprobó la persistencia y el borrado en tres arranques de Chromium con un token ficticio.

## Perfiles de IA

La versión 15 incluye Gemini 4 Hydrogen en las sugerencias iniciales de src/ai/byok-agent.js. En Gemini, Actualizar modelos consulta GET /v1beta/models mediante src/ai/gemini-models.js. Se envía la clave en x-goog-api-key y se recorren los pageToken. Se filtra por generateContent y se excluyen variantes especializadas por nombre. Esta heurística puede necesitar ajustes si Google cambia sus identificadores. No se comprueba la cuota ni se hace una generación de prueba. Se verificó la respuesta CORS de Google para la URL pública. Playwright simula el catálogo y los errores sin credenciales reales.

La lista consultada se mantiene en memoria al guardar la selección. Al recargar se recuperan las sugerencias locales y el modelo configurado. No registrar claves ni respuestas de error que puedan contenerlas. El resto de proveedores usa sugerencias estáticas. El selector permite escribir otro identificador. Claude usa Messages con acceso directo desde navegador. El proveedor genérico requiere la URL completa de Chat Completions y conserva las URL personalizadas antiguas. Desde la versión 16, cada proveedor tiene un perfil independiente. Se mantiene una sola conversación activa. Los cambios de proveedor limpian el campo de clave y no reutilizan una clave ajena.

- `src/session.js` migra el antiguo perfil recordado auto-typst.session.ai a auto-typst.session.ai.<proveedor>. La preferencia selected recupera el último proveedor recordado. Mantener la sesión guarda todos los perfiles activos sin cifrar. Cerrar sesión elimina todos y el token de GitHub. No se pueden recuperar claves sobrescritas en versiones anteriores. El proveedor genérico exige una clave nueva al cambiar la URL.
- Gemini usa x-goog-api-key y referrerPolicy origin para permitir restricciones de sitio. Probar modelo envía un saludo sin contenido del editor. La prueba CORS de generateContent devolvió 200 para el origen público. Las pruebas autenticadas usan credenciales ficticias y respuestas simuladas. El diagnóstico traduce errores conocidos sin reproducir el cuerpo de error de Google. No registrar nunca claves reales ni introducirlas en las pruebas.
- El indicador de IA se mantiene junto al formulario para que siga visible al desplazar la conversación. Detener aborta la espera y descarta respuestas tardías. Una compilación local ya iniciada puede continuar en el worker.

## Versión 14 · Galería e índices

- La plantilla HTML `figure-controls` se clona antes de montar los iconos y traducir la página. Las opciones de formato y pie se cierran al reiniciar cada formulario. El tipo de contenido controla el diseño. La categoría elegida controla el contador y el índice.
- En `src/editor/figures.js`, conservar los tipos nativos image y table por compatibilidad. Las otras categorías usan cadenas estables en Typst, independientes del idioma. La tabla de contenido usa outline con depth opcional. Los cinco índices restantes filtran por figure.where(kind: …). Excluir una entrada del índice mantiene la numeración.
- Los ejemplos de `chart-dialog.js` se compilan en un VFS aislado que solo recibe el fragmento y, si procede, el CSV. Volver cancela la inserción. Un CSV nuevo se escribe al confirmar. Los gráficos relativos se adaptan al ancho del bloque. En los de coordenadas fijas se usa measure y scale con reflow para conservar la proporción. Al incorporar otra biblioteca revisar qué caso le corresponde. La miniatura ampliada es orientativa y el número real se asigna al compilar el documento completo.
- Se probaron los quince ejemplos por separado y juntos en PDF. Pintorita tarda más en la primera compilación. Las pruebas de navegador se repartieron entre las seis de inserción y las otras veinticinco. Sites sigue sirviendo únicamente el contenido estático de dist.

## Versión 13 · Pies e índices

- `src/editor/insert.js` crea imágenes y tablas. `src/editor/figures.js` comparte los controles de ancho, posición, pie y numeración. Se inserta texto editable en Monaco con una sola operación. Los cuadros sirven para insertar, la edición posterior se hace sobre el código.
- Con numeración se usa `figure` con `kind: image` o `kind: table` explícito, también cuando el marco envuelve la imagen en una caja. Las etiquetas y títulos toman el idioma de la interfaz al insertar. Los índices son `outline` independientes con `figure.where`. Excluir una entrada con `outlined: false` mantiene su número. Un pie vacío usa `figure.caption(separator: [], [])` para evitar puntuación sobrante.
- La descripción se pasa a text como cadena literal. El contenido de las celdas también se escapa. Mantener el ancho del bloque exterior y el 100 % del contenido interior para que el pie quede centrado bajo la figura. Las tablas numeradas necesitan permitir cortes de página tanto en el bloque como en la figura. Se verificó en PDF con 50 filas y encabezado repetido.
- La prueba de Node cuenta las entradas incluidas y excluidas en el SVG. Playwright prueba las opciones de ambos diálogos, el código del ZIP y la exportación PDF.

## Versión 12 · Proyectos locales y GitHub

- Actualiza el número y el apodo en `#release` de `index.html` en cada publicación. `src/main.js` copia esa versión al pie de Opciones junto a la autoría de F. Cubí. Sites sirve `dist` en modo estático. Mantener el origen para conservar el acceso a OPFS.
- El manifiesto OPFS `active` acepta el UUID antiguo, el par name/previous y el catálogo con projects. Los dos directorios antiguos se conservan con sus identificadores. Se escribe el proyecto completo antes de cambiar el puntero. Web Locks serializa las modificaciones del catálogo. Evitar editar el mismo proyecto en dos pestañas a la vez. No se eliminan proyectos automáticamente, vigilar la cuota del navegador.
- La lista obtiene las fechas de los archivos y compara SHA-256 con la última copia conocida solo al abrir Mis proyectos. No consulta la red ni detecta por sí sola cambios remotos. Las referencias antiguas sin repoId pueden figurar como pendientes hasta confirmar el destino con un guardado. Guardar como crea un UUID nuevo sin vínculo.
- El valor `auto-typst.github.defaults` propone el destino inicial. Una vinculación existente tiene prioridad. Abrir desde GitHub usa REST para fijar el commit y leer el árbol recursivo y los blobs. Solo se ofrecen carpetas con main.typ, no la raíz del repositorio. Rechaza árboles truncados, enlaces, submódulos, proyectos anidados dentro de la carpeta elegida y más de 50 MiB. La descarga genera una copia vinculada independiente. No hay sincronización automática.
- En CheckBranch se compara el identificador del árbol de la carpeta con el del commit guardado. Si la rama avanzó pero el árbol es idéntico, se permite guardar contra la nueva punta. Una colisión en la carpeta o durante la mutación detiene el guardado. No forzar la actualización. Las pruebas de migración, binarios, estado y conflictos están en `e2e/github.spec.js`.
- Inicializar setupSession antes de setupGithub para que el indicador de conexión se restaure al abrir otra pestaña. Cambiar de proyecto recarga la página y olvida las credenciales temporales.

## GitHub y sesiones

- La aplicación usa fetch directamente a api.github.com. GET /user valida la identidad. GET /user/repos ofrece hasta 100 sugerencias. El repositorio y la rama se pueden escribir manualmente. Las consultas GraphQL cargan la rama por defecto, visibilidad, identificador estable y referencias. El acceso del usuario no garantiza permiso de escritura del token.
- La primera subida requiere una carpeta nueva. El guardado calcula SHA-256 sobre los bytes y envía adiciones en base64 mediante createCommitOnBranch con expectedHeadOid. Límite local de 50 MiB de datos modificados por operación. Evita reintentar a ciegas si se pierde la respuesta. Comprobar el último commit en GitHub. Ante una rama divergente no actualizar el identificador de referencia automáticamente.
- Las preferencias y huellas están en localStorage bajo auto-typst.destination seguido del UUID OPFS. El seguimiento se separa por id del repositorio, rama y carpeta. Recuperar el proyecto anterior recupera también su destino. Importar un ZIP crea un UUID independiente. Un archivo ausente en la copia local se conserva en remoto.
- src/session.js separa las credenciales de los archivos. El cierre global usa una marca de cierre entre pestañas, cancela solicitudes pendientes y vacía las propuestas y la conversación. Una petición ya recibida por GitHub podría completarse. No se revocan credenciales en los proveedores.
- El aviso beforeunload solo permite quedarse o salir y depende de la interacción previa. Las recargas internas se hacen tras las escrituras locales. Se probó el reinicio de Chromium con perfil persistente y credenciales ficticias en modo temporal, recordado y tras cerrar sesión.
- Se verificaron las consultas de repositorio y rama con la conexión del entorno. El Chromium aislado rechazó el certificado de la red de pruebas. Sigue pendiente validar en la web pública con un token personal limitado a un repositorio de prueba. Nunca pegar tokens en conversaciones ni registros.

## v28 · Ballena diminuta 🐋🔬

El contexto de IA y el destino de edición son independientes. Editar proyecto completo selecciona Proyecto. Volver a Archivo actual limita el destino y recupera el historial de ese archivo. Los adjuntos siguen aislados. En Proyecto se comparten también textos UTF-8 no abiertos, incluidos SVG, datos y notas. Evita guardar secretos en los proyectos. Los textos auxiliares son referencias de solo lectura y pueden consumir muchos tokens.

En ambos modos src/ai/context.js añade un inventario de imágenes, con dimensiones cuando se pueden leer y densidad si figura en PNG pHYs o JPEG JFIF. No se envían los binarios de imagen. Las referencias a Universe se detectan en el texto compartido mediante una expresión regular que también puede encontrar ejemplos comentados. El catálogo del sistema procede de src/compiler/packages.js. Mantén sincronizados los archivos de public/packages.

## v29 · Silencio atronador 🤫⚡

El botón Historial junto a Problemas abre el registro de compilación. src/compiler/error-log.js conserva hasta 50 errores distintos en localStorage por identificador OPFS. Se excluyen advertencias, ortografía y conversaciones con adjuntos. El historial no se incorpora al ZIP ni a GitHub. Si falla la persistencia, el diálogo avisa y conserva el registro en memoria.

La vigencia se calcula en memoria con la revisión de la última compilación. Los borradores fallidos se etiquetan por separado. El campo compilationErrors aporta hasta ocho diagnósticos del contexto seleccionado, con prioridad para los actuales. Los reintentos inmediatos siguen recibiendo el diagnóstico de la propuesta según el ámbito de edición. La prueba de navegador usa un proveedor simulado.

## v30 · Memoria despistada 🧠🙃

Desde el primer error, errores-typst.md viaja con el proyecto. El archivo se genera en src/compiler/error-log.js. Si el nombre está ocupado, se añade un sufijo. El comentario final contiene los datos de reanudación. Evita modificarlo a mano. La IA de proyecto recibe la parte legible, con frecuencias acumuladas. Archivo actual limita los diagnósticos al archivo activo.

Cada documento de entrada conserva su última compilación. Se emparejan errores por archivo y mensaje dentro de cada entrada, aunque cambie la línea. Una desaparición y reaparición suma una incidencia nueva. Las diez últimas correcciones conservan la ubicación. Las anteriores se agrupan sin línea por mensaje normalizado y mantienen el recuento acumulado. Las propuestas fallidas suman por intento aparte. No es posible reconstruir las repeticiones descartadas por v29. La exportación puede contener rutas y mensajes sensibles del compilador.

## v31 · Oráculo indeciso 🔮🤷

El diálogo de conexión se abre al guardar la configuración y desde Avanzado. Recuperar las claves al cargar la página no dispara peticiones. El selector usa ★ para las sugerencias de src/ai/providers.js y ☁ para los identificadores devueltos por el catálogo. Un mismo ID puede tener ambos símbolos. El proveedor genérico usa un modelo manual. Qwen usa la región internacional. GitHub Models tiene su propia credencial de IA, separada del token de los repositorios.

El diagnóstico consulta el catálogo y comprueba la generación de texto en paralelo. La prueba de sistema pide devolver en JSON un código aleatorio sin enviar el proyecto. El catálogo puede ser público o devolver modelos incompatibles con chat. El indicador de CORS solo confirma una respuesta accesible en esa operación. Ante un fallo de red sin respuesta hay que consultar la consola del navegador y la pestaña Red. La app conserva la configuración aunque falle y respeta la opción de recordar en el dispositivo.

Las pruebas opcionales se hacen con archivos elegidos por el usuario o con la transcripción del navegador. Se pueden enviar varios archivos juntos en el diagnóstico. La confirmación manual del clip se eliminó en v40. El chat sigue aceptando un archivo por turno. El informe de conexión excluye contenido, nombres de archivos, transcripción, respuestas y claves completas. La ruta de un proveedor genérico se oculta por precaución. El prompt de Avanzado sí puede contener el documento.

Deuda técnica: Ollama y LM Studio, incluyendo permisos de acceso a la red local y orígenes permitidos. Mantener sin backend ni proxy. Las pruebas de navegador simulan los proveedores y el reconocimiento de voz.

## v32 · Tortuga fugaz 🐢💨

Opciones tiene tres pestañas. El engranaje general abre Apariencia y el del chat abre Modelo IA. El catálogo y la petición de prueba se ejecutan en paralelo. Una respuesta GET correcta no valida el POST. El diálogo mantiene disponibles el selector de archivos y el dictado mientras espera el POST. Solo se bloquean las pruebas opcionales durante el envío que inicia el usuario. Al cerrar se cancelan ambos procesos.

Para verificar el chat se envían las reglas de Typst y se exige un código aleatorio en JSON, sin enviar el proyecto. El límite de diagnóstico es de 90 segundos. El chat de Gemini utiliza streamGenerateContent con SSE y un máximo de 240 segundos por petición. Un corte antes de STOP descarta la edición. Un timeout del chat retira la verificación, conserva la pregunta y deja detalles en Avanzado. El streaming no garantiza que Google acepte la clave o finalice un proyecto grande. Las pruebas automatizadas simulan Google y la voz del navegador.

## v33 · Detective despistado 🕵️🌀

En Opciones → Modelo IA → Gemini → Guardar y diagnosticar se consulta el catálogo y se prueba texto simple, SSE, reglas Typst y JSON forzado. El botón «Probar modelo» sigue enviando solo un saludo. El catálogo no prueba la generación. Solo se verifica el modelo elegido si devuelve el código aleatorio en JSON en la prueba final. Si falla, se prueban hasta dos alternativas del catálogo, con prioridad para Flash. La selección se conserva. Los límites de cuota y bloqueos de credenciales detienen la secuencia.

Las pruebas consumen cuota. No enviar el proyecto, claves en la URL ni mensajes de error crudos al informe. Un 503 sin más detalle no permite atribuir la causa a la cuota ni a CORS. Si el navegador no entrega respuesta HTTP, red y CORS pueden ser indistinguibles. Ejecutar `node --test gemini.test.js` para simular los casos. Sigue pendiente reproducir la incidencia del usuario con su diagnóstico real.

## v34 · Camaleón monocromo 🦎⚫

Guardar ya no llama al proveedor. Diagnosticar usa el formulario como borrador, sin sustituir el perfil activo. Para conservar el resultado de chat y adjuntos hay que cerrar el informe y guardar con la misma clave, proveedor, URL y modelo. «Actualizar modelos» solo consulta el catálogo. Se retiró «Probar modelo».

Apariencia guarda los valores de tema, color, fuente y tamaño en localStorage bajo auto-typst.theme, .accent, .font y .fontSize. Los dos tipos de letra adicionales se empaquetan con Vite y solo afectan al editor. Las pestañas comparten una cuadrícula con desplazamiento interior. Pendiente verificar visualmente en pantalla pequeña. El servicio de previsualización no abrió el puerto en esta sesión.

## v35 · Elefante olvidadizo 🐘🧠

Archivo actual, Proyecto y conversiones de adjuntos incluyen compilationHistory con frecuencias acumuladas y fallos de IA separados. Se genera desde el registro en memoria y se evita duplicar el Markdown. Los mensajes pueden incluir nombres de archivos de otros capítulos. El historial crece con el proyecto y consume tokens. La prueba de conexión sigue aislada.

## v36 · Caracol impaciente 🐌⏱️

Opciones → Modelo IA guarda de 0 a 3 reintentos por perfil. Por defecto son tres además de la petición inicial. El chat conserva avisos y comprobaciones durante la conversación, fuera del contexto enviado al proveedor. Los fallos HTTP no desencadenan autocorrecciones.

El registro de compilación solo conserva propuestas de IA fallidas. Antes de registrar una edición fallida se compara con el original por archivo y mensaje, sin línea, una vez por petición. Es una aproximación si se intercambian errores idénticos o cambia el diagnóstico en cascada. El Markdown conserva el formato de estado v1. Se ignoran al leer los tres grupos antiguos de edición manual. Se regenera al registrar el próximo fallo o borrar el historial. No se asignan modelos ficticios a fallos heredados. Las pruebas de Node y la simulación del chat no requieren claves reales.

## v37 · Archivista caótico 🗂️🌪️

El árbol y Proyecto permiten crear carpetas vacías y subir archivos. OPFS conserva directorios en files.folders y ZIP los incluye. El borrado confirmado es local, mantiene main.typ y no modifica las referencias Typst. GitHub no replica borrados ni carpetas vacías. La simulación de almacenamiento cubrió creación, reapertura, eliminación y comprobación del contenido antes de borrar recursivamente.

## v38 · Fotógrafo invisible 📷👻

La flecha de imagen copia una llamada a image con ruta desde la raíz y ancho del 100 %. Si el portapapeles falla se selecciona el texto para copiar manualmente. El nombre sigue abriendo las opciones completas de imagen.

## v39 · Nómada sedentario 🧳🛋️

F2, clic derecho o pulsación larga sobre un nombre. Arrastrar archivos a otra carpeta o la raíz prepara el cambio para confirmar. Se protegen main.typ y el registro generado. OPFS copia primero y elimina el origen al final. No es una transacción atómica frente a un cierre inesperado. Se reabren los modelos movidos, que pierden su pila de deshacer. Se ajustan rutas literales comunes mediante patrones, no se resuelven expresiones dinámicas y GitHub conserva rutas anteriores.

## v40 · Pulpo manco 🐙🩹

Una clave configurada habilita el clip. Tanto las pruebas como los envíos reales registran automáticamente que hubo respuesta y el formato utilizado, sin evaluar la fidelidad de la lectura. No se hacen peticiones de prueba al guardar. El chat interpreta SVG como texto por defecto. Un modelo sin entrada visual puede trabajar con la estructura del SVG, pero no puede ver un JPEG por extracción de texto.

Cada adjunto tiene un hilo de hasta ocho intercambios en memoria. Se reenvía el adjunto en cada consulta de ese hilo. Rechazar conserva el hilo. Al aceptar, quitar o sustituir el archivo se libera su contexto. El destino automático reconoce peticiones de inserción y las conversiones crean un archivo por defecto. El selector manual prevalece. El botón de insertar respuesta prepara texto literal con #text, compila localmente y permite aceptar o cancelar sin consumir otra petición. La prueba de Chromium en e2e/ai-files.spec.js simula Gemini y verifica el contenido de main.typ en el ZIP después de dos rechazos.

## v41 · Caos ordenado 🌪️📐

Los cuatro paneles se controlan desde la barra lateral. En escritorio el doble clic maximiza y restaura, y se guardan las proporciones y la visibilidad en localStorage. En móvil se muestra un panel cada vez. El engranaje abre Apariencia, Editor, GitHub y Modelo IA. Para gestionar documentos se usa Proyecto → Abrir o Proyecto → GitHub.

La pestaña activa del editor y el documento de vista previa y PDF siguen siendo independientes. Los archivos .typ de la raíz aparecen directamente en la vista previa. Para un capítulo anidado, elige los tres puntos junto al archivo y Abrir en vista previa. El botón / restablece la raíz como destino de la creación y subida. El título del proyecto es informativo.

En el chat, Archivo actual y Proyecto delimitan el contexto. El destino automático se basa en la selección y en expresiones frecuentes de la petición. Para indicar otro destino, la forma de envío de un adjunto o abrir Avanzado, usa los tres puntos junto a Enviar. Los controles de selección internos se conservan para que el flujo de compilación y aceptación utilice los mismos valores.

## Mejora pendiente · Typst 0.15 y guía local para la IA

Propuesta aplazada el 20 de diciembre de 2026. El objetivo es reducir los errores de compilación de la IA y los reintentos sin añadir controles ni servicios externos. La v41 sigue usando `typst.ts` 0.7.0 con Typst 0.14.2, verificado mediante `sys.version`. El ejemplo mínimo de [typst-author/SKILL.md](https://github.com/apcamargo/typst-skills/blob/433372acabe4764020632317fe1ca914ce27a945/typst-author/SKILL.md) compiló con el motor actual. Queda por probar la actualización.

1. **Evaluar el motor por separado.** Al retomar, comprobar si ya hay una versión estable de `typst.ts` con Typst 0.15.1 o posterior. La [0.8.0-rc4](https://github.com/Myriad-Dreamin/typst.ts/releases/tag/v0.8.0-rc4) incluye 0.15.1. Probar en una rama aislada con compilador y renderizador de la misma versión. Verificar plantillas, bibliotecas, gráficos, partituras, VFS, diagnósticos, corrector, SVG y PDF. Comparar arranque y memoria y conservar una vía de vuelta a 0.7.0.
2. **Preparar una guía estática versionada.** La referencia de apcamargo usa Typst 0.15.0. No se encontró licencia explícita en la revisión consultada. Antes de redistribuir material, comprobar permisos o redactar una guía propia con ejemplos probados. Adaptar el flujo a WASM y al contrato JSON de Auto Typst. El modelo carece de acceso directo al sistema de archivos y a los comandos de terminal que presupone la guía.
3. **Seleccionar contexto en el navegador.** Mantener reglas breves en `src/ai/typst-instructions.js`. Complementar `src/ai/library.js` y `src/ai/byok-agent.js` con fragmentos locales pertinentes según petición y diagnóstico, respetando los paquetes disponibles y el ámbito elegido. Evitar enviar los 57 archivos de documentación en cada turno.
4. **Medir por separado el efecto de cada cambio.** Con el mismo modelo y peticiones, comparar la v41, el motor actualizado y el motor con la guía. Incluir tablas, ley de Coulomb, portadas, índices, conversión LaTeX y circuitos RLC. Medir compilación al primer intento, fidelidad al encargo, reintentos, errores repetidos, tokens y latencia.

## v42 · Silencio atronador 🤫📢

Fase A completada (06B, 15M, 17B, 28M). Los tres puntos y el clic derecho comparten menú. main.typ conserva su ruta. La duplicación de archivos genera un sufijo numérico. La preferencia de ortografía se guarda localmente por proyecto y ruta. Automático busca la primera declaración literal de idioma en #set text del archivo, después en main.typ y finalmente usa la preferencia global anterior o desactiva el corrector. No evalúa expresiones ni alterna entre idiomas dentro de un mismo archivo (16A). El panel filtra por gravedad y limita ortografía al archivo activo. Historial IA sigue separado.

GitHub al día compara los archivos con el último estado conocido mediante hashes locales, sin consultar la rama remota. Los cambios externos se detectan al operar con GitHub. Las carpetas vacías no se sincronizan. Las pruebas de GitHub usan respuestas simuladas.

## v43 · Mármol flexible 🪨🤸

Fase B (04A, 01M, 02M, 03B, 05M). Se evaluó Web Awesome para los controles comunes. La aplicación ya dispone de iconos Lucide, diálogos y botones nativos. Se mantienen esas dependencias y se comparten los controles en src/editor/shell.js y shell.css para evitar otro paquete de interfaz. Los paneles usan consultas de contenedor CSS. La cinta traslada los controles que no caben a un popover mediante ResizeObserver y reutiliza sus manejadores. El menú Ayuda abre Acerca de Auto Typst con autor y versión tomada del pie. En móvil se cambia de panel con la barra lateral.

## v44 · Acero esponjoso 🔩🧽

Icono y logotipo originales en public. El JPEG se carga al abrir Ayuda → Acerca de… y se encuadra por CSS.

## v0.45 · Brújula despistada 🧭🤪

Fase C (07M–12B). El árbol distingue el principal con una estrella. El menú de cada .typ permite elegirlo. La vista previa y el PDF siguen la pestaña de previsualización, independiente del editor. Al volver al proyecto se usa el principal. main.typ sigue siendo obligatorio en la raíz para ZIP y GitHub.

En src/editor/navigation.js se guardan en localStorage por identificador de proyecto el principal, las carpetas plegadas, el orden de las pestañas y el archivo activo. Son preferencias locales, no viajan dentro del ZIP. Cerrar una pestaña conserva el modelo y su historial de deshacer en memoria. Se mantiene una pestaña abierta. Botón derecho para cerrar las demás y arrastre para ordenar.

El esquema lee títulos escritos con signos = en el archivo activo, sin expandir inclusiones, macros ni títulos generados. Las dimensiones de las imágenes proceden del navegador. En SVG son las dimensiones intrínsecas que interpreta el navegador.

## v0.46 · Roble líquido 🌳💧

La carpeta / es el primer nodo del árbol y acepta archivos arrastrados. Su ruta interna es la cadena vacía. No admite renombrado, traslado ni borrado. Cada nivel coloca los archivos en orden alfabético natural y después las carpetas. El clic derecho utiliza las coordenadas del puntero, mientras que los puntos suspensivos anclan el menú al botón. La prueba de e2e/layout.spec.js comprueba ambos tipos de nodo y la raíz.

El esquema abierto comparte el espacio disponible a partes iguales con el árbol. Si se pliega, el árbol aprovecha el espacio libre. Ayuda → Acerca de… explica el almacenamiento local, la compilación en WASM y qué recibe el proveedor de IA.

## v0.47 · Telescopio miope 🔭🤓

Fase D. El contador de página permite escribir un número y pulsar Intro. Las miniaturas usan referencias SVG a las hojas ya saneadas. El lector mide las posiciones con getBoundingClientRect respecto a la vista previa porque las raíces SVG carecen de offsetTop. Guarda zoom, página, desplazamiento relativo y apertura de miniaturas en localStorage por proyecto y documento. Las preferencias no viajan en ZIP ni se suben a GitHub.

Para localizar el cursor se usa la diana o Ctrl + clic (Cmd + clic en Mac) en el editor. El doble clic sobre el texto de la vista abre el archivo y selecciona la palabra. El mapa se crea bajo demanda en src/editor/preview-map.js. Alinea palabras del SVG con la secuencia de fuentes, siguiendo inclusiones literales relativas y absolutas. Se lee textContent antes de retirar los elementos foreignObject. El salto se desactiva con una compilación desactualizada y durante la revisión de borradores.

La correspondencia es aproximada. No hay un mapa de origen completo del motor. Puede fallar con guiones de final de línea, repeticiones, columnas, fórmulas, macros e inclusiones dinámicas. Si no hay texto asociado se muestra un aviso. Para verificar los saltos y la persistencia, ejecutar preview-map.test.js y e2e/preview.spec.js.

Las dos tablas originales de propuestas y fases están en PLAN-MEJORAS.md. La fase E corresponde a la IA (23M, 24B, 25M y 26A). El corrector multilingüe 16A pertenece a la F.

## v0.48 · Imán distraído 🧲🤔

Ampliación de 19A. Un clic selecciona la llamada completa de imagen, figura, canvas de CeTZ o diagrama de Lilaq. En ecuaciones sueltas se selecciona el interior de los signos de dólar, incluidos los espacios. El contenedor exterior reconocido tiene preferencia, por ejemplo una imagen en una figura con pie. El texto mantiene el doble clic.

La primera pulsación sobre cada vista válida solicita al worker una compilación auxiliar en memoria. src/compiler/preview-regions.js usa las posiciones del árbol de sintaxis de typst.ts 0.7 y envuelve los bloques en enlaces temporales de esquema autotypst. src/editor/graphic-map.js lee sus rectángulos en una plantilla inerte y calcula las coordenadas de página. No se monta el SVG auxiliar ni se escriben los cambios en el proyecto. El mapa se reutiliza hasta cambiar la vista y se ignoran los resultados desactualizados.

Al actualizar el motor, verificar el formato de getAst y los rectángulos de enlace con preview-regions.test.js y e2e/graphics.spec.js. Los estilos personalizados de enlaces, las funciones propias que no usan las llamadas reconocidas y los cambios de composición en la copia auxiliar pueden impedir el salto. En ese caso sigue disponible el doble clic sobre texto.

## v0.49 · Orden caótico 📚🌀

Fase D.5. Consulta [ARQUITECTURA.md](ARQUITECTURA.md) para localizar los nuevos módulos, el alcance del chequeo de tipos y la evaluación de Wunderbaum. Sigue vigente el árbol nativo. Se conservan las rutas OPFS y los nombres de las preferencias. Las altas de varios archivos usan la cola de escritura por lotes. La comprobación de que una carpeta está libre incluye las carpetas implícitas sin hijos directos.

Antes de cambiar el chat, comprueba los avisos persistentes, el aislamiento de la conversación de cada adjunto y la aceptación o el rechazo de la propuesta. El caso simulado de DeepSeek con error de red y saldo insuficiente comprueba tres envíos explícitos. En v0.48 se reprodujo la expectativa obsoleta de cuatro llamadas. Guardar la clave no hace ninguna de esas peticiones.

La fase E sigue pendiente. La reorganización de los módulos de IA en D.5 no modifica la experiencia de revisión de propuestas en Monaco.

Verificación de D.5 en varias ejecuciones. Pasaron 48 casos de Node y 73 casos distintos de Chromium. En la tanda general pasaron 70 de 72. Se actualizaron y repitieron los dos casos que aún esperaban un panel sin filtros y errores manuales en el historial de IA. La prueba adicional de F2 y Supr pasó por separado. Tras separar la preparación y lectura HTTP se volvieron a ejecutar los casos de IA pertinentes y se eliminó un puerto fijo de la comprobación de Referer. Las pruebas usan proveedores simulados.

## v0.50 · Cerco infinito 🔒♾️

Fase E, 24B. El alcance determina permisos de edición. En una consulta ordinaria se envían los textos del proyecto incluso con una selección. La caché WeakMap de context.js solo reutiliza metadatos de imágenes localmente. Los reintentos vuelven a enviar el prompt con la corrección. La aplicación no conoce el contenido de la caché del proveedor ni contabiliza sus aciertos. Se mantiene la vía independiente para adjuntos.

La selección de Monaco tiene prioridad sobre el destino anterior, también con un adjunto. selection-bridge.js restaura el destino al quitar la selección. byok-agent.js impide crear archivos o editar fuera del alcance incluso en reintentos. Probar con scope.test.js y e2e/scope.spec.js. No habilitar el atajo de capítulos vacíos fuera del modo Proyecto. Pendientes 23M, 25M y 26A.

## v0.51 · Memoria olvidadiza 🧠🫥

E.1 completa. En byok-agent.js las partes que cambian con la conversación van después de los archivos. El proyecto se sigue enviando en cada consulta ordinaria. La aplicación no intenta averiguar qué conserva el servidor ni envía peticiones duplicadas. Los adjuntos conservan su propio contexto.

usage.js normaliza únicamente contadores de la última respuesta. El porcentaje de entrada reutilizada no mide el ahorro económico. Claude distingue entradas nuevas, lecturas y escrituras. En SSE hay que leer los eventos de consumo incluso después del último fragmento de texto. Probar con usage.test.js y el caso de Chromium «la IA respeta los dos lados de una selección».

Siguiente subfase E.2 con 23M, 25M y 26A. Conservar los límites de edición verificados en scope.test.js.

## v0.52 · Susurro estridente 🤫📣

Fase E.2 completa. El menú contextual de Monaco usa editor-actions.js y prepara el mensaje sin enviarlo. Las acciones se activan al conectar una IA, siempre que el chat esté libre y no haya adjuntos. Conservar los módulos de menú contextual y portapapeles en monaco-setup.js.

El chat y las marcas de Monaco reutilizan el mismo cálculo de diferencias. ai-review.js decora solo los modelos temporales de stage y recorre los bloques por archivo. El cierre de la revisión libera el listener antes de restaurar los originales. La barra sustituye a las migas de pan durante la revisión para mantener la altura del editor. La decisión afecta a todos los cambios juntos.

Verificar review.test.js, e2e/scope.spec.js y el caso de revisión conjunta de e2e/templates.spec.js. Pendiente F con autocompletado, ayuda contextual, corrección multilingüe y sugerencias ortográficas.

## v0.53 · Brújula despistada 🧭🙃

En selection-bridge.js el modo automático sin selección usa el archivo completo por defecto. El cursor requiere una petición explícita o elegir ese destino. El caso de e2e/scope.spec.js comprueba el contenido enviado al numerar páginas y resumir el documento. El proveedor es simulado.

## v0.54 · Ventana hermética 🪟🔒

En el árbol, un clic abre el editor y un doble clic abre también la vista previa del archivo Typst. En pantallas estrechas se muestra un panel cada vez. El ojo del editor abre o recompila el archivo activo. El menú contextual de cada pestaña permite abrir su vista. Cerrar la última pestaña de vista previa oculta el panel. Las demás se pueden reabrir sin tocar los modelos de Monaco. Los cierres se conservan en memoria durante la sesión. Pruebas en e2e/project-state.spec.js.

## v0.55 · Vigía dormido 🦉💤

Vite extrae la versión de #release y genera version.json. Mantener el formato vM.m y publicar dist completo. El aviso compara versiones numéricas al recuperar visibilidad, tras un minuto sin actividad, al recuperar conexión y cada 30 minutos en primer plano. Se evitan comprobaciones repetidas en diez segundos. La actualización es manual, espera al guardado local y bloquea solicitudes, revisiones y borradores del chat.

El comparador se importa estáticamente para evitar la petición diferida de libesm de una publicación antigua. Si falla el cálculo se muestran ambos textos completos. IncompleteResponse consume el mismo presupuesto de reintentos que los fallos de compilación. Pruebas en e2e/update.spec.js y scope.test.js.

## v0.56 · Camaleón monocromo 🦎⚫

ai-review.js muestra las líneas retiradas en zonas visuales de Monaco independientes del modelo. Al cambiar de archivo se desmontan y reconstruyen. Las líneas nuevas y sustituidas se resaltan en verde. La prueba de revisión conjunta de e2e/templates.spec.js comprueba los colores y la limpieza tras aceptar o cancelar.
