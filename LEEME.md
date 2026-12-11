# Asta

Web sencilla para organizarte desde el móvil o el ordenador, con un diseño de cristal translúcido en tonos rojos inspirado en Apple. Tiene una portada (el "hall") con widgets y cuatro apartados:

- **Instituto**: deberes, exámenes y trabajos.
- **Personal**: tus cosas pendientes.
- **Judo**: tu horario de clases y tus tareas de profe.
- **Gastos**: presupuesto del mes, objetivo de ahorro y cuánto recortar.

En el ordenador los apartados están en una barra lateral; en el móvil, en una barra flotante abajo.

Dirección: <https://goonzaa87.github.io/asta/>

## Ponerla en la pantalla de inicio

Abre la dirección de la web en el móvil y:

- **iPhone (Safari)**: botón Compartir (el cuadrado con la flecha) → **Añadir a pantalla de inicio**.
- **Android (Chrome)**: menú ⋮ → **Instalar aplicación** (o **Añadir a pantalla de inicio**).

Así se abre como una app, a pantalla completa, y también funciona sin conexión con la última copia.

> En iPhone, la app de la pantalla de inicio guarda sus datos aparte de Safari. Pega tus datos **desde la app instalada**, no desde Safari.

## Actualizar los datos cada mañana (sin tocar código)

1. Pásale a tu IA el texto de [`INSTRUCCIONES_IA.md`](INSTRUCCIONES_IA.md) una sola vez.
2. Cada mañana, la IA te da un `datos.json` completo.
3. En la web: **Datos → 1. Pegar datos nuevos → Importar** (o "Elegir archivo…" si te lo da como archivo).

Si marcas tareas como hechas o añades tareas, se guardan en el propio dispositivo. Para que la IA las tenga en cuenta: **Datos → 2. Copiar datos** (o "Copiar para la IA" en la barra lateral), y se lo pegas a la IA junto con las novedades.

La web siempre muestra **los datos más recientes** (según el campo `actualizado`) de entre:

- los que pegaste en Datos, y
- el archivo `datos.json` publicado con la web.

## Privacidad

La web está publicada gratis en GitHub Pages, que en cuentas gratuitas necesita un repositorio **público**. Por eso el `datos.json` del repositorio solo tiene **datos de ejemplo**. **No subas ahí tus datos reales**: pégalos en Datos y se quedarán solo en tu dispositivo.

## Archivos

| Archivo | Para qué sirve |
|---|---|
| `index.html` | Esqueleto de la página. |
| `css/estilos.css` | Colores, cristal, widgets y diseño para móvil y ordenador. |
| `js/app.js` | Navegación entre pantallas y botones. |
| `js/datos.js` | Lectura, comprobación y guardado de los datos. |
| `js/vistas.js` | Lo que se ve en cada pantalla. |
| `js/iconos.js` | Los iconos de línea. |
| `fuentes/` | Letra Inter (la más parecida a la de Apple) para Windows y Android. En iPhone y Mac se usa la del sistema. |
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
- Si cambias archivos, sube el número de `CACHE` en `sw.js` (`asta-v1` → `asta-v2`…).
- Los cambios del dispositivo se guardan en `localStorage`, con las claves `asta.*`. Antes la web se llamaba PlanGRV: si encuentra claves `plangrv.*`, las pasa a `asta.*` la primera vez.
- La letra Inter tiene licencia SIL Open Font License (ver `fuentes/LICENCIA-Inter.txt`).
