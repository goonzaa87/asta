// Asta animado: su foto con párpados dibujados encima (para parpadear o entornar los ojos)
// y un "estado de ánimo" que el CSS usa para moverlo: reposo, pensando, hablando, contento o dudando.

const FOTO = 'imagenes/asta.jpg';
const sinMovimiento = window.matchMedia('(prefers-reduced-motion: reduce)');

// Puntos de cada ojo sobre la foto de 640 × 640 (imagenes/asta.jpg).
// "arriba" es el borde de arriba del párpado y "abajo", hasta dónde baja cuando el ojo se cierra.
const OJOS = [
  {
    color: '#e3a08e',
    arriba: [[182.6, 380], [187.2, 362], [195.3, 349.5], [211.4, 347], [227.5, 353], [245.9, 369], [266.6, 385.5], [284.9, 400.5], [298.7, 415]],
    abajo: [[182.6, 381], [187.2, 391], [195.3, 403], [211.4, 415], [227.5, 422], [245.9, 426], [266.6, 426], [284.9, 422.5], [298.7, 416.6]],
  },
  {
    color: '#d9a990',
    arriba: [[356.1, 415], [374.5, 390], [392.9, 369], [409, 355], [425, 349], [441.1, 348], [450.3, 355], [453.8, 375]],
    abajo: [[356.1, 416.6], [374.5, 425.5], [392.9, 425], [409, 421], [425, 412], [441.1, 397], [450.3, 385], [453.8, 376.4]],
  },
];

// Cuánto se cierran los ojos en cada estado (0 = abiertos, 1 = cerrados).
const OJOS_POR_ESTADO = { reposo: 0, pensando: 0.4, hablando: 0, contento: 0.32, dudando: 0.14 };

const p = (x) => x.toFixed(1);

function formas(ojo, t) {
  const bajo = ojo.arriba.map(([x, y], i) => [x, y + (ojo.abajo[i][1] - y) * t]);
  const linea = (lista) => lista.map(([x, y]) => `${p(x)} ${p(y)}`).join('L');
  return {
    parpado: `M${linea(ojo.arriba)}L${linea([...bajo].reverse())}Z`,
    pestana: `M${linea(bajo)}`,
  };
}

let contador = 0;

/**
 * Devuelve el SVG de Asta. "encuadre" es el trozo de la foto que se ve (viewBox):
 * la foto entera para el asistente o solo la cara para los avatares pequeños.
 */
export function htmlAsta(clase = '', encuadre = '0 0 640 640', brillo = true) {
  contador += 1;
  const id = `asta-brillo-${contador}`;
  const ojos = OJOS.map((o, i) => {
    const f = formas(o, nivel);
    return `<path class="asta-parpado" data-ojo="${i}" fill="${o.color}" d="${f.parpado}"/>
      <path class="asta-pestana" data-ojo="${i}" d="${f.pestana}" stroke-opacity="${Math.min(1, nivel * 3).toFixed(2)}"/>`;
  }).join('');
  const luces = brillo
    ? `<defs><radialGradient id="${id}"><stop offset="0" stop-color="#ff4b57" stop-opacity=".9"/><stop offset=".45" stop-color="#ff1f3d" stop-opacity=".42"/><stop offset="1" stop-color="#ff0030" stop-opacity="0"/></radialGradient></defs>
      <circle class="asta-brillo-ojo" cx="240" cy="387" r="34" fill="url(#${id})"/>`
    : '';
  return `<svg class="asta-svg${clase ? ` ${clase}` : ''}" viewBox="${encuadre}" aria-hidden="true" focusable="false">
    <image href="${FOTO}" xlink:href="${FOTO}" width="640" height="640" preserveAspectRatio="xMidYMid slice"/>${luces}${ojos}
  </svg>`;
}

/** Avatar redondo y pequeño de Asta (barra lateral y botón del móvil). */
export function htmlAstaMini() {
  return `<span class="asta-mini">${htmlAsta('', '130 165 380 380', false)}</span>`;
}

/* ---------- párpados ---------- */

let nivel = 0; // lo cerrados que están ahora
let base = 0; // lo cerrados que deben estar en el estado actual
let animacion = 0;

function pintarParpados(t) {
  const f = OJOS.map((o) => formas(o, t));
  const opacidad = Math.min(1, t * 3).toFixed(2);
  for (const el of document.querySelectorAll('.asta-parpado')) el.setAttribute('d', f[el.dataset.ojo].parpado);
  for (const el of document.querySelectorAll('.asta-pestana')) {
    el.setAttribute('d', f[el.dataset.ojo].pestana);
    el.setAttribute('stroke-opacity', opacidad);
  }
}

/** Mueve los párpados hasta "destino" en "ms" milisegundos. */
function llevarA(destino, ms) {
  cancelAnimationFrame(animacion);
  if (sinMovimiento.matches || ms <= 0) {
    nivel = destino;
    pintarParpados(nivel);
    return Promise.resolve();
  }
  const desde = nivel;
  const inicio = performance.now();
  return new Promise((resolver) => {
    const paso = (ahora) => {
      const x = Math.min(1, (ahora - inicio) / ms);
      const e = x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2;
      nivel = desde + (destino - desde) * e;
      pintarParpados(nivel);
      if (x < 1) animacion = requestAnimationFrame(paso);
      else resolver();
    };
    animacion = requestAnimationFrame(paso);
  });
}

async function parpadear() {
  await llevarA(1, 70);
  await new Promise((r) => setTimeout(r, 45));
  await llevarA(base, 120);
}

let temporizador = 0;
function programarParpadeo() {
  clearTimeout(temporizador);
  temporizador = setTimeout(async () => {
    if (!sinMovimiento.matches && document.visibilityState === 'visible' && document.querySelector('.asta-parpado')) {
      await parpadear();
      if (Math.random() < 0.18) {
        await new Promise((r) => setTimeout(r, 140));
        await parpadear();
      }
    }
    programarParpadeo();
  }, 2400 + Math.random() * 3800);
}

/** Vuelve a dibujar los párpados de los avatares que se acaban de crear. */
export function refrescarParpados() {
  pintarParpados(nivel);
}

/** Cambia el estado de ánimo de Asta en toda la página. */
export function ponerEstado(estado) {
  const valido = Object.prototype.hasOwnProperty.call(OJOS_POR_ESTADO, estado) ? estado : 'reposo';
  document.documentElement.dataset.asta = valido;
  base = OJOS_POR_ESTADO[valido];
  llevarA(base, 260);
}

export function estadoActual() {
  return document.documentElement.dataset.asta || 'reposo';
}

export function iniciarAsta() {
  if (!document.documentElement.dataset.asta) document.documentElement.dataset.asta = 'reposo';
  programarParpadeo();
}
