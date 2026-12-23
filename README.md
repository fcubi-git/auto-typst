# Auto Typst

[Acceder a la aplicación](https://auto-typst.perkycaramel32.chatgpt.site/) · [Guía para retomar el proyecto](RETOMAR.md) · [Arquitectura y pruebas](ARQUITECTURA.md)

Editor de Typst en el navegador con Monaco, compilador WASM local, vista SVG, PDF, proyectos ZIP y corrector en tres idiomas. No hace falta una clave para editar o compilar.

Usa Node 22.12+ o 24. Ejecuta `npm ci` y `npm run dev`. Para probar la versión estática ejecuta `npm run build` y `npm run preview`.

Pulsa **Alt** o **F10** para abrir Proyecto. Usa las flechas para recorrer los menús y **Esc** para volver al editor. Algunos navegadores reservan estos atajos.

- **Proyecto** permite crear, abrir y guardar proyectos y copias, importar o exportar ZIP y descargar PDF.
- **Edición** permite crear un archivo o una carpeta con su primer archivo Typst. **Subir archivos** añade recursos a la raíz del proyecto sin sobrescribir los existentes. Para colocar una imagen en el texto usa **Insertar → Imagen**.
- **Edición** incluye deshacer, rehacer, buscar y reemplazar en el archivo activo.
- **Insertar** ofrece ecuaciones, tablas, imágenes, gráficos, bloques de código, índices y saltos de página. **Ecuación** convierte la selección en una fórmula Typst o inserta un ejemplo editable.
- **Ver** organiza el editor, la vista previa y el chat. En pantallas estrechas se muestra un panel cada vez. **Modo concentración** oculta las barras auxiliares. Pulsa Esc o el botón de salida para recuperar la disposición anterior.

La cinta modifica la sintaxis Typst del texto seleccionado o de las líneas activas. Incluye deshacer, rehacer, títulos, listas, alineación, código en línea y en bloque, imágenes, tablas y saltos de página. Usa la barra izquierda para alternar archivos, editor, vista continua y asistente. Los botones verdes con una marca lateral indican qué paneles están abiertos. El engranaje de la barra izquierda abre **Opciones**. Puedes activar el modo oscuro sin configurar la IA. La hoja y el PDF conservan los colores del documento. El robot abre el asistente. El desplegable del diccionario está en la barra inferior.

Las excepciones de ortografía están en [diccionario.txt](src/spellcheck/diccionario.txt). Añade una palabra por línea bajo ES-ES, EN-GB o CA-ES y vuelve a compilar. El corrector y el recuento de palabras usan el análisis de Typst del archivo activo. En `#align(center)[Hola]` solo se revisa «Hola». También se revisan celdas, títulos y pies escritos entre corchetes. Quedan fuera los identificadores, argumentos de código, cadenas entre comillas en código, comentarios, ecuaciones y bloques de código literal. Si escribes `#rect(witdh: 2cm)`, el compilador indicará el parámetro incorrecto. Se escribe `width`.

El selector inferior permite elegir español, inglés o valenciano. Es independiente del diccionario. Cambiar de idioma recarga la aplicación y conserva los archivos. **Proyecto → Nuevo** permite crear un **Proyecto en blanco** con numeración de páginas y una guía de fuentes o elegir **Plantilla**. Hay siete plantillas integradas en el idioma de la interfaz.

### Galería de plantillas

**Compartidas** lee la [rama pública de plantillas](https://github.com/fcubi-git/auto-typst/tree/plantillas) al abrir la galería. Pulsar una tarjeta crea una copia independiente. Tus compañeros no necesitan una cuenta de GitHub. Si falla GitHub se muestran las últimas copias guardadas en el navegador o las **Integradas**. Los proyectos ya creados se mantienen intactos.

**Mis plantillas** contiene las copias privadas del perfil y dispositivo actuales. Para añadir una, elige **Edición → Guardar como plantilla…**. Exporta también un ZIP antes de borrar los datos del navegador.

Para actualizar el examen compartido, conecta GitHub como propietario con permiso de escritura sobre el repositorio configurado. Abre **Proyecto → Nuevo → Plantilla → Compartidas**. Pulsa **Editar plantilla base** bajo Examen y confirma la creación del borrador. Edita el proyecto y pulsa **Guardar plantilla base → Confirmar publicación**. El guardado local y la aceptación de propuestas de IA nunca publican cambios por sí solos. Si el token era temporal tendrás que volver a conectar tras abrir el borrador. El diálogo de publicación también permite eliminar la base previa confirmación. El borrador local se conserva.

Para crear una base nueva usa **Edición → Guardar como plantilla…** y marca **Publicar en la colección compartida**. Todos los archivos se harán públicos. Revisa antes las imágenes, los datos personales y cualquier material de evaluación. Cada idioma tiene su propia carpeta. Los cambios en español no se traducen automáticamente.

Un fork puede configurar `templatesRepository` y `templatesBranch` en `public/config.json`. Copia la rama de plantillas al repositorio público que controles. Usa una carpeta por idioma y plantilla, por ejemplo `es/examen/main.typ`. La interfaz de administración requiere que la cuenta de GitHub sea propietaria del repositorio personal y tenga escritura. GitHub decide los permisos efectivos. Evita conceder escritura a terceros en ese repositorio si deben tener solo lectura.

La plantilla **Examen** muestra la cabecera original del IES El Vinalopó únicamente en la primera página. El proyecto conserva la imagen en `imagenes/`. El espacio de respuesta queda en blanco. Las cuatro preguntas suman diez puntos y la numeración se ajusta al número de hojas. Para añadir un ejercicio utiliza `#question(5, 2)[Enunciado]` y ajusta la puntuación.

**Rúbrica de práctica** incluye una matriz de evaluación del montaje y la comprobación de un circuito RLC y una segunda hoja para anotar las calificaciones de 20 estudiantes. Escribe entre 0 y 2 puntos por dimensión y suma los cinco valores a mano. Puedes cambiar el número de filas en `#let students = 20`.

En **Piano a dos manos**, el fragmento del *Himno a la alegría* está en A4 horizontal. En `main.typ`, edita la melodía en `right` y los acordes en `left`. El archivo `piano.typ` genera los pentagramas en clave de sol y de fa en cuarta línea. Scoryst convierte la notación MEI en una partitura vectorial.

En **Libro con capítulos**, edita el título y la autoría en `main.typ`. Los capítulos se guardan en `capitulos/01.typ`, `02.typ` y `03.typ`. Para añadir otro crea `capitulos/04.typ`, deja marcada la inclusión en el maestro y empieza el archivo con `= Título del capítulo`. El índice y la numeración se actualizan automáticamente.

Los proyectos nuevos usan A4. Para modificar el papel edita `#set page` en el documento. El maestro es `main.typ`. Al crear un capítulo, deja marcada la opción de incluirlo para verlo en la vista previa y el PDF.

**Insertar imagen** admite PNG, JPEG y SVG. Elige el ancho en porcentaje del espacio de texto, la posición y, si quieres, un marco fino y texto alternativo. La imagen se guarda en `imagenes/` dentro del proyecto. Pulsa su nombre en el árbol para volver a usarla.

**Insertar tabla** permite elegir dimensiones, cabecera, cuadrícula, filas alternas, líneas horizontales o ausencia de bordes. El ancho y la posición se aplican a la tabla completa. La alineación y el espaciado de las celdas se eligen por separado.

**Formato avanzado** y **Pie y numeración** se abren cuando los necesitas. Las imágenes, tablas y los ejemplos de la galería se insertan sin pie ni número por defecto. Puedes añadir una descripción, activar un contador o combinar ambos. Elige Figura, Tabla, Gráfico, Esquema o Partitura. Cada categoría mantiene su serie. Desmarca **Incluir en el índice** si quieres conservar el número y omitir la entrada.

**Índices** está junto al botón de gráficos. Coloca el cursor donde quieras el índice. Selecciona **Tabla de contenido** y elige cuántos niveles de títulos mostrar. Puedes incluir también uno o varios índices por categoría. Typst calcula los números de página y recoge los capítulos enlazados desde `main.typ`. Para generar solo un índice de figuras, desmarca la tabla de contenido y marca **Índice de figuras**.

**Insertar gráfico** abre la galería. Pulsa una miniatura para ver la vista previa y elige **Insertar** para añadir el código Typst editable. **Volver** regresa a la galería sin modificar el proyecto. El ancho inicial es el 80 % del texto. La numeración propone Figura para los gráficos y esquemas y Partitura para el ejemplo musical. Hay ejemplos de funciones, ondas, barras, dispersión, fasores, geometría y CSV. Puedes escribir también `#import "@preview/lilaq:0.6.0" as lq` o `#import "@preview/cetz:0.5.2"`. Son paquetes comunitarios de Typst Universe incluidos en la web. El navegador los carga cuando se usan y compila automáticamente la vista y el PDF. Otras versiones requieren añadirlas al registro local.

Para **Datos CSV**, elige datos de ejemplo, un archivo del proyecto o **Subir CSV…** y pulsa la miniatura. Usa texto UTF-8 con cabecera, comas entre columnas y punto para decimales. El ejemplo lee las dos primeras columnas como números. Solo al pulsar **Insertar**, los archivos nuevos se guardan en `datos/` y viajan con el proyecto en ZIP y GitHub. Deshacer quita el código insertado y conserva el archivo.

**Ideas** junto a Enviar ofrece diez mensajes editables. Puedes pedir una partitura a una línea, una guía de atajos de Windows, una octava de piano con el acorde de do mayor o un invernadero con control automático. El botón añade el texto al borrador. Pulsa Intro cuando quieras enviarlo a tu proveedor. Para una propuesta con paquetes, **Ver propuesta** muestra el documento compilado antes de aceptar o rechazar el cambio. Conviene revisar también el contenido técnico.

**Insertar gráfico** incluye estos ocho ejemplos adicionales. Se pueden usar sin clave de IA. Sitúa el cursor en una línea libre, fuera de otra instrucción.

| Paquete de Typst Universe | Ejemplo editable |
| --- | --- |
| [Scoryst 0.2.0](https://typst.app/universe/package/scoryst/) | Escala en un pentagrama horizontal con notación ABC |
| [Keyle 0.3.0](https://typst.app/universe/package/keyle/) | Atajos de Windows en una tabla |
| [Fletcher 0.5.8](https://typst.app/universe/package/fletcher/) | Ciclo del método científico |
| [Zap 0.6.0](https://typst.app/universe/package/zap/) | Circuito RLC serie de corriente alterna |
| [Digidraw 0.9.2](https://typst.app/universe/package/digidraw/) | Cronograma de una puerta AND |
| [Circuiteria 0.2.1](https://typst.app/universe/package/circuiteria/) | Sensor, conversor analógico-digital y procesador |
| [K-mapper 1.4.0](https://typst.app/universe/package/k-mapper/) | Agrupación de cuatro celdas en un mapa de Karnaugh |
| [Pintorita 0.1.4](https://typst.app/universe/package/pintorita/) | Diagrama UML de una petición web |

La primera compilación de Pintorita puede tardar varios segundos. Los paquetes se conservan en memoria durante la sesión. En Monaco, coloca el cursor junto a cualquiera de los signos `()`, `[]` o `{}` para identificar su pareja en amarillo. El resaltado distingue fórmulas, comandos, referencias, cadenas, comentarios y bloques de código.

**PDF** en la vista previa y **Proyecto → Descargar PDF** generan el documento. Si el navegador bloquea la descarga automática, usa **Descargar PDF** o **Abrir PDF** en el aviso. Si hay un error de compilación, puedes descargar la última versión válida de la sesión cuando esté disponible.

Espera a que aparezca **Guardado local** antes de cerrar. Al volver con la misma dirección, dispositivo y perfil, el navegador abre el último proyecto. Pulsa ese indicador para descargar una copia ZIP. Los datos pueden perderse si borras el almacenamiento del navegador o cierras una sesión privada.

## Mis proyectos

- **Ctrl+O** abre el explorador. Busca por nombre o destino, recupera el proyecto anterior o abre una carpeta de GitHub.
- **Ctrl+S** guarda en GitHub. Si ya hay sesión y el proyecto está vinculado a una carpeta de un repositorio privado, actualiza esa carpeta directamente. El primer envío y los destinos públicos requieren confirmar el destino. El autoguardado local sigue funcionando sin conexión.

Abre **Proyecto → Abrir…** o pulsa el nombre encima del árbol de archivos. Puedes cambiar de proyecto y renombrarlo. Se muestran la fecha de modificación, el destino y el estado de cada copia. **Guardado en GitHub** indica que los archivos locales coinciden con la última copia conocida. La lista funciona sin consultar la red.

**Proyecto → Guardar copia como…** (Ctrl+Mayús+S) crea un proyecto independiente con todos los archivos y lo activa. Elige **Guardar solo aquí** o **Guardar en GitHub** y confirma una carpeta nueva. Cada plantilla, proyecto en blanco e importación ZIP crea un proyecto independiente con un nombre único. El ZIP requiere `main.typ` en la raíz. **Recuperar proyecto anterior** permite volver al último proyecto. Exporta un ZIP antes de cambiar de dominio, perfil o dispositivo.

En **Opciones → Configuración de IA → Gemini**, introduce la clave o reutiliza la que ya está activa. Pulsa **Actualizar modelos**, elige un modelo y guarda. Para conexiones nuevas el modelo inicial es `gemini-flash-latest`. Si ya tenías un modelo guardado, comprueba que sigue disponible en el catálogo de tu cuenta. La actualización consulta a Google sin enviar archivos ni mensajes. La lista indica compatibilidad con generación de contenido. Los permisos, el precio y la cuota dependen del proyecto de Google. Si tu selección no aparece, se conserva en **Otro modelo…**.

**Probar modelo** envía un saludo breve al modelo seleccionado de Gemini o DeepSeek sin adjuntar el documento. Puede consumir cuota. Si falla, revisa el aviso de clave, restricciones, modelo o cuota. Si has compartido una clave, revócala y crea una nueva en [Google AI Studio](https://aistudio.google.com/apikey). Evita incluir claves en el chat.

El indicador de espera distingue la respuesta de la IA de la compilación local. **Detener** cancela la espera y conserva la pregunta. Una solicitud que haya llegado al proveedor puede consumir cuota igualmente.

La IA es opcional. Pulsa **Intro** para enviar y **Mayús + Intro** para escribir otra línea. Puedes preguntar sin editar. El botón **+** borra la conversación. El chat y el historial de deshacer se pierden al recargar.

**Alcance de los cambios** limita lo que la IA puede modificar. Con una selección, los dos botones se desactivan y se muestra el intervalo. Puedes sustituir el fragmento o completarlo conservando el texto original. Al quitar la selección vuelve el alcance anterior. **Archivo actual** trabaja por defecto con todo el archivo activo. Para insertar en una posición concreta, escribe «en el cursor» o elige **Insertar en el cursor** desde las opciones de envío. Usa **Proyecto** para modificar varios archivos Typst o crear otros nuevos. La acción explícita de creación también habilita ese alcance. Revisa las diferencias y acepta o cancela la propuesta.

**Menú de IA en Monaco**. Con la IA conectada y sin adjuntos, pulsa el botón derecho para abrir el chat. Selecciona texto para pedir una explicación, corrección o continuación. El menú prepara el mensaje y conserva tu borrador. Revísalo y pulsa Intro para enviarlo.

**Revisión en el editor**. El texto retirado aparece en rojo sobre la propuesta en verde. Las líneas rojas son solo una referencia visual. Las flechas sobre el código recorren los bloques de todos los archivos. El contador indica las líneas añadidas y retiradas en cada bloque. Despliega la comparación del chat para leer el texto anterior. Aceptar y cancelar afectan a la propuesta completa.

**Datos enviados**. En cada consulta normal y cada reintento, el proveedor recibe los archivos textuales del proyecto, incluidos los SVG, los metadatos de imágenes disponibles, las importaciones detectadas, los fallos de propuestas de IA y hasta ocho intercambios recientes del hilo. Esto también sucede al seleccionar una palabra. Evita guardar datos sensibles en el proyecto. El chat con adjunto emplea una vía separada. No se envían diferencias incrementales ni se consulta la caché del proveedor.

### Diagnóstico y dictado

El botón **Avanzado** del chat muestra el proveedor, modelo, estado HTTP si hubo respuesta y duración de la última petición. Si el proveedor lo comunica, muestra también los tokens de entrada, salida y caché. El porcentaje indica qué parte de la entrada se reutilizó. Un dato ausente se omite. Estas cifras corresponden a la última llamada, sin sumar los intentos previos. Auto Typst coloca el contexto estable al principio para favorecer su reutilización sin duplicar consultas. La caché y el precio dependen del proveedor. **Copiar diagnóstico** separa los datos técnicos del contenido. **Prompt completo** contiene las instrucciones y el contexto de la última petición, que puede incluir texto personal. Revisa todo antes de compartirlo. El botón **+** borra el diagnóstico y el chat. **Comprobar PDF** repite la prueba de lectura y puede consumir cuota.

Pulsa el micrófono para dictar en el idioma de la interfaz. Revisa la transcripción y pulsa Intro para enviarla. El reconocimiento depende del navegador y puede usar un servicio de voz externo. El proveedor de IA recibe el texto al enviar el mensaje.

### Adjuntar al chat

Al conectar un modelo, Auto Typst comprueba en segundo plano si lee un PDF generado localmente con seis cifras aleatorias. No incluye datos del proyecto. Esta llamada puede consumir cuota. La aplicación recuerda el éxito junto con la configuración de IA. El clip permanece deshabilitado si falta la clave, durante la prueba o si la lectura falla. Para reintentar tras un fallo de conexión vuelve a guardar la configuración. La integración actual de DeepSeek solo admite texto y deja el clip deshabilitado.

1. Pulsa **Adjuntar** y elige un archivo. El selector admite cualquier extensión. Elige entre enviar el original cuando el proveedor lo permite o extraer texto en el navegador. Un PDF leído correctamente no garantiza que el modelo acepte otros formatos.
2. Escribe «Convierte este archivo a Typst». Por defecto se propone un nuevo `.typ` junto al archivo activo. Si prefieres un fragmento, elige **Insertar en el cursor** antes de enviar. Puedes preguntar por el contenido sin pedir cambios.
3. Revisa las diferencias y acepta o rechaza. Si el proveedor rechaza el original, cambia a extracción de texto y vuelve a enviar. El adjunto permanece en el chat hasta quitarlo, terminar la propuesta o cambiar la configuración. No se guarda con el proyecto.

Se envían la petición y el adjunto o su texto al proveedor. Se incluyen la conversación sobre ese adjunto y los fallos de propuestas de IA. Se excluyen los demás documentos del proyecto. Si hay una selección solo se puede sustituir ese fragmento. El límite local es de 20 MB y 200 000 caracteres extraídos. La extracción admite texto UTF-8, incluidos Markdown, LaTeX y código, PDF con texto, DOCX, ODT, XLS y XLSX. Puede perder imágenes, fórmulas o diseño. No incluye OCR. Comprueba los datos antes de compartir el resultado.

### Crear archivos desde el chat

- Con la IA configurada, selecciona **Proyecto** y prueba «crea tres capítulos vacíos en tres archivos de nombres consecutivos y extensión .typ». Auto Typst reconoce esta petición en español y prepara los archivos localmente, sin consultar al proveedor. Los nombres empiezan en `capitulo1.typ` o continúan la numeración existente. Los capítulos se crean vacíos en la carpeta del archivo activo. Usa el botón de inclusión del árbol cuando quieras incorporarlos a `main.typ`.
- Para un solucionario, abre el examen y elige **Ideas → Crear solucionario del examen**. Revisa el mensaje y pulsa Intro. El modo **Crear archivo desde el actual** también permite pedir otras variantes.
- Pulsa el nombre de cada archivo para desplegar o cerrar sus diferencias. Puedes volver a consultarlas en la conversación. **Aceptar** guarda la propuesta en el proyecto. **Cancelar cambio** deja el proyecto intacto. Si el nombre está ocupado, se añade un sufijo. La compilación comprueba la sintaxis. Revisa los cálculos antes de usar las soluciones.
- En **Vista y PDF** elige qué archivo se compila y descarga. Una copia con contenido se muestra en el editor antes de aceptarla. Al recargar se vuelve a `main.typ`. El ZIP, la publicación de plantillas y el guardado en GitHub incluyen todos los archivos del proyecto, también el solucionario. Para compartir únicamente el examen, descarga su PDF.

DeepSeek recibe solicitudes directas desde el navegador. Si se interrumpe la conexión, el mensaje se conserva para que decidas si lo reenvías. Comprueba **Opciones → Configuración de IA → DeepSeek → Probar modelo** antes de repetir una petición extensa.

## Guardar en GitHub

1. Abre **Proyecto → Guardar**. Usa un repositorio existente de GitHub.com con al menos un commit. Puedes inicializarlo con un README.
2. Pulsa **Crear token en GitHub**. Elige el propietario y **Only select repositories** para limitarlo al repositorio de destino. Comprueba el permiso **Contents → Read and write** y la caducidad sugerida de 30 días. Una organización puede exigir aprobación.
3. Pega el token únicamente en el campo **Token personal** de Auto Typst y pulsa **Comprobar conexión**. Verifica el usuario. La escritura depende también de los permisos y las reglas de la rama.
4. Selecciona o escribe `propietario/repositorio`, pulsa **Cargar ramas** y comprueba la visibilidad. Elige una rama existente y una carpeta nueva. En un repositorio público cualquier persona podrá ver los archivos.
5. Escribe un mensaje opcional y pulsa **Guardar en GitHub**. El enlace **Ver commit** abre la versión guardada. El primer envío incluye todo el proyecto local, incluidas las imágenes y los archivos importados. Los siguientes envían únicamente los archivos modificados.

En **Opciones → GitHub** puedes guardar repositorio, rama y carpeta raíz. Por ejemplo, con la raíz `examenes`, un proyecto nuevo llamado «Motores eléctricos» propone `examenes/motores-electricos`. Los proyectos vinculados conservan su propio destino aunque cambies el nombre local. Para documentos personales, usa un repositorio privado separado del código de la aplicación.

**Proyecto → Abrir… → Abrir desde GitHub** permite elegir un repositorio y una rama. Pulsa **Explorar proyectos** y elige una carpeta con `main.typ`. Se crea una copia local vinculada sin sustituir otros proyectos. La búsqueda recorre toda la rama y admite una carpeta independiente por proyecto, hasta 50 MiB. Si ya hay una copia local y quieres seguir editándola, ábrela desde **Mis proyectos**.

El guardado es manual. Si otra persona cambia la misma carpeta, revisa los cambios en GitHub antes de continuar. Puedes abrir otra copia o guardar en una carpeta nueva. Los cambios en proyectos vecinos de la misma rama permiten continuar si se comprueba que la carpeta vinculada sigue intacta. La app no fusiona ni borra archivos remotos.

La barra inferior y el pie de Opciones identifican la versión publicada con un número, un apodo y dos emojis.

## Credenciales

**Recordar token en este dispositivo** viene marcado por defecto. Tras comprobar la conexión, el token de GitHub se guarda sin cifrar en este perfil del navegador. En equipos compartidos desmarca la casilla antes de conectar. Puedes cambiarla con la sesión abierta. **Desconectar GitHub** borra el token guardado.

Pulsa **Guardar** para activar cada proveedor. Auto Typst mantiene una clave y un modelo por proveedor. Al volver a elegirlo puedes dejar el campo vacío si se indica que la clave está disponible. **Borrar clave** olvida únicamente el proveedor seleccionado. Para cambiar la dirección del proveedor genérico debes introducir su clave de nuevo.

Cada clave de IA se olvida al recargar o cerrar salvo que marques **Recordarme en este dispositivo**. Cambiar el idioma o cambiar de proyecto también recarga la página. **Mantener la sesión iniciada** conserva las credenciales activas sin cifrar en el almacenamiento local. Úsalo solo en un perfil de confianza. La configuración recordada por la versión 15 se migra automáticamente a su proveedor.

El botón **Cerrar sesión** en la barra izquierda permite borrar todas las claves de IA, el token de GitHub y el chat en las pestañas de Auto Typst del mismo perfil y origen. Se conservan los documentos, el destino y las preferencias. El aviso al cerrar la pestaña es genérico y el navegador puede omitirlo. Usa el botón antes de salir en equipos compartidos. Para revocar el token acude a [GitHub](https://github.com/settings/personal-access-tokens). Las claves de IA se revocan en el proveedor correspondiente.

### Actualizaciones

Publica el directorio dist completo, incluido version.json, en el alojamiento estático. Conviene configurar la revalidación de index.html y version.json. Auto Typst comprueba si hay novedades al volver a la pestaña, al retomar la actividad tras un minuto y cada 30 minutos. Pulsa Actualizar para recargar. El chat y el historial de deshacer se perderán al recargar.

Si el proveedor devuelve una respuesta incompleta, el chat avisa y vuelve a intentarlo dentro del límite configurado para la petición. Cada reintento puede consumir cuota.
