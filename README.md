# Auto Typst

[Acceder a la aplicación](https://auto-typst.perkycaramel32.chatgpt.site/) · [Guía para retomar el proyecto](RETOMAR.md)

Editor de Typst en el navegador con Monaco, compilador WASM local, vista SVG, PDF, proyectos ZIP y corrector en tres idiomas. No hace falta una clave para editar o compilar.

Usa Node 22.12+ o 24. Ejecuta `npm ci` y `npm run dev`. Para probar la versión estática ejecuta `npm run build` y `npm run preview`.

La cinta modifica la sintaxis Typst del texto seleccionado o de las líneas activas. Incluye deshacer, rehacer, títulos, listas, alineación, código en línea y en bloque, imágenes, tablas y saltos de página. Usa la barra izquierda para alternar archivos, editor, vista continua y asistente. Los botones verdes con una marca lateral indican qué paneles están abiertos. Configura la IA con el engranaje y el diccionario en la barra inferior.

Los proyectos nuevos usan A4. Para adaptar un documento anterior selecciona **Archivo → Usar papel A4**. El maestro es `main.typ`. Al crear un capítulo, deja marcada la opción de incluirlo para verlo en la vista previa y el PDF.

**Insertar imagen** admite PNG, JPEG y SVG. Elige el ancho en porcentaje y confirma la inserción. La imagen se guarda en `imagenes/` dentro del proyecto. Pulsa su nombre en el árbol para volver a usarla. **Insertar tabla** permite elegir las dimensiones, activar la fila de cabecera y escribir los datos antes de crear la tabla.

**PDF** en la vista previa y **Archivo → Exportar PDF** generan el documento. Si el navegador bloquea la descarga automática, usa **Descargar PDF** o **Abrir PDF** en el aviso. Si hay un error de compilación, puedes descargar la última versión válida de la sesión cuando esté disponible.

El proyecto se guarda en el navegador y pertenece al origen de la página. Exporta un ZIP antes de cambiar de dominio, perfil o dispositivo. El ZIP requiere `main.typ` en la raíz y al importarlo se reemplaza el proyecto actual.

La IA es opcional. Al pulsar **Enviar**, el proveedor recibe la instrucción y el archivo activo completo. Puedes insertar en el cursor, añadir al final o editar el archivo mediante cambios puntuales. Con texto seleccionado, elige **Editar selección** para sustituirlo o **Completar selección** para conservarlo y continuar justo después. El resto del proyecto se usa localmente para comprobar la compilación. La propuesta se compila y se muestra para aceptar o rechazar antes de escribir en el editor. La clave queda en localStorage sin cifrar hasta que se borre. Usa solo endpoints de confianza.
