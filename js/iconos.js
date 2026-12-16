// Iconos de línea (24×24), dibujados para Asta con un estilo parecido a los de Apple.
// Se pintan con el color del texto que los rodea (currentColor).

const TRAZOS = {
  inicio: '<path d="M3.5 10.5 12 4l8.5 6.5"/><path d="M5.5 9v10a1 1 0 0 0 1 1H10v-5.5h4V20h3.5a1 1 0 0 0 1-1V9"/>',
  instituto:
    '<path d="M12 6.5C10 5 7.5 4.5 4 4.5v14c3.5 0 6 .5 8 2 2-1.5 4.5-2 8-2v-14c-3.5 0-6 .5-8 2Z"/><path d="M12 6.5v14"/>',
  personal: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20c.8-3.6 3.6-5.5 7-5.5s6.2 1.9 7 5.5"/>',
  judo: '<path d="M8.5 3.5h7l4.5 4-3 2.2V20.5h-10V9.7L4 7.5z"/><path d="M8.5 3.5 12 9l3.5-5.5"/><path d="M7 13.5h10"/><path d="m11 13.5-1.5 3.5M13 13.5l1.5 3.5"/>',
  gastos: '<circle cx="12" cy="12" r="8.5"/><path d="M15.3 8.9a4 4 0 1 0 0 6.2"/><path d="M7.8 11h5.7M7.8 13.4h5.7"/>',
  datos: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  calendario: '<rect x="3.5" y="5" width="17" height="15.5" rx="3.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  reloj: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  mas: '<path d="M12 5v14M5 12h14"/>',
  cerrar: '<path d="M7 7l10 10M17 7 7 17"/>',
  flecha: '<path d="M7 17 17 7M9 7h8v8"/>',
  copiar:
    '<rect x="8.5" y="8.5" width="11.5" height="11.5" rx="2.5"/><path d="M15.5 8.5V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7.5a2 2 0 0 0 2 2h2.5"/>',
  descargar: '<path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/>',
  documento: '<path d="M7 3.5h7l4 4v13H7z"/><path d="M14 3.5v4h4"/><path d="M9.5 12h6M9.5 15.5h6"/>',
  recargar: '<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3"/><path d="M19.5 4.5v4h-4"/>',
  pegar:
    '<rect x="5" y="4.5" width="14" height="16" rx="2.5"/><path d="M9 4.5v-.7a.8.8 0 0 1 .8-.8h4.4a.8.8 0 0 1 .8.8v.7"/><path d="M9 11h6M9 15h4"/>',
  chispa: '<path d="M12 3.5 13.8 9l5.7 1.8-5.7 1.8L12 18.5l-1.8-5.9L4.5 10.8 10.2 9z"/><path d="M18.5 16.5v3M17 18h3"/>',
  aviso: '<path d="M12 4.5 3 19.5h18z"/><path d="M12 10v4M12 16.8v.2"/>',
  lugar: '<path d="M12 20.5s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z"/><circle cx="12" cy="9.5" r="2.3"/>',
  izquierda: '<path d="m14.5 6-6 6 6 6"/>',
  derecha: '<path d="m9.5 6 6 6-6 6"/>',
  tijeras:
    '<circle cx="6.5" cy="7" r="2.5"/><circle cx="6.5" cy="17" r="2.5"/><path d="M8.6 8.4 20 17M8.6 15.6 20 7"/>',
  objetivo: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r=".8"/>',
  enviar: '<path d="M12 19.5V5M6 10.5 12 4.5l6 6"/>',
  burbuja: '<path d="M4.5 11.5c0-4.1 3.4-7 7.5-7s7.5 2.9 7.5 7-3.4 7-7.5 7c-1 0-2-.2-2.9-.5L5 19.5l1-3.3c-1-1.2-1.5-2.9-1.5-4.7Z"/>',
  nube: '<path d="M7 18.5a4.5 4.5 0 0 1-.6-8.96 6 6 0 0 1 11.43 1.47A3.75 3.75 0 0 1 17.25 18.5Z"/><path d="m9.5 13.5 2.5-2.5 2.5 2.5M12 11v5"/>',
  campana: '<path d="M6.5 16.5V11a5.5 5.5 0 0 1 11 0v5.5l1.5 2H5z"/><path d="M10 20.5a2.2 2.2 0 0 0 4 0"/>',
  avion: '<path d="M10.5 13.5 4 11l1.5-1.5 7 .5 4-4a1.8 1.8 0 0 1 2.5 2.5l-4 4 .5 7L14 21l-2.5-6.5L8 18v2.5L6.5 22 5 19l-3-1.5L3.5 16H6z"/>',
  cartera: '<path d="M4.5 7.5h13a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2z"/><path d="M4.5 7.5 15 4.5v3"/><path d="M15.5 13.5h4"/>',
  bandeja:'<path d="M4 13.5 6.5 5h11l2.5 8.5V19a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19z"/><path d="M4 13.5h4.5l1 2h5l1-2H20"/>',
};

export function icono(nombre, clase = '') {
  const trazo = TRAZOS[nombre] || TRAZOS.chispa;
  return `<svg class="ico${clase ? ` ${clase}` : ''}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${trazo}</svg>`;
}
