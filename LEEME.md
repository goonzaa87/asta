# PlanGRV

Web sencilla para organizarte desde el móvil. Tiene una portada (el "hall") y cuatro apartados:

- 📚 **Instituto**: deberes, exámenes y trabajos.
- 📝 **Personal**: tus cosas pendientes.
- 🥋 **Judo**: tu horario de clases y tus tareas de profe.
- 💶 **Gastos**: presupuesto del mes, objetivo de ahorro y cuánto recortar.

## Ponerla en la pantalla de inicio

Abre la dirección de la web en el móvil y:

- **iPhone (Safari)**: botón Compartir (el cuadrado con la flecha) → **Añadir a pantalla de inicio**.
- **Android (Chrome)**: menú ⋮ → **Instalar aplicación** (o **Añadir a pantalla de inicio**).

Así se abre como una app, a pantalla completa, y también funciona sin conexión con la última copia.

> En iPhone, la app de la pantalla de inicio guarda sus datos aparte de Safari. Pega tus datos **desde la app instalada**, no desde Safari.

## Actualizar los datos cada mañana (sin tocar código)

1. Pásale a tu IA el texto de [`INSTRUCCIONES_IA.md`](INSTRUCCIONES_IA.md) una sola vez.
2. Cada mañana, la IA te da un `datos.json` completo.
3. En la web: **⚙️ Datos → 1. Pegar datos nuevos → Importar** (o "Elegir archivo…" si te lo da como archivo).

Si marcas tareas como hechas o añades tareas desde el móvil, se guardan en el propio móvil. Para que la IA las tenga en cuenta: **⚙️ Datos → 2. Copiar datos**, y se lo pegas a la IA junto con las novedades.

La web siempre muestra **los datos más recientes** (según el campo `actualizado`) de entre:

- los que pegaste en ⚙️ Datos, y
- el archivo `datos.json` publicado con la web.

## Privacidad

La web está publicada gratis en GitHub Pages, que en cuentas gratuitas necesita un repositorio **público**. Por eso el `datos.json` del repositorio solo tiene **datos de ejemplo**. **No subas ahí tus datos reales**: pégalos en ⚙️ Datos y se quedarán solo en tu móvil.

## Archivos

| Archivo | Para qué sirve |
|---|---|
| `index.html` | Esqueleto de la página. |
| `css/estilos.css` | Colores y diseño (modo claro y oscuro automático). |
| `js/app.js` | Navegación entre pantallas y botones. |
| `js/datos.js` | Lectura, comprobación y guardado de los datos. |
| `js/vistas.js` | Lo que se ve en cada pantalla. |
| `datos.json` | Datos de ejemplo. |
| `manifest.webmanifest`, `sw.js`, `iconos/` | Para que se pueda instalar y funcione sin conexión. |
| `INSTRUCCIONES_IA.md` | Lo que tienes que pasarle a la IA. |
| `herramientas/servidor.ps1` | Servidor para probar la web en el ordenador. |

## Probarla en el ordenador

```powershell
powershell -ExecutionPolicy Bypass -File herramientas/servidor.ps1
```

Después abre <http://localhost:8080/>.

## Para quien la programe

- No hace falta compilar nada: HTML, CSS y JavaScript normales.
- Si cambias archivos, sube el número de `CACHE` en `sw.js` (`plangrv-v1` → `plangrv-v2`…).
- Los cambios del móvil se guardan en `localStorage`, con las claves `plangrv.*`.
