# Auto Typst

[Acceder a la aplicación](https://auto-typst.perkycaramel32.chatgpt.site/) · [Guía para retomar el proyecto](RETOMAR.md)

Editor de Typst en el navegador con Monaco, compilador WASM local, vista SVG, PDF, proyectos ZIP y corrector en tres idiomas. No hace falta una clave para editar o compilar.

Usa Node 22.12+ o 24. Ejecuta `npm ci` y `npm run dev`. Para probar la versión estática ejecuta `npm run build` y `npm run preview`.

La cinta modifica la sintaxis Typst del texto seleccionado o de las líneas activas. Incluye deshacer, rehacer, títulos, listas, alineación, código en línea y en bloque, imágenes, tablas y saltos de página. Usa la barra izquierda para alternar archivos, editor, vista continua y asistente. Los botones verdes con una marca lateral indican qué paneles están abiertos. Configura la IA con el engranaje y el diccionario en la barra inferior.

El selector inferior permite elegir español, inglés o valenciano. Es independiente del diccionario. Cambiar de idioma recarga la aplicación y conserva los archivos. **Archivo → Plantillas** muestra un informe con portada, una carta, una programación didáctica, un examen y un libro con capítulos en el idioma de la interfaz.

En **Libro con capítulos**, edita el título y la autoría en `main.typ`. Los capítulos se guardan en `capitulos/01.typ`, `02.typ` y `03.typ`. Para añadir otro crea `capitulos/04.typ`, deja marcada la inclusión en el maestro y empieza el archivo con `= Título del capítulo`. El índice y la numeración se actualizan automáticamente.

Los proyectos nuevos usan A4. Para adaptar un documento anterior selecciona **Archivo → Usar papel A4**. El maestro es `main.typ`. Al crear un capítulo, deja marcada la opción de incluirlo para verlo en la vista previa y el PDF.

**Insertar imagen** admite PNG, JPEG y SVG. Elige el ancho en porcentaje y confirma la inserción. La imagen se guarda en `imagenes/` dentro del proyecto. Pulsa su nombre en el árbol para volver a usarla. **Insertar tabla** permite elegir las dimensiones, activar la fila de cabecera y escribir los datos antes de crear la tabla.

**PDF** en la vista previa y **Archivo → Exportar PDF** generan el documento. Si el navegador bloquea la descarga automática, usa **Descargar PDF** o **Abrir PDF** en el aviso. Si hay un error de compilación, puedes descargar la última versión válida de la sesión cuando esté disponible.

Espera a que aparezca **Guardado local** antes de cerrar. Al volver con la misma dirección, dispositivo y perfil, el navegador abre el último proyecto. Pulsa ese indicador para descargar una copia ZIP. Los datos pueden perderse si borras el almacenamiento del navegador o cierras una sesión privada.

Antes de cargar una plantilla, crear un proyecto, recuperar otro o importar un ZIP puedes cancelar o descargar una copia. **Archivo → Recuperar proyecto anterior** intercambia el proyecto actual con el anterior. Se conserva un solo proyecto anterior. Exporta un ZIP antes de cambiar de dominio, perfil o dispositivo. El ZIP requiere `main.typ` en la raíz y al importarlo se reemplaza el proyecto actual.

La IA es opcional. Pulsa **Intro** para enviar y **Mayús + Intro** para escribir otra línea. Puedes preguntar sin editar. El proveedor recibe la instrucción, el archivo activo completo y hasta ocho intercambios recientes de ese archivo. El botón **+** del chat borra la conversación. El chat y el historial de deshacer se pierden al recargar. Puedes insertar en el cursor, añadir al final o editar el archivo mediante cambios puntuales. Con texto seleccionado, elige **Editar selección** para sustituirlo o **Completar selección** para conservarlo y continuar justo después. El resto del proyecto se usa localmente para comprobar la compilación. La propuesta se compila y se muestra para aceptar o rechazar antes de escribir en el editor. La clave queda en localStorage sin cifrar hasta que se borre. Usa solo endpoints de confianza.
