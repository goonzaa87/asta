// Planificaciones semanales de las clases de judo (PDF), para la pestaña Judo.
//
// Cada domingo, para añadir la de la semana nueva:
//   1. Sube el PDF a judo/planificaciones/ con el nombre AAAA-MM-DD-clases-judo-semana-….pdf
//      (AAAA-MM-DD = el lunes de esa semana).
//   2. Añade su línea ARRIBA del todo de esta lista.
// No borres las anteriores: se ven debajo, de la más reciente a la más antigua.
// (Los PDF no hace falta añadirlos al service worker: se guardan solos la primera vez que se abren.)
export const PLANIFICACIONES = [
  {
    titulo: 'Semana del 14 al 17 de diciembre',
    desde: '2026-12-14',
    hasta: '2026-12-17',
    archivo: 'judo/planificaciones/2026-12-14-clases-judo-semana-14-17-diciembre.pdf',
  },
];
