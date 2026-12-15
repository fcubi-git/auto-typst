# auto-typst

Prueba de humo de Typst Studio, fases 0 y 1. Usa Node 22.12+ o 24 y ejecuta
`npm ci`, `npm test` y `npm run dev`. Para probar los archivos estáticos de
`dist/`, ejecuta `npm run build` y después `npm run preview`.

Vite inserta un SVG inicial generado con la semilla al arrancar o construir.
Reinicia Vite si modificas la semilla para actualizar esa imagen inicial.
El navegador recompila desde memoria y sustituye la imagen. El tiempo de
la interfaz mide la compilación y la inserción del SVG tras inicializar WASM.

Pulsa **Inyectar error** para añadir `#{ \textbf{error} }` al capítulo.
Typst acepta la barra invertida en texto normal y la rechaza en código.
El primer diagnóstico apunta a la línea 3, columna 4. **Restaurar capítulo**
recompila la semilla original.

Fuentes locales de [typst-assets v0.13.1](https://github.com/typst/typst-assets/tree/v0.13.1/files/fonts).
Las licencias se incluyen en `src/fonts/NOTICE`.
