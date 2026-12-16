# Asta

Web sencilla para organizarte desde el móvil o el ordenador, con un diseño de cristal translúcido inspirado en Apple. Cada versión tiene sus colores: en el móvil, blanco y azul lavanda con el fondo de Luffy; en el ordenador, rojo con el fondo de Asta. Tiene una portada (el "hall") con widgets y cuatro apartados:

- **Instituto**: deberes, exámenes y trabajos.
- **Personal**: tus cosas pendientes.
- **Judo**: tu semana tipo de entrenos (club Ibaraki), las clases que das (con sitio, dirección y edades del grupo), las competiciones destacadas con su cuenta atrás y tus tareas de profe.
- **Gastos**, con dos pestañas:
  - **Dinero**: tu dinero total, bien grande, calculado a partir de un punto de partida y de cada gasto e ingreso (con la fecha, el concepto, el importe y el total que te quedó después). Debajo, lo gastado y cobrado del mes por categorías, lo que va aparte y no cuenta en el total (el saldo de Vinted, la paga en efectivo), tus ingresos, tus suscripciones fijas y tus gastos habituales. Lo que aún no tiene importe sale como «Por rellenar».
  - **Viaje**: el ahorro para el viaje a Países Bajos (750 €), con el plan mes a mes (110 € al mes de enero a julio de 2027) y lo que llevas apartado. Va aparte: ni suma ni resta del total.

En el ordenador los apartados están en una barra lateral; en el móvil, en una barra flotante abajo.

## Hoy, Top 3, atrasadas para revisar y posponer

Cada tarea puede tener una **fecha límite** (cuándo vence de verdad) y una **fecha de hacer** (cuándo toca ponerse con ella). Si solo tiene fecha límite, la fecha de hacer es esa misma, así que los datos antiguos se ven igual que antes.

- **Hoy** solo enseña lo que toca hacer hoy y lo que va atrasado de hacer de 1 a 6 días. Lo futuro sale en «Próximos días» y aparece en «Hoy» el día que toca.
- En la tarjeta se ve cuándo hay que hacerla y, si vence otro día, «Vence: …» (con la hora del vencimiento). Si va atrasada, lo dice: «Atrasada de hacer» o, si ya pasó su fecha límite, «Vencida».
- **Top 3 de hoy** (en Inicio): las tres más importantes de hoy, numeradas. Orden: prioridad (alta, media, baja) → fecha límite más cercana (las vencidas primero; sin fecha límite, al final) → más días de retraso → hora → título. Debajo, «También para hoy» con el resto.
- **Atrasadas para revisar**: lo que lleva **7 días o más** sin hacer sale de «Hoy» y va a este apartado plegado (en Inicio y en cada apartado). Ahí decides una a una: **Hacer hoy**, **Posponer** o **Borrar** (pide confirmación y se puede deshacer). Nada se borra solo.
- **Posponer**: cada tarea pendiente tiene un botón «Posponer» (o «Cambiar día» si es futura) con **Hoy**, **Mañana**, **En 3 días** y **Semana que viene**, cada uno con la fecha que pondría. «Semana que viene» es dentro de 7 días: el mismo día de la semana que viene. Posponer solo cambia la fecha de hacer (la fecha límite no se toca), la tarea desaparece de «Hoy» hasta ese día, sale el aviso «Deshacer» y se sincroniza con tus otros dispositivos. Si eliges un día después de la fecha límite, el botón lo marca con ⚠ y el aviso te lo recuerda.

Si la misma tarea se repite varios días seguidos (mismo título y mismas notas; por ejemplo «Ponte las férulas de los dientes» cada noche), Asta la trata como una serie diaria: en «Próximos días» no salen las repeticiones futuras; la de cada día aparece en «Hoy» con el aviso «Cada día hasta el …», y si no la marcas sigue en «Hoy» como atrasada (a los 7 días pasa a «Atrasadas para revisar»). Las repeticiones que faltan quedan en un apartado plegado, «Repeticiones de los próximos días», por si quieres marcarlas o borrarlas antes. No se borra nada. Los exámenes y los trabajos nunca se agrupan, y en Instituto tienen que coincidir también la asignatura y el tipo.

## Captura rápida (botón +)

El botón **+** que flota abajo (en el móvil, a la izquierda de la burbuja de Asta; en el ordenador, «+ Apuntar» abajo a la derecha) sirve para apuntar algo en unos segundos desde cualquier pantalla:

1. Elige qué es: **Tarea**, **Recordatorio**, **Gasto** o **Ingreso** (recuerda el último que usaste).
2. Escribe el texto y, si es un gasto o un ingreso, el importe (vale «4,50» o «4.50»).
3. La fecha es hoy; toca **Mañana** o elige otra. El recordatorio puede llevar hora. La tarea o el recordatorio van a Personal salvo que elijas Instituto o Judo; el gasto, a la categoría que elijas.
4. **Guardar** (o Intro). Sale un aviso con **Deshacer**.

Cada cosa va a su sitio: la tarea o el recordatorio, a su apartado con su fecha (sale en «Hoy» el día que toca, una sola vez); el gasto o el ingreso, a Gastos, y el total se recalcula solo. Se guarda en el dispositivo y, si tienes activada la sincronización, llega a los demás. En Gastos, cada movimiento tiene su botón para borrarlo (también con Deshacer). En la pestaña Viaje, «Apuntar ahorro» añade lo que apartes para el viaje.

## Planificación semanal de las clases de judo (PDF)

En **Judo**, arriba del todo, está «Planificación de clases»: la planificación de cada semana en PDF, con un botón para abrirla y otro para descargarla. La más reciente sale arriba y destacada; las anteriores quedan debajo, de la más nueva a la más antigua. No se borra ninguna.

Para añadir la de cada domingo: sube el PDF a `judo/planificaciones/` (nombre `AAAA-MM-DD-clases-judo-semana-….pdf`, con la fecha del lunes) y añade su línea **arriba del todo** de la lista de `js/planificaciones.js` (título, primer y último día y ruta del archivo).

## Asta, el asistente

En el ordenador, pulsa **Habla con Asta** en la barra lateral (encima de "Copiar para la IA"); en el móvil, la burbuja con su cara que flota encima de la barra de abajo. Se abre una "videollamada" con Asta animado: respira y parpadea cuando espera, se pone con el portátil cuando piensa, asiente cuando responde y da saltitos cuando algo sale bien.

Asta funciona dentro de la web, gratis y sin internet, y solo usa tus datos (no los envía a ningún sitio). Le puedes decir cosas como:

- «¿Qué tengo hoy?», «¿y el viernes?», «¿qué tengo esta semana?»
- «¿Cuándo es mi próximo examen?», «¿cuándo tengo judo?», «¿cuándo es la competición?», «¿cómo voy de gastos?», «¿por dónde empiezo?»
- «Apunta estudiar historia para el jueves» (añade la tarea en su apartado)
- «Ya he hecho lo del dentista» (la marca como hecha; siempre puedes deshacerlo)

Lo que no sepa, pulsa **Pregúntaselo a Claude**: Asta copia tu pregunta junto con tus datos y abre claude.ai en otra pestaña. Allí solo tienes que pegarlo y enviarlo.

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

## Sincronización entre dispositivos

Si la activas, lo que marques como hecho, añadas o borres en un dispositivo aparece solo en los demás (en unos segundos si tienes la web abierta, o al volver a abrirla). También los datos que pegues de la IA: los pegas en uno y llegan a todos.

Se guarda en un **repositorio privado** de tu GitHub (`asta-datos`), en el archivo `asta-sync.json`. En el código de la web no hay ninguna clave: cada dispositivo usa un token tuyo que solo puede tocar ese repositorio privado y que se guarda únicamente en ese dispositivo.

Para activarla (una vez):

1. En GitHub, crea un repositorio **privado** llamado `asta-datos` (marca «Add a README file»).
2. **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**. Nombre: *Asta*. Caducidad: la más larga. **Repository access → Only select repositories →** `asta-datos`. **Permissions → Repository permissions → Contents: Read and write**. Genera el token y cópialo.
3. En cada dispositivo (en el iPhone, desde la app instalada): **Datos → Sincronización**, pega el token y pulsa **Activar sincronización**. Al activar, Asta prueba a escribir en el repositorio: si el token no tiene permiso de escritura, no se activa y te dice qué falta.

Los gastos e ingresos que apuntes (y los que borres) también se sincronizan. Si dos dispositivos cambian la misma tarea, gana el cambio más reciente. Lo pospuesto también se sincroniza; si después llegan datos nuevos de la IA con otra fecha de hacer para esa tarea, manda la de la IA. Cuando el token caduque, Asta te avisará en Datos: crea otro y vuelve a pegarlo. Para dejar de sincronizar un dispositivo: **Datos → Desactivar en este dispositivo**.

## Privacidad

La web está publicada gratis en GitHub Pages, que en cuentas gratuitas necesita un repositorio **público**. Por eso el `datos.json` del repositorio solo tiene **datos de ejemplo**. **No subas ahí tus datos reales**: pégalos en Datos y se quedarán solo en tu dispositivo.

## Archivos

| Archivo | Para qué sirve |
|---|---|
| `index.html` | Esqueleto de la página. |
| `css/estilos.css` | Colores de cada tema, cristal, widgets y diseño para móvil y ordenador. |
| `css/asistente.css` | El panel del asistente y las animaciones de Asta. |
| `js/app.js` | Navegación entre pantallas y botones. |
| `js/datos.js` | Lectura, comprobación y guardado de los datos. |
| `js/vistas.js` | Lo que se ve en cada pantalla. |
| `js/iconos.js` | Los iconos de línea. |
| `js/asta.js` | Asta animado: su foto, los párpados para parpadear y su estado de ánimo. |
| `js/cerebro.js` | Lo que entiende Asta y cómo responde. |
| `js/asistente.js` | El chat con Asta y el botón para preguntar a Claude. |
| `js/captura.js` | El botón + de captura rápida (tarea, recordatorio, gasto o ingreso). |
| `js/sincronizar.js` | Sincronización entre dispositivos con un repositorio privado de GitHub. |
| `js/planificaciones.js`, `judo/planificaciones/` | La lista de planificaciones semanales de judo y sus PDF. |
| `fondos/`, `imagenes/` | Fondos desenfocados (móvil y ordenador) y las fotos de Asta. |
| `fuentes/` | Letra Inter (la más parecida a la de Apple) para Windows y Android. En iPhone y Mac se usa la del sistema. |
| `datos.json` | Datos de ejemplo. |
| `manifest.webmanifest`, `sw.js`, `iconos/` | Para que se pueda instalar y funcione sin conexión. El icono de la app es `iconos/asta-icono-climate-crisis.png` (original de 1024 × 1024); los demás tamaños y `favicon.ico` salen de él. |
| `INSTRUCCIONES_IA.md` | Lo que tienes que pasarle a la IA. |
| `herramientas/servidor.ps1` | Servidor para probar la web en el ordenador. |

## Probarla en el ordenador

```powershell
powershell -ExecutionPolicy Bypass -File herramientas/servidor.ps1
```

Después abre <http://localhost:8080/>.

## Para quien la programe

- No hace falta compilar nada: HTML, CSS y JavaScript normales.
- Si cambias archivos, sube el número de `CACHE` en `sw.js` (`asta-v2` → `asta-v3`…) y añade los archivos nuevos a `ARCHIVOS`.
- Las imágenes de los fondos y de Asta son ilustraciones de anime con derechos de sus autores; están en el repositorio público solo para uso personal.
- Los cambios del dispositivo se guardan en `localStorage`, con las claves `asta.*` (el token de la sincronización, en `asta.sync`, nunca en el código). Antes la web se llamaba PlanGRV: si encuentra claves `plangrv.*`, las pasa a `asta.*` la primera vez.
- La letra Inter tiene licencia SIL Open Font License (ver `fuentes/LICENCIA-Inter.txt`).
