# Auto Typst

[Acceder a la aplicación](https://auto-typst.perkycaramel32.chatgpt.site/) · [Guía para retomar el proyecto](RETOMAR.md)

Editor de Typst en el navegador con Monaco, compilador WASM local, vista SVG, PDF, proyectos ZIP y corrector en tres idiomas. No hace falta una clave para editar o compilar.

Usa Node 22.12+ o 24. Ejecuta `npm ci` y `npm run dev`. Para probar la versión estática ejecuta `npm run build` y `npm run preview`.

La cinta modifica la sintaxis Typst del texto seleccionado o de las líneas activas. Incluye deshacer, rehacer, títulos, listas, alineación y saltos de página. Usa la barra izquierda para alternar archivos, editor, vista continua y asistente. Configura la IA con el engranaje y el diccionario en la barra inferior.

Los proyectos nuevos usan A4. Para adaptar un documento anterior selecciona **Archivo → Usar papel A4**. El maestro es `main.typ`. Al crear un capítulo, deja marcada la opción de incluirlo para verlo en la vista previa y el PDF.

El proyecto se guarda en el navegador y pertenece al origen de la página. Exporta un ZIP antes de cambiar de dominio, perfil o dispositivo. El ZIP requiere `main.typ` en la raíz y al importarlo se reemplaza el proyecto actual.

La IA es opcional. Al pulsar **Enviar** se envían los archivos Typst al proveedor elegido. Si hay selección, se envía el fragmento con hasta 15 líneas a cada lado. La propuesta se compila y se muestra para aceptar o rechazar antes de escribir en el editor. La clave queda en localStorage sin cifrar hasta que se borre. Usa solo endpoints de confianza.
