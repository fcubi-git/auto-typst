# Auto Typst

[Acceder a la aplicación](https://auto-typst.perkycaramel32.chatgpt.site/) · [Guía para retomar el proyecto](RETOMAR.md)

Editor de Typst en el navegador con Monaco, compilador WASM local, vista SVG, PDF, proyectos ZIP y corrector en tres idiomas. No hace falta una clave para editar o compilar.

Usa Node 22.12+ o 24. Ejecuta `npm ci` y `npm run dev`. Para probar la versión estática ejecuta `npm run build` y `npm run preview`.

La cinta modifica la sintaxis Typst del texto seleccionado o de las líneas activas. Incluye deshacer, rehacer, títulos, listas, alineación, código en línea y en bloque, imágenes, tablas y saltos de página. Usa la barra izquierda para alternar archivos, editor, vista continua y asistente. Los botones verdes con una marca lateral indican qué paneles están abiertos. El engranaje de la barra izquierda abre **Opciones**. Puedes activar el modo oscuro sin configurar la IA. La hoja y el PDF conservan los colores del documento. El robot abre el asistente. El desplegable del diccionario está en la barra inferior.

El selector inferior permite elegir español, inglés o valenciano. Es independiente del diccionario. Cambiar de idioma recarga la aplicación y conserva los archivos. **Archivo → Nuevo proyecto** permite crear un **Proyecto en blanco** con numeración de páginas y una guía de fuentes o elegir **Plantilla**. Hay seis opciones en el idioma de la interfaz.

En **Examen**, selecciona un PNG o JPG en **Cabecera del examen** antes de pulsar la miniatura para usarlo en todas las páginas. El proyecto conserva la imagen en `imagenes/`. Las cuatro preguntas suman diez puntos y la numeración se ajusta al número de hojas. Para añadir un ejercicio utiliza `#question(5, 2)[Enunciado]` y ajusta la puntuación.

En **Piano a dos manos**, el fragmento del *Himno a la alegría* está en A4 horizontal. En `main.typ`, edita la melodía en `right` y los acordes en `left`. El archivo `piano.typ` genera los pentagramas en clave de sol y de fa en cuarta línea. Scoryst convierte la notación MEI en una partitura vectorial.

En **Libro con capítulos**, edita el título y la autoría en `main.typ`. Los capítulos se guardan en `capitulos/01.typ`, `02.typ` y `03.typ`. Para añadir otro crea `capitulos/04.typ`, deja marcada la inclusión en el maestro y empieza el archivo con `= Título del capítulo`. El índice y la numeración se actualizan automáticamente.

Los proyectos nuevos usan A4. Para modificar el papel edita `#set page` en el documento. El maestro es `main.typ`. Al crear un capítulo, deja marcada la opción de incluirlo para verlo en la vista previa y el PDF.

**Insertar imagen** admite PNG, JPEG y SVG. Elige el ancho en porcentaje y confirma la inserción. La imagen se guarda en `imagenes/` dentro del proyecto. Pulsa su nombre en el árbol para volver a usarla. **Insertar tabla** permite elegir las dimensiones, activar la fila de cabecera y escribir los datos antes de crear la tabla.

**Insertar gráfico** está junto a la tabla. Sitúa el cursor en el documento o capítulo y pulsa una miniatura para insertar código Typst editable. Hay ejemplos de funciones, ondas, barras, dispersión, fasores, geometría y CSV. Puedes escribir también `#import "@preview/lilaq:0.6.0" as lq` o `#import "@preview/cetz:0.5.2"`. Son paquetes comunitarios de Typst Universe incluidos en la web. El navegador los carga cuando se usan y compila automáticamente la vista y el PDF. Otras versiones requieren añadirlas al registro local.

Para **Datos CSV**, elige datos de ejemplo, un archivo del proyecto o **Subir CSV…** y pulsa la miniatura. Usa texto UTF-8 con cabecera, comas entre columnas y punto para decimales. El ejemplo lee las dos primeras columnas como números. Los archivos nuevos quedan en `datos/` y viajan con el proyecto en ZIP y GitHub. Deshacer quita el código insertado y conserva el archivo.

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

**PDF** en la vista previa y **Archivo → Exportar PDF** generan el documento. Si el navegador bloquea la descarga automática, usa **Descargar PDF** o **Abrir PDF** en el aviso. Si hay un error de compilación, puedes descargar la última versión válida de la sesión cuando esté disponible.

Espera a que aparezca **Guardado local** antes de cerrar. Al volver con la misma dirección, dispositivo y perfil, el navegador abre el último proyecto. Pulsa ese indicador para descargar una copia ZIP. Los datos pueden perderse si borras el almacenamiento del navegador o cierras una sesión privada.

Antes de cargar una plantilla, crear un proyecto, recuperar otro o importar un ZIP puedes cancelar o descargar una copia. **Archivo → Recuperar proyecto anterior** intercambia el proyecto actual con el anterior. Se conserva un solo proyecto anterior. Exporta un ZIP antes de cambiar de dominio, perfil o dispositivo. El ZIP requiere `main.typ` en la raíz y al importarlo se reemplaza el proyecto actual.

La IA es opcional. Pulsa **Intro** para enviar y **Mayús + Intro** para escribir otra línea. Puedes preguntar sin editar. El proveedor recibe la instrucción, el archivo activo completo y hasta ocho intercambios recientes de ese archivo. El botón **+** del chat borra la conversación. El chat y el historial de deshacer se pierden al recargar. Puedes insertar en el cursor, añadir al final o editar el archivo mediante cambios puntuales. Con texto seleccionado, elige **Editar selección** para sustituirlo o **Completar selección** para conservarlo y continuar justo después. El resto del proyecto se usa localmente para comprobar la compilación. La propuesta se compila y se muestra para aceptar o rechazar antes de escribir en el editor. Usa solo endpoints de confianza.

## Guardar en GitHub

1. Abre **GitHub** en la barra superior o **Archivo → Guardar en GitHub**. Usa un repositorio existente de GitHub.com con al menos un commit. Puedes inicializarlo con un README.
2. Pulsa **Crear token en GitHub**. Elige el propietario y **Only select repositories** para limitarlo al repositorio de destino. Comprueba el permiso **Contents → Read and write** y la caducidad sugerida de 30 días. Una organización puede exigir aprobación.
3. Pega el token únicamente en el campo **Token personal** de Auto Typst y pulsa **Comprobar conexión**. Verifica el usuario. La escritura depende también de los permisos y las reglas de la rama.
4. Selecciona o escribe `propietario/repositorio`, pulsa **Cargar ramas** y comprueba la visibilidad. Elige una rama existente y una carpeta nueva. En un repositorio público cualquier persona podrá ver los archivos.
5. Escribe un mensaje opcional y pulsa **Guardar en GitHub**. El enlace **Ver commit** abre la versión guardada. El primer envío incluye todo el proyecto local, incluidas las imágenes y los archivos importados. Los siguientes envían únicamente los archivos modificados.

El guardado es manual. Si la rama cambia externamente, la app se detiene. Revisa los cambios en GitHub y, si necesitas otra copia, elige una carpeta nueva después de volver a cargar las ramas. La app no fusiona, descarga ni elimina archivos remotos. El guardado local y la descarga de ZIP siguen disponibles sin conexión a GitHub.

## Credenciales

Cada credencial se olvida al recargar o cerrar salvo que marques **Recordarme en este dispositivo**. Cambiar el idioma o reemplazar el proyecto también recarga la página. **Mantener la sesión iniciada** conserva las credenciales activas sin cifrar en el almacenamiento local. Úsalo solo en un perfil de confianza. Si hay una clave de IA de la versión anterior, la aplicación pregunta si deseas conservarla, usarla temporalmente o borrarla.

El botón **Cerrar sesión** en la barra izquierda permite borrar las dos credenciales y el chat en las pestañas de Auto Typst del mismo perfil y origen. Se conservan los documentos, el destino y las preferencias. El aviso al cerrar la pestaña es genérico y el navegador puede omitirlo. Usa el botón antes de salir en equipos compartidos. Para revocar el token acude a [GitHub](https://github.com/settings/personal-access-tokens). Las claves de IA se revocan en el proveedor correspondiente.
