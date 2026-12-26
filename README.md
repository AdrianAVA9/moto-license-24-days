# Ruta de estudio para la licencia de moto

Curso de 24 días (una hora diaria) para preparar la prueba teórica de motocicleta en Costa Rica.
Cada día tiene una guía de lectura y un test; hay tres días de repaso y cuatro simulacros.

## Cómo usarlo

- En el equipo: abre `index.html` con doble clic.
- Publicado: es un sitio estático sin dependencias ni paso de compilación. Sirve la carpeta tal cual
  (por ejemplo, GitHub Pages desde la raíz de la rama principal).

## Estructura

- `index.html`: inicio con el seguimiento y los 24 días.
- `dia-XX/`: `index.html` (guía), `test.html` (test) y `datos.json` / `datos.js` (contenido del día).
- `paginas/capN/`: páginas escaneadas del manual que muestra el lector. Si faltan, la guía indica qué
  páginas leer y enlaza al manual web.
- `assets/`: estilos, lógica y el plan de días.
- `herramientas/construir.js`: regenera las páginas tras editar un `datos.json` o `assets/plan.js`
  (`node herramientas/construir.js`).

## Progreso

Se guarda en el `localStorage` del navegador, por sitio. Desde el inicio se puede guardar una copia
en un archivo y cargarla en otro equipo o navegador.

## Avisos

- Las preguntas se redactaron a partir del manual; no son preguntas oficiales del examen.
- Las páginas en `paginas/` pertenecen al "Manual para aspirante a conductor de motocicleta"
  (MOPT / COSEVI, 2026), con derechos reservados; no se autoriza su uso comercial.
- La licencia MIT del archivo `LICENSE` cubre solo el código del sitio y las preguntas redactadas para
  este curso. No cubre las páginas del manual en `paginas/`.
