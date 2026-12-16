// Cerebro de Asta: entiende frases sencillas en español sobre tus datos y decide qué responder o qué hacer.
// Funciona sin internet y no envía nada fuera: solo usa los datos que ya tiene la web.
// Lo que no sabe resolver lo marca como "desconocido" para ofrecer preguntárselo a Claude.
//
// pensar() devuelve una de estas cosas:
//   { tipo: 'respuesta', bloques, estado }        lo que Asta tiene que decir
//   { tipo: 'anadir', seccion, campos }           apuntar una tarea nueva
//   { tipo: 'marcar', id, titulo, seccion }       marcar una tarea como hecha
// Los bloques son { t: 'texto', v }, { t: 'lista', items } y { t: 'botones', v }.

import {
  SECCIONES_TAREAS,
  hoyISO,
  diasHasta,
  sumarDias,
  diaSemana,
  indiceDia,
  eventosDelDia,
  semanaJudo,
  eventosVigentes,
  esViaje,
  puntosEvento,
  resumenHoy,
  resumenSeccion,
  ocultasEnProximas,
  fechaHacer,
  fechaLimite,
  situacion,
  ordenFoco,
  UMBRAL_TRIAJE,
  resumenGastos,
  planMeta,
  dineroTotal,
  gastosDelMes,
  planViaje,
  nombreMes,
  redondear,
} from './datos.js';

export const NOMBRES = { instituto: 'Instituto', personal: 'Personal', judo: 'Judo', gastos: 'Gastos' };
const DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
const DIAS_N = ['lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const NUMEROS = { un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, quince: 15 };

/* ---------- texto ---------- */

/** Minúsculas, sin tildes ni signos: "¿Qué tengo MAÑANA?" → "que tengo manana". */
export function normalizar(s) {
  return String(s ?? '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9/ -]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Para buscar en el texto original (con tildes y eñes) con patrones escritos sin tildes.
const LETRAS = { a: '[aá]', e: '[eé]', i: '[ií]', o: '[oó]', u: '[uúü]', n: '[nñ]' };
const flexible = (patron) => patron.replace(/[aeioun]/g, (c) => LETRAS[c]);

const capital = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
const azar = (lista) => lista[Math.floor(Math.random() * lista.length)];

const euros0 = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', minimumFractionDigits: 0, maximumFractionDigits: 0 });
const euros2 = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', minimumFractionDigits: 2, maximumFractionDigits: 2 });
function euros(n) {
  const r = redondear(n);
  return (Number.isInteger(r) ? euros0 : euros2).format(r);
}

function lista(items) {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} y ${items[items.length - 1]}`;
}

/* ---------- fechas ---------- */

function fechaValida(a, m, d) {
  const f = new Date(Date.UTC(a, m - 1, d));
  if (f.getUTCFullYear() !== a || f.getUTCMonth() !== m - 1 || f.getUTCDate() !== d) return '';
  return `${a}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/** "hoy", "mañana", "el viernes", "el 3 de enero"… */
export function fechaRelativa(fecha, hoy = hoyISO()) {
  const d = diasHasta(fecha, hoy);
  if (d === 0) return 'hoy';
  if (d === 1) return 'mañana';
  if (d === 2) return 'pasado mañana';
  if (d === -1) return 'ayer';
  if (d < -1 && d > -7) return `el ${DIAS[diaSemana(fecha)]} pasado`;
  const [a, m, dia] = fecha.split('-').map(Number);
  if (d > 2 && d < 7) return `el ${DIAS[diaSemana(fecha)]} ${dia}`;
  return `el ${dia} de ${MESES[m - 1]}${a !== Number(hoy.slice(0, 4)) ? ` de ${a}` : ''}`;
}

const PREVIO = '(?:(?:para|hasta|antes\\s+del?|desde|el|este|esta|del|de|la|en|a\\s+partir\\s+del?)\\s+)*';
const NOMBRE_DIA = DIAS_N.join('|');
const NOMBRE_MES = MESES.join('|');
const NUMERO = `\\d{1,2}|${Object.keys(NUMEROS).join('|')}`;

// Cada patrón está escrito para el texto normalizado; flexible() lo adapta al original.
const PATRONES_FECHA = [
  { re: `\\b${PREVIO}pasado\\s+manana\\b`, f: (m, hoy) => ({ tipo: 'dia', fecha: sumarDias(hoy, 2) }) },
  { re: `\\b${PREVIO}manana\\b`, f: (m, hoy) => ({ tipo: 'dia', fecha: sumarDias(hoy, 1) }) },
  { re: `\\b${PREVIO}(?:hoy|esta\\s+tarde|esta\\s+noche)\\b`, f: (m, hoy) => ({ tipo: 'dia', fecha: hoy }) },
  { re: `\\b${PREVIO}ayer\\b`, f: (m, hoy) => ({ tipo: 'dia', fecha: sumarDias(hoy, -1) }) },
  {
    re: `\\b${PREVIO}(?:semana\\s+que\\s+viene|proxima\\s+semana|siguiente\\s+semana)\\b`,
    f: (m, hoy) => {
      const lunes = sumarDias(hoy, 7 - diaSemana(hoy));
      return { tipo: 'rango', desde: lunes, hasta: sumarDias(lunes, 6), nombre: 'la semana que viene' };
    },
  },
  {
    re: `\\b${PREVIO}(?:fin\\s+de\\s+semana|finde)\\b`,
    f: (m, hoy) => {
      const ds = diaSemana(hoy);
      const sabado = ds === 6 ? sumarDias(hoy, -1) : sumarDias(hoy, 5 - ds);
      return { tipo: 'rango', desde: ds === 6 ? hoy : sabado, hasta: sumarDias(sabado, 1), nombre: 'el fin de semana' };
    },
  },
  {
    re: `\\b${PREVIO}(?:esta\\s+semana|semana)\\b`,
    f: (m, hoy) => ({ tipo: 'rango', desde: hoy, hasta: sumarDias(hoy, 6), nombre: 'los próximos 7 días' }),
  },
  {
    re: `\\b${PREVIO}(${NOMBRE_DIA})(?:\\s+(que\\s+viene|proximo|siguiente))?\\b`,
    f: (m, hoy) => {
      const destino = DIAS_N.indexOf(m[1]);
      let delta = (destino - diaSemana(hoy) + 7) % 7;
      if (delta === 0 && m[2]) delta = 7;
      return { tipo: 'dia', fecha: sumarDias(hoy, delta) };
    },
  },
  {
    re: `\\b${PREVIO}(?:dentro\\s+de|en)\\s+(${NUMERO})\\s+(dias?|semanas?)\\b`,
    f: (m, hoy) => {
      const n = /^\d+$/.test(m[1]) ? Number(m[1]) : NUMEROS[m[1]];
      return { tipo: 'dia', fecha: sumarDias(hoy, m[2].startsWith('semana') ? n * 7 : n) };
    },
  },
  {
    re: `\\b${PREVIO}(?:dia\\s+)?(\\d{1,2})\\s+de\\s+(${NOMBRE_MES})(?:\\s+(?:de|del)\\s+(\\d{4}))?\\b`,
    f: (m, hoy) => {
      const mes = MESES.indexOf(m[2]) + 1;
      let a = m[3] ? Number(m[3]) : Number(hoy.slice(0, 4));
      let fecha = fechaValida(a, mes, Number(m[1]));
      if (fecha && !m[3] && diasHasta(fecha, hoy) < -60) {
        a += 1;
        fecha = fechaValida(a, mes, Number(m[1]));
      }
      return fecha ? { tipo: 'dia', fecha } : null;
    },
  },
  {
    re: `\\b${PREVIO}(\\d{1,2})[/-](\\d{1,2})(?:[/-](\\d{2,4}))?\\b`,
    f: (m, hoy) => {
      let a = m[3] ? Number(m[3].length === 2 ? `20${m[3]}` : m[3]) : Number(hoy.slice(0, 4));
      let fecha = fechaValida(a, Number(m[2]), Number(m[1]));
      if (fecha && !m[3] && diasHasta(fecha, hoy) < -60) {
        a += 1;
        fecha = fechaValida(a, Number(m[2]), Number(m[1]));
      }
      return fecha ? { tipo: 'dia', fecha } : null;
    },
  },
  {
    re: `\\b(?:el|dia|para\\s+el|del|hasta\\s+el)\\s+(?:dia\\s+)?(\\d{1,2})\\b(?!\\s*(?:h\\b|horas|:|euros|paginas|pags|ejercicios))`,
    f: (m, hoy) => {
      const d = Number(m[1]);
      let [a, mes] = hoy.split('-').map(Number);
      if (d < Number(hoy.slice(8))) {
        mes += 1;
        if (mes > 12) {
          mes = 1;
          a += 1;
        }
      }
      const fecha = fechaValida(a, mes, d);
      return fecha ? { tipo: 'dia', fecha } : null;
    },
  },
];

/** Busca una fecha en el texto. Devuelve { tipo: 'dia', fecha } o { tipo: 'rango', desde, hasta }, más el patrón que encajó. */
export function leerFecha(texto, hoy = hoyISO()) {
  // "por la mañana" es una hora del día, no el día de mañana; "esta mañana" es hoy.
  const n = normalizar(texto)
    .replace(/\b(?:por|de|a)\s+la\s+manana\b/g, ' ')
    .replace(/\besta\s+manana\b/g, 'hoy');
  for (const p of PATRONES_FECHA) {
    const m = new RegExp(p.re).exec(n);
    if (!m) continue;
    const r = p.f(m, hoy);
    if (r) return { ...r, patron: p.re };
  }
  return null;
}

/* ---------- buscar tareas por parecido ---------- */

const VACIAS = new Set(
  'el la los las lo de del a al en y o u un una unos unas que con por para mi mis tu tus su sus le les me se ya he ha has hay tarea tareas hecho hecha hechos hechas esta este eso esa como cuando es son tengo tienes toca marca marcar tacha completa termina terminado terminada acabado acabada entregado entregada'.split(' '),
);
const ALIAS = {
  mates: 'matematicas',
  mate: 'matematicas',
  matematica: 'matematicas',
  fyq: 'fisica',
  quimica: 'fisica',
  geo: 'geografia',
  ingle: 'ingles',
  edfisica: 'educacion',
  gimnasia: 'educacion',
  profe: 'profesor',
};

function palabras(s) {
  return normalizar(s)
    .split(/[\s/-]+/)
    .filter((w) => w.length >= 3 && !VACIAS.has(w))
    .map((w) => ALIAS[w] || w);
}

function parecido(a, b) {
  if (a === b) return 1;
  if (a.length >= 4 && b.length >= 4 && (a.startsWith(b) || b.startsWith(a))) return 0.85;
  if (a.length >= 5 && b.length >= 5 && a.slice(0, 5) === b.slice(0, 5)) return 0.7;
  return 0;
}

function puntuar(consulta, tarea) {
  const q = palabras(consulta);
  if (!q.length) return 0;
  const t = palabras(`${tarea.titulo} ${tarea.asignatura || ''} ${tarea.tipo || ''}`);
  if (!t.length) return 0;
  let suma = 0;
  for (const w of q) suma += Math.max(0, ...t.map((x) => parecido(w, x)));
  return suma / q.length;
}

function todasLasTareas(vista) {
  const r = [];
  for (const s of SECCIONES_TAREAS) for (const t of vista[s].tareas) r.push({ ...t, seccion: s });
  return r;
}

/** Por fecha de hacer (sin fecha, al final). */
function ordenFecha(a, b) {
  const fa = fechaHacer(a);
  const fb = fechaHacer(b);
  if (!fa && !fb) return 0;
  if (!fa) return 1;
  if (!fb) return -1;
  return fa.localeCompare(fb);
}

/** Las tareas que más se parecen a la consulta, de más a menos. */
export function buscarTareas(consulta, vista, { soloPendientes = false } = {}) {
  return todasLasTareas(vista)
    .filter((t) => !soloPendientes || !t.hecho)
    .map((t) => ({ t, p: puntuar(consulta, t) }))
    .filter((x) => x.p > 0)
    .sort((a, b) => b.p - a.p || Number(a.t.hecho) - Number(b.t.hecho) || ordenFecha(a.t, b.t))
    .map((x) => ({ ...x.t, parecido: x.p }));
}

/* ---------- piezas de las respuestas ---------- */

const T = (v) => ({ t: 'texto', v });
const L = (items) => ({ t: 'lista', items });
const B = (v) => ({ t: 'botones', v });
const respuesta = (bloques, estado = 'hablando', extra = {}) => ({ tipo: 'respuesta', bloques, estado, ...extra });

/**
 * Una tarea como elemento de lista: cuándo toca hacerla y, si vence otro día, cuándo vence (la hora es
 * la del vencimiento). Con vence = true es el aviso del día en que vence.
 */
function itemTarea(t, hoy, conFecha = true, vence = false) {
  const detalle = [];
  const hacer = fechaHacer(t);
  const limite = fechaLimite(t);
  if (vence) detalle.push(`Vence${t.hora ? ` a las ${t.hora}` : ''}`);
  else {
    if (conFecha && hacer) {
      const d = diasHasta(hacer, hoy);
      detalle.push(d < 0 && !t.hecho ? `Atrasada, ${fechaRelativa(hacer, hoy)}` : capital(fechaRelativa(hacer, hoy)));
    }
    if (limite && limite !== hacer) detalle.push(`vence ${fechaRelativa(limite, hoy)}${t.hora ? ` a las ${t.hora}` : ''}`);
    else if (t.hora) detalle.push(`a las ${t.hora}`);
  }
  if (t.asignatura) detalle.push(t.asignatura);
  else detalle.push(NOMBRES[t.seccion]);
  return { id: t.id, titulo: t.titulo, seccion: t.seccion, detalle: detalle.join(' · '), hecho: !!t.hecho, alta: t.prioridad === 'alta' };
}

function itemClase(c) {
  return { titulo: `${c.hora ? `${c.hora} · ` : ''}${c.grupo || 'Clase de judo'}`, seccion: 'judo', detalle: [c.edades, c.lugar].filter(Boolean).join(' · ') || 'Clase de judo', hecho: false, clase: true };
}

const NOMBRE_JUDO = { clase: 'Das clase', entreno: 'Entreno', competicion: 'Competición' };

/** Una cosa de judo del calendario (clase, entreno o competición) como elemento de lista. */
function itemJudo(e, detalle = '') {
  return { titulo: `${e.hora ? `${e.hora} · ` : ''}${e.titulo}`, seccion: 'judo', detalle: detalle || e.sub || NOMBRE_JUDO[e.tipo] || 'Judo', hecho: false, clase: true };
}

const horario = (x) => (x.hora ? `${x.hora}${x.hasta ? `–${x.hasta}` : ''}${x.aprox ? ' aprox.' : ''}` : '');

const PESO = { alta: 0, media: 1, baja: 2 };
function ordenTareas(a, b) {
  return ordenFecha(a, b) || (PESO[a.prioridad] ?? 1) - (PESO[b.prioridad] ?? 1);
}

/**
 * Lo de hoy como en la web, según la fecha de hacer: «atrasadas» (de 1 a 6 días), «deHoy», «foco»
 * (las dos juntas en el orden del Top 3) y «triaje» (atrasadas 7 días o más, para revisar).
 */
function pendientesHasta(vista, hoy) {
  const atrasadas = [];
  const deHoy = [];
  const triaje = [];
  for (const t of todasLasTareas(vista)) {
    const sit = situacion(t, hoy);
    if (sit === 'atrasada') atrasadas.push(t);
    else if (sit === 'hoy') deHoy.push(t);
    else if (sit === 'triaje') triaje.push(t);
  }
  return {
    atrasadas: atrasadas.sort(ordenFoco),
    deHoy: deHoy.sort(ordenFoco),
    foco: [...atrasadas, ...deHoy].sort(ordenFoco),
    triaje: triaje.sort(ordenTareas),
  };
}

const fraseTriaje = (n) =>
  `Además tienes ${plural(n, 'atrasada', 'atrasadas')} de hace ${UMBRAL_TRIAJE} días o más en «Atrasadas para revisar» (en Inicio): ahí decides si hacerla${n === 1 ? '' : 's'} hoy, posponer${n === 1 ? 'la' : 'las'} o borrar${n === 1 ? 'la' : 'las'}.`;

function clasesDelDia(vista, fecha) {
  return vista.judo.clases.filter((c) => indiceDia(c.dia) === diaSemana(fecha)).sort((a, b) => (a.hora || '').localeCompare(b.hora || ''));
}

/** Tus entrenos de ese día (los días de competición no se cuentan) y lo de competición. */
function judoDelDia(vista, fecha) {
  const del = eventosDelDia(vista, fecha);
  return { entrenos: del.filter((e) => e.tipo === 'entreno'), competicion: del.filter((e) => e.tipo === 'competicion') };
}

function horaActual(ahora) {
  return `${String(ahora.getHours()).padStart(2, '0')}:${String(ahora.getMinutes()).padStart(2, '0')}`;
}

/** El próximo entreno a partir de ahora. */
function proximoEntreno(vista, hoy, ahora) {
  const hora = horaActual(ahora);
  for (let i = 0; i < 8; i += 1) {
    const fecha = sumarDias(hoy, i);
    const entrenos = judoDelDia(vista, fecha).entrenos.filter((e) => i > 0 || !e.hora || e.hora >= hora);
    if (entrenos.length) return { fecha, entreno: entrenos[0] };
  }
  return null;
}

/** La próxima clase de judo (de las que das) a partir de ahora. */
function proximaClase(vista, hoy, ahora) {
  const hora = horaActual(ahora);
  for (let i = 0; i < 8; i += 1) {
    const fecha = sumarDias(hoy, i);
    const clases = clasesDelDia(vista, fecha).filter((c) => i > 0 || !c.hora || c.hora >= hora);
    if (clases.length) return { fecha, clase: clases[0] };
  }
  return null;
}

function frasePendientes(vista, hoy) {
  const { atrasadas, deHoy, triaje } = pendientesHasta(vista, hoy);
  const clases = clasesDelDia(vista, hoy);
  const { entrenos, competicion } = judoDelDia(vista, hoy);
  const partes = [];
  if (deHoy.length) partes.push(plural(deHoy.length, 'cosa para hoy', 'cosas para hoy'));
  if (atrasadas.length) partes.push(plural(atrasadas.length, 'atrasada', 'atrasadas'));
  if (triaje.length) partes.push(`${triaje.length} para revisar`);
  if (competicion.length) partes.push(lista(competicion.map((e) => `«${e.titulo}»${e.hora ? ` a las ${e.hora}` : ''}`)));
  if (clases.length) partes.push(`clase de judo a las ${lista(clases.map((c) => c.hora || '—'))}`);
  if (entrenos.length) partes.push(`entreno a las ${lista(entrenos.map((e) => e.hora || '—'))}`);
  if (!partes.length) return 'Hoy no tienes nada pendiente.';
  return `Tienes ${lista(partes)}.`;
}

/* ---------- lo que Asta sabe hacer ---------- */

function saludo(vista, hoy, ahora) {
  const h = ahora.getHours();
  const hola = h < 6 ? '¡Buenas noches' : h < 14 ? '¡Buenos días' : h < 21 ? '¡Buenas tardes' : '¡Buenas noches';
  return respuesta([T(`${hola}! Aquí Asta, listo para darlo todo. ${frasePendientes(vista, hoy)}`), T('¿En qué te echo una mano?')], 'contento');
}

/** Lo primero que dice Asta al abrirlo. */
export function saludoInicial(vista, hoy = hoyISO(), ahora = new Date()) {
  return saludo(vista, hoy, ahora);
}

function ayuda() {
  return respuesta([
    T('¡Te ayudo con todo lo que hay en Asta! Prueba a decirme cosas como:'),
    L([
      { titulo: '«¿Qué tengo hoy?» o «¿y el viernes?»', detalle: 'Te digo tus tareas y clases de ese día', seccion: 'personal', hecho: false },
      { titulo: '«Apunta estudiar historia para el jueves»', detalle: 'Apunto tareas nuevas por ti', seccion: 'instituto', hecho: false },
      { titulo: '«Ya he hecho lo del dentista»', detalle: 'Marco tareas como hechas', seccion: 'personal', hecho: false },
      { titulo: '«¿Cuándo es el examen de historia?»', detalle: 'Busco en tus tareas', seccion: 'instituto', hecho: false },
      { titulo: '«¿Cuándo tengo judo?»', detalle: 'Tu horario y la próxima clase', seccion: 'judo', hecho: false },
      { titulo: '«¿Cómo voy de gastos?»', detalle: 'Ahorro, objetivo y recortes', seccion: 'gastos', hecho: false },
    ]),
    T('Y lo que yo no sepa, se lo preguntamos a Claude.'),
  ]);
}

function quienSoy() {
  return respuesta([
    T('¡Soy Asta, tu asistente! Vivo aquí dentro y me sé tus tareas, tu horario de judo y tus gastos.'),
    T('Puedo decirte qué te toca, apuntar cosas y marcarlas como hechas. Lo que se me escape, se lo pasamos a Claude.'),
  ], 'contento');
}

function delDia(vista, fecha, hoy) {
  const eventos = eventosDelDia(vista, fecha);
  const pendientes = eventos.filter((e) => !e.hecho);
  const cuando = fechaRelativa(fecha, hoy);
  if (diasHasta(fecha, hoy) === 0) {
    const { foco, triaje } = pendientesHasta(vista, hoy);
    const clases = clasesDelDia(vista, hoy);
    const { entrenos, competicion } = judoDelDia(vista, hoy);
    if (!foco.length && !clases.length && !entrenos.length && !competicion.length) {
      const bloques = [T('Hoy no tienes nada pendiente. ¡Buen momento para adelantar algo!')];
      if (triaje.length) bloques.push(T(fraseTriaje(triaje.length)));
      return respuesta(bloques, 'contento');
    }
    // Las tareas, en el orden del Top 3 de Inicio (las tres primeras son el Top 3).
    const items = [
      ...foco.map((t) => itemTarea(t, hoy)),
      ...competicion.map((e) => itemJudo(e)),
      ...clases.map(itemClase),
      ...entrenos.map((e) => itemJudo(e)),
    ];
    const animo = foco.length > 3 ? 'Hay bastante, pero paso a paso se saca todo: empieza por las tres primeras.' : '¡Vamos a por ello!';
    const bloques = [T(`${frasePendientes(vista, hoy)} ${animo}`), L(items)];
    if (triaje.length) bloques.push(T(fraseTriaje(triaje.length)));
    return respuesta(bloques);
  }
  if (!pendientes.length) {
    return respuesta([T(`${capital(cuando)} no tienes nada${eventos.length ? ' pendiente: ¡ya está todo hecho!' : '. Día libre.'}`)], 'contento');
  }
  const tareas = pendientes.filter((e) => e.tipo === 'tarea');
  const clases = pendientes.filter((e) => e.tipo === 'clase');
  const entrenos = pendientes.filter((e) => e.tipo === 'entreno');
  const competicion = pendientes.filter((e) => e.tipo === 'competicion');
  const partes = [];
  if (competicion.length) partes.push(lista(competicion.map((e) => `«${e.titulo}»`)));
  if (tareas.length) partes.push(plural(tareas.length, 'tarea', 'tareas'));
  if (clases.length) partes.push(plural(clases.length, 'clase de judo', 'clases de judo'));
  if (entrenos.length) partes.push(plural(entrenos.length, 'entreno', 'entrenos'));
  const items = pendientes.map((e) =>
    e.tipo === 'tarea'
      ? itemTarea({ ...todasLasTareas(vista).find((t) => t.id === e.id), seccion: e.seccion }, hoy, false, e.vence)
      : itemJudo(e),
  );
  return respuesta([T(`${capital(cuando)} tienes ${lista(partes)}:`), L(items)]);
}

function delRango(vista, r, hoy) {
  const items = [];
  let tareas = 0;
  let entrenos = 0;
  let competicion = 0;
  const vistas = new Set(); // cada tarea se cuenta una vez aunque salga el día de hacer y el de vencer
  for (let f = r.desde; f <= r.hasta; f = sumarDias(f, 1)) {
    for (const e of eventosDelDia(vista, f)) {
      if (e.hecho) continue;
      if (e.tipo === 'tarea') {
        if (vistas.has(e.id)) continue;
        vistas.add(e.id);
      }
      const cuando = capital(fechaRelativa(f, hoy));
      // Los entrenos de la semana tipo solo se cuentan, para no llenar la lista.
      if (e.tipo === 'entreno') entrenos += 1;
      else if (e.tipo !== 'tarea') {
        if (e.tipo === 'competicion') competicion += 1;
        items.push({ titulo: `${e.titulo}`, seccion: 'judo', detalle: `${cuando}${e.hora ? ` a las ${e.hora}` : ''}`, hecho: false, clase: true });
      } else {
        tareas += 1;
        const t = todasLasTareas(vista).find((x) => x.id === e.id);
        const limite = fechaLimite(t);
        const vence = limite && limite !== fechaHacer(t) ? (e.vence ? `vence${t.hora ? ` a las ${t.hora}` : ''}` : `vence ${fechaRelativa(limite, hoy)}${t.hora ? ` a las ${t.hora}` : ''}`) : t.hora ? `a las ${t.hora}` : '';
        items.push({ ...itemTarea({ ...t, seccion: e.seccion }, hoy, false), detalle: `${cuando}${vence ? `, ${vence}` : ''} · ${t.asignatura || NOMBRES[e.seccion]}` });
      }
    }
  }
  if (!items.length && !entrenos) return respuesta([T(`Para ${r.nombre} no tienes nada apuntado. ¡Tranquilidad total!`)], 'contento');
  const clases = items.length - tareas - competicion;
  const partes = [];
  if (competicion) partes.push(plural(competicion, 'cosa de competición', 'cosas de competición'));
  if (tareas) partes.push(plural(tareas, 'tarea pendiente', 'tareas pendientes'));
  if (clases) partes.push(plural(clases, 'clase de judo', 'clases de judo'));
  if (entrenos) partes.push(plural(entrenos, 'entreno', 'entrenos'));
  if (!items.length) return respuesta([T(`Para ${r.nombre} tienes ${lista(partes)}.`)]);
  return respuesta([T(`Para ${r.nombre} tienes ${lista(partes)}:`), L(items.slice(0, 12))]);
}

function atrasadas(vista, hoy) {
  const { atrasadas: a, triaje } = pendientesHasta(vista, hoy);
  if (!a.length && !triaje.length) return respuesta([T('No tienes nada atrasado. ¡Así me gusta!')], 'contento');
  const bloques = [];
  if (a.length) bloques.push(T(`Tienes ${plural(a.length, 'cosa atrasada', 'cosas atrasadas')} de estos días. Yo empezaría por la primera:`), L(a.map((t) => itemTarea(t, hoy))));
  if (triaje.length) {
    bloques.push(
      T(`${a.length ? 'Y' : 'Tienes'} ${plural(triaje.length, 'atrasada', 'atrasadas')} de hace ${UMBRAL_TRIAJE} días o más, apartada${triaje.length === 1 ? '' : 's'} en «Atrasadas para revisar» (en Inicio). Ahí decides una a una: hacer hoy, posponer o borrar.`),
      L(triaje.slice(0, 10).map((t) => itemTarea(t, hoy))),
    );
  }
  return respuesta(bloques);
}

function deTipo(vista, tipo, texto, hoy) {
  let tareas = vista.instituto.tareas
    .filter((t) => !t.hecho && t.tipo === tipo && (!t.fecha || diasHasta(t.fecha, hoy) >= -30))
    .map((t) => ({ ...t, seccion: 'instituto' }));
  const resto = palabras(texto).filter((w) => !/^(examen|examenes|control|controles|prueba|pruebas|deberes|trabajo|trabajos|proximo|proximos|siguiente|cual|cuales|queda|quedan|falta|faltan|dime)$/.test(w));
  if (resto.length) {
    const filtradas = tareas.filter((t) => puntuar(resto.join(' '), t) >= 0.5);
    if (filtradas.length) tareas = filtradas;
  }
  tareas.sort(ordenTareas);
  const nombre = {
    examen: ['examen pendiente', 'exámenes pendientes', 'exámenes'],
    deberes: ['tarea de deberes pendiente', 'tareas de deberes pendientes', 'deberes'],
    trabajo: ['trabajo pendiente', 'trabajos pendientes', 'trabajos'],
  }[tipo];
  if (!tareas.length) return respuesta([T(`No tienes ${nombre[2]} pendientes. ¡Bien!`)], 'contento');
  const primero = tareas.find((t) => t.fecha && diasHasta(t.fecha, hoy) >= 0);
  let frase;
  if (tipo === 'examen' && primero) {
    const d = diasHasta(primero.fecha, hoy);
    const queda = d > 1 ? ` Quedan ${d} días: ¡a estudiar!` : d === 1 ? ' ¡Es mañana, repasa hoy!' : ' ¡Es hoy, mucha suerte!';
    frase = `Tu próximo examen es «${primero.titulo}»${primero.asignatura ? ` (${primero.asignatura})` : ''}, ${fechaRelativa(primero.fecha, hoy)}.${queda}`;
  } else {
    frase = `Tienes ${plural(tareas.length, nombre[0], nombre[1])}:`;
  }
  return respuesta([T(frase), L(tareas.slice(0, 8).map((t) => itemTarea(t, hoy)))]);
}

function deSeccion(vista, s, hoy) {
  // Como en la web: las repeticiones futuras de una tarea diaria no cuentan hasta su día.
  const ocultas = ocultasEnProximas(vista[s].tareas, hoy);
  const pendientes = vista[s].tareas.filter((t) => !t.hecho && !ocultas.has(t.id)).map((t) => ({ ...t, seccion: s })).sort(ordenTareas);
  const mas = ocultas.size ? `, sin contar ${plural(ocultas.size, 'repetición diaria', 'repeticiones diarias')} de los próximos días` : '';
  if (!pendientes.length) {
    return respuesta([T(ocultas.size ? `En ${NOMBRES[s]} lo tienes todo hecho por hoy${mas}.` : `En ${NOMBRES[s]} lo tienes todo hecho. ¡Crack!`)], 'contento');
  }
  return respuesta([T(`En ${NOMBRES[s]} tienes ${plural(pendientes.length, 'cosa pendiente', 'cosas pendientes')}${mas}:`), L(pendientes.slice(0, 10).map((t) => itemTarea(t, hoy)))]);
}

/** «Competición en Torrelavega, el 19 de diciembre (Torrelavega, Cantabria), empieza sobre las 09:00.» */
function fraseEvento(e, hoy) {
  const d = diasHasta(e.fecha, hoy);
  const cuando = d >= 0 ? fechaRelativa(e.fecha, hoy) : `desde ${fechaRelativa(e.fecha, hoy)}`;
  const hora = e.hora && d >= 0 ? `, empieza ${e.aprox ? 'sobre las' : 'a las'} ${e.hora}` : '';
  return `${d >= 0 ? 'Tu próxima cita' : 'Estás en'}: ${e.titulo}, ${cuando}${e.lugar ? ` (${e.lugar})` : ''}${hora}.`;
}

function horarioJudo(vista, hoy, ahora) {
  const judo = vista.judo;
  const semana = semanaJudo(judo);
  const eventos = eventosVigentes(judo, hoy);
  if (!semana.length && !eventos.length) {
    return respuesta([T('Todavía no tienes tu horario de judo. La IA puede añadirlo en los datos.')], 'dudando');
  }
  const bloques = [];
  for (const e of eventos.slice(0, 2)) {
    bloques.push(T(fraseEvento(e, hoy)));
    const agenda = puntosEvento(e).map((a) => ({
      titulo: `${a.fecha ? capital(fechaRelativa(a.fecha, hoy)) : 'Después'} · ${a.texto}`,
      seccion: 'judo',
      detalle: a.hora ? horario(a) : e.lugar || 'Competición',
      hecho: false,
      clase: true,
    }));
    if (esViaje(e)) {
      agenda.push({ titulo: `Vuelta · ${e.hasta ? capital(fechaRelativa(e.hasta, hoy)) : 'sin confirmar'}`, seccion: 'judo', detalle: e.lugar || 'Competición', hecho: false, clase: true });
    }
    bloques.push(L(agenda));
  }
  const prox = proximaClase(vista, hoy, ahora);
  if (prox) {
    const c = prox.clase;
    bloques.push(T(`Tu próxima clase como profe es ${fechaRelativa(prox.fecha, hoy)}${c.hora ? ` a las ${c.hora}` : ''}: ${c.grupo || 'judo'}${c.edades ? ` (${c.edades})` : ''}${c.lugar ? `, en ${c.lugar}` : ''}.`));
  }
  const ent = proximoEntreno(vista, hoy, ahora);
  if (ent) {
    const e = ent.entreno;
    const titulo = e.titulo.charAt(0).toLowerCase() + e.titulo.slice(1);
    const lugar = e.sub && !normalizar(e.titulo).includes(normalizar(e.sub)) ? `, en ${e.sub}` : '';
    bloques.push(T(`Tu próximo entreno es ${fechaRelativa(ent.fecha, hoy)}${e.hora ? ` a las ${e.hora}` : ''}: ${titulo}${lugar}. ¡A darlo todo en el tatami!`));
  }
  if (semana.length) {
    bloques.push(T(`Tu semana${judo.club ? ` (club ${judo.club})` : ''}:`));
    bloques.push(
      L(
        semana.flatMap(({ dia, items }) =>
          items.map((x) => ({
            titulo: `${capital(DIAS[dia])}${x.hora ? ` · ${horario(x)}` : ''}`,
            seccion: 'judo',
            detalle: x.tipo === 'clase' ? `Das clase: ${[x.titulo, x.edades, x.lugar].filter(Boolean).join(' · ')}` : [x.titulo, x.lugar].filter(Boolean).join(' · '),
            hecho: false,
            clase: true,
          })),
        ),
      ),
    );
  }
  return respuesta(bloques);
}

/** El plan para la meta de ahorro, en una frase (lo mismo que enseña Gastos). */
function frasePlan(p, r) {
  const antes = p.fechaTexto ? ` antes del ${p.fechaTexto}` : '';
  if (p.falta <= 0) return `¡Ya tienes apartado todo para «${p.titulo}»!`;
  if (p.vencida) return `La fecha de «${p.titulo}» ya ha pasado y faltaban ${euros(p.falta)}.`;
  let s;
  if (p.esteMes !== null) {
    s = `Para «${p.titulo}» (${euros(p.cantidad)}): la idea es apartar unos ${euros(p.esteMes)} en ${p.mes}.`;
    if (p.despues) s += ` Luego, ${euros(p.despues)} al mes ${p.tramoDespues} y lo tendrás${antes}.`;
    else if (p.resto > 0) s += ` Te faltarían ${euros(p.resto)} más${antes}.`;
    else s += ` Con eso llegas${antes}.`;
    if (r.ingresos > 0) {
      const libre = redondear(r.queda - p.esteMes);
      s += libre >= 0 ? ` Si los apartas, te quedan ${euros(libre)} para el resto de ${p.mes}.` : ` Ahora mismo no te llega: faltan ${euros(-libre)}.`;
    }
  } else if (p.ritmo) {
    s = `Para «${p.titulo}» (${euros(p.cantidad)}) aparta ${euros(p.ritmo)} al mes ${p.tramo} y lo tendrás${antes}.`;
  } else s = `Para «${p.titulo}» te faltan ${euros(p.falta)}.`;
  if (p.ahorrado > 0) s += ` Ya llevas ${euros(p.ahorrado)}.`;
  return s;
}

/** El ahorro del viaje en una frase: lo apartado, el plan y cómo vas (lo mismo que la pestaña Viaje). */
function fraseViaje(v) {
  let s = `${v.titulo}: llevas ${euros(v.ahorrado)} de ${euros(v.cantidad)}.`;
  const p = v.plan;
  if (v.falta <= 0) return `${s} ¡Ya lo tienes!`;
  if (p) {
    s += ` El plan es apartar ${euros(p.mensual)} al mes de ${nombreMes(p.desde)} a ${nombreMes(p.hasta)}${v.donde ? ` (${v.donde.charAt(0).toLowerCase()}${v.donde.slice(1).replace(/\.$/, '')})` : ''}.`;
    if (!v.empezado) s += ` Empiezas en ${nombreMes(p.desde)}.`;
    else if (v.siguiente && v.siguiente.actual) s += ` Este mes toca llegar a ${euros(v.siguiente.acumulado)}.`;
    else if (v.atrasado && v.siguiente) s += ` Vas por detrás: deberías llevar ${euros(v.siguiente.acumulado)}.`;
  } else s += ` Te faltan ${euros(v.falta)}.`;
  return `${s} Va aparte de tu dinero total.`;
}

function gastos(vista, hoy) {
  const g = vista.gastos;
  const r = resumenGastos(g);
  if (!r.hayDatos) return respuesta([T('Aún no tengo datos de gastos. Apunta uno con el botón + o pídeselo a la IA.')], 'dudando');
  const t = dineroTotal(g);
  const v = planViaje(g, hoy);
  const mesHoy = hoy.slice(0, 7);
  const mes = nombreMes(mesHoy);
  const m = gastosDelMes(g, mesHoy);
  const bloques = [];
  if (t) {
    let frase = `Ahora mismo tienes ${euros(t.total)} en total.`;
    const cambios = [];
    if (t.gastos > 0) cambios.push(`−${euros(t.gastos)} en gastos`);
    if (t.ingresos > 0) cambios.push(`+${euros(t.ingresos)} en ingresos`);
    frase += ` El ${Number(t.desde.slice(8, 10))} de ${nombreMes(t.desde)} partías de ${euros(t.inicial)}${cambios.length ? ` (${lista(cambios)} desde entonces)` : ''}.`;
    if (t.ultimo) frase += ` Lo último: ${t.ultimo.nombre}, ${t.ultimo.tipo === 'ingreso' ? '+' : '−'}${euros(t.ultimo.cantidad)}.`;
    bloques.push(T(frase));
  }
  bloques.push(T(`En ${mes} llevas ${euros(m.gastado)} gastados${m.cobrado > 0 ? ` y ${euros(m.cobrado)} cobrados` : ''}.`));
  if (m.categorias.length) {
    bloques.push(
      L(
        m.categorias.map((c) => ({
          titulo: `${c.nombre}: ${euros(c.gastado)}`,
          seccion: 'gastos',
          detalle: c.presupuesto !== null ? `de ${euros(c.presupuesto)} presupuestados` : m.gastado > 0 ? `${Math.round((c.gastado / m.gastado) * 100)} % de lo gastado` : '',
          hecho: false,
        })),
      ),
    );
  }
  const aparte = [
    ...(g.aparte || []).map((x) => (x.cantidad !== null ? `${x.nombre} (${euros(x.cantidad)})` : x.nombre)),
    ...g.fuentes_ingresos.filter((f) => !f.en_cuenta).map((f) => (f.cantidad !== null ? `${f.nombre} (unos ${euros(f.cantidad)} al mes, en efectivo)` : `${f.nombre} (en efectivo)`)),
  ];
  if (aparte.length) bloques.push(T(`Aparte, sin contar en el total: ${lista(aparte)}.`));
  if (v) bloques.push(T(fraseViaje(v)));
  else {
    const p = planMeta(g, hoy);
    if (p) bloques.push(T(frasePlan(p, r)));
  }
  if (g.suscripciones.length) {
    bloques.push(T(`Suscripciones fijas: ${lista(g.suscripciones.map((x) => (x.cantidad !== null ? `${x.nombre} ${euros(x.cantidad)}` : `${x.nombre} (importe por rellenar)`)))}.`));
  }
  for (const f of g.fuentes_ingresos.filter((x) => x.en_cuenta && x.cantidad !== null && x.nota)) bloques.push(T(`Ojo con ${f.nombre}: ${f.nota}`));
  bloques.push(T('Para apuntar un gasto o un ingreso, pulsa el botón + y el total se actualiza solo.'));
  return respuesta(bloques);
}

function progreso(vista, hoy) {
  const r = resumenHoy(vista, hoy);
  const porSeccion = SECCIONES_TAREAS.map((s) => `${NOMBRES[s]}: ${resumenSeccion(vista[s].tareas, hoy).pendientes}`);
  const bloques = [];
  if (r.total) bloques.push(T(`Llevas hecho el ${r.pct} % de lo que tocaba estos días${r.pct >= 80 ? '. ¡Vas como un tiro!' : r.pct >= 50 ? '. ¡Buen ritmo!' : '. ¡Ánimo, que se puede!'}`));
  else bloques.push(T('No había nada con fecha hasta hoy, así que vas al día.'));
  bloques.push(T(`Pendientes por apartado → ${porSeccion.join(' · ')}.`));
  const g = resumenGastos(vista.gastos);
  const v = planViaje(vista.gastos, hoy);
  const p = v && v.plan ? null : planMeta(vista.gastos, hoy);
  if (v && v.plan && v.falta > 0) {
    bloques.push(T(v.empezado && v.siguiente ? `Para el viaje llevas ${euros(v.ahorrado)} de ${euros(v.cantidad)}: este mes toca llegar a ${euros(v.siguiente.acumulado)}.` : `Para el viaje llevas ${euros(v.ahorrado)} de ${euros(v.cantidad)}; empiezas a apartar ${euros(v.plan.mensual)} al mes en ${nombreMes(v.plan.desde)}.`));
  } else if (p && p.vencida && p.falta > 0) {
    bloques.push(T(`La fecha de «${p.titulo}» ya ha pasado y faltaban ${euros(p.falta)}.`));
  } else if (p && p.falta > 0) {
    bloques.push(T(p.esteMes !== null ? `Para «${p.titulo}»: la idea es apartar ${euros(p.esteMes)} este mes.` : p.ritmo ? `Para «${p.titulo}»: aparta ${euros(p.ritmo)} al mes.` : `Para «${p.titulo}» te faltan ${euros(p.falta)}.`));
  } else if (g.hayDatos && g.objetivo > 0) {
    bloques.push(T(g.faltan > 0 ? `En gastos te faltan ${euros(g.faltan)} para tu objetivo de ahorro.` : 'En gastos vas cumpliendo tu objetivo de ahorro.'));
  }
  return respuesta(bloques, r.pct >= 80 ? 'contento' : 'hablando');
}

/** Ids de las repeticiones futuras de las series diarias, que la web no enseña hasta su día. */
function idsOcultos(vista, hoy) {
  const ids = new Set();
  for (const s of SECCIONES_TAREAS) for (const id of ocultasEnProximas(vista[s].tareas, hoy)) ids.add(id);
  return ids;
}

function consejo(vista, hoy) {
  // La primera del Top 3 de hoy; si hoy no hay nada, la próxima por fecha de hacer.
  const { foco } = pendientesHasta(vista, hoy);
  let primera = foco[0];
  if (!primera) {
    const ocultas = idsOcultos(vista, hoy);
    primera = todasLasTareas(vista)
      .filter((t) => !t.hecho && !ocultas.has(t.id) && fechaHacer(t) && diasHasta(fechaHacer(t), hoy) > 0)
      .sort(ordenTareas)[0];
  }
  const bloques = [];
  if (primera) {
    const f = fechaHacer(primera);
    const d = f ? diasHasta(f, hoy) : null;
    const cuando = d === null ? '' : d < 0 ? ', que va atrasada' : d === 0 ? ', que es para hoy' : `, que es para ${fechaRelativa(f, hoy)}`;
    bloques.push(T(`Yo empezaría por «${primera.titulo}»${cuando}. Cuando la termines, dímelo y la marco.`));
    bloques.push(L([itemTarea(primera, hoy)]));
  } else {
    bloques.push(T('No tienes nada pendiente. ¡Aprovecha para descansar o entrenar!'));
  }
  if (vista.mensaje_del_dia) bloques.push(T(`El consejo de hoy: ${vista.mensaje_del_dia}`));
  return respuesta(bloques);
}

function general(vista, hoy) {
  const ocultas = idsOcultos(vista, hoy);
  const todas = todasLasTareas(vista).filter((t) => !t.hecho && !ocultas.has(t.id));
  const mas = ocultas.size ? `, sin contar ${plural(ocultas.size, 'repetición diaria', 'repeticiones diarias')} de los próximos días` : '';
  if (!todas.length) return respuesta([T(ocultas.size ? `No tienes nada más pendiente por hoy${mas}.` : 'No tienes nada pendiente. ¡Todo hecho!')], 'contento');
  const ordenadas = [...todas].sort(ordenTareas);
  return respuesta([
    T(`Tienes ${plural(todas.length, 'tarea pendiente', 'tareas pendientes')} en total${mas}. Estas son las más cercanas:`),
    L(ordenadas.slice(0, 8).map((t) => itemTarea(t, hoy))),
  ]);
}

function sobreTarea(t, hoy) {
  if (t.hecho) return respuesta([T(`«${t.titulo}» ya está hecha. ¡Una menos!`), L([itemTarea(t, hoy)])], 'contento');
  const hacer = fechaHacer(t);
  const limite = fechaLimite(t);
  if (!hacer) return respuesta([T(`«${t.titulo}» está en ${NOMBRES[t.seccion]}, sin fecha.`), L([itemTarea(t, hoy)])]);
  if (limite && limite !== hacer) {
    const dl = diasHasta(limite, hoy);
    const dh = diasHasta(hacer, hoy);
    const toca = dh < 0 ? `tocaba hacerla ${fechaRelativa(hacer, hoy)}` : dh === 0 ? 'toca hacerla hoy' : `toca hacerla ${fechaRelativa(hacer, hoy)}`;
    const extra = dl < 0 ? ' Ya ha vencido: ¡vamos a sacarla!' : dl === 0 ? ' ¡Que no se te pase!' : '';
    return respuesta([T(`«${t.titulo}» vence ${fechaRelativa(limite, hoy)}${t.hora ? ` a las ${t.hora}` : ''} y ${toca}.${extra}`), L([itemTarea(t, hoy)])]);
  }
  const d = diasHasta(hacer, hoy);
  const extra = d < 0 ? ' Va atrasada: ¡vamos a sacarla!' : d === 0 ? ' ¡Que no se te pase!' : d === 1 ? ' ¡Ve preparándolo!' : ` Quedan ${d} días.`;
  return respuesta([T(`«${t.titulo}» ${limite ? 'es' : 'toca hacerla'} ${fechaRelativa(hacer, hoy)}.${extra}`), L([itemTarea(t, hoy)])]);
}

function desconocido() {
  return respuesta(
    [
      T(azar(['Eso se me escapa… ¡pero Claude seguro que lo sabe!', 'Uf, de eso no sé. ¡Se lo preguntamos a Claude!', 'Ahí no llego yo solo, pero Claude sí.'])),
      T('Le copio tu pregunta junto con tus datos y te abro Claude: solo tienes que pegarlo.'),
      B([{ texto: 'Preguntar a Claude', accion: 'claude' }]),
    ],
    'dudando',
    { desconocido: true },
  );
}

/* ---------- apuntar tareas ---------- */

const RE_ANADIR =
  /^(?:oye\s+|porfa\s+|por\s+favor\s+|asta\s+)?(?:anade(?:me)?|anadir|apunta(?:me)?|apuntar|anota(?:me)?|anotar|agrega(?:me)?|agregar|recuerdame|nueva\s+tarea|crea(?:me)?\s+(?:una\s+)?(?:tarea|recordatorio|nota))\b/;

const ASIGNATURAS = [
  [/\b(?:matematicas?|mates?)\b/, 'Matemáticas'],
  [/\blengua\b/, 'Lengua'],
  [/\bliteratura\b/, 'Literatura'],
  [/\bingles\b/, 'Inglés'],
  [/\bfrances\b/, 'Francés'],
  [/\baleman\b/, 'Alemán'],
  [/\bhistoria\b/, 'Historia'],
  [/\bgeografia\b/, 'Geografía'],
  [/\b(?:fisica\s+y\s+quimica|fyq|quimica)\b/, 'Física y Química'],
  [/\b(?:educacion\s+fisica|gimnasia)\b/, 'Educación Física'],
  [/\bfisica\b/, 'Física y Química'],
  [/\bbiologia\b/, 'Biología'],
  [/\btecnologia\b/, 'Tecnología'],
  [/\binformatica\b/, 'Informática'],
  [/\bfilosofia\b/, 'Filosofía'],
  [/\blatin\b/, 'Latín'],
  [/\bgriego\b/, 'Griego'],
  [/\beconomia\b/, 'Economía'],
  [/\bmusica\b/, 'Música'],
  [/\b(?:plastica|dibujo)\b/, 'Plástica'],
  [/\breligion\b/, 'Religión'],
];
const PALABRAS_INSTITUTO = /\b(?:instituto|insti|examen|examenes|control|deberes|ejercicios?|tema|redaccion|lectura|libro|estudiar|repasar|exposicion|selectividad|evau|ebau|recuperacion)\b/;
const PALABRAS_JUDO = /\b(?:judo|cinturon|cinturones|kata|randori|ukemis?|torneo|tatami|dojo|alumnos|entreno|entrenamiento|alevin|alevines|infantil|infantiles|competicion|judogi|kimono|grado|club)\b/;

function asignaturaDe(n, vista) {
  for (const [re, nombre] of ASIGNATURAS) if (re.test(n)) return nombre;
  for (const t of vista.instituto.tareas) {
    if (t.asignatura && new RegExp(`\\b${normalizar(t.asignatura)}\\b`).test(n)) return t.asignatura;
  }
  return '';
}

function limpiarTitulo(original, fecha) {
  let s = original
    .replace(/^[\s¿¡"'«“]+/, '')
    .replace(/^asta\s*[,:]?\s+/i, '')
    .replace(new RegExp(flexible('\\s*,?\\s*\\b(?:por\\s+favor|porfa)\\b'), 'gi'), ' ');
  s = s.replace(new RegExp(flexible(RE_ANADIR.source.replace('^', '^\\s*')), 'i'), ' ');
  s = s.replace(new RegExp(`^\\s*(?:${flexible('(?:una|la|otra|esta)\\s+')})?${flexible('(?:tarea|recordatorio|cosa|nota)')}(?:\\s*:|\\s+${flexible('(?:de|para|que)')}\\b)?`, 'i'), ' ');
  s = s.replace(/^\s*(?:que|de|:)\s+/i, ' ');
  if (fecha) s = s.replace(new RegExp(flexible(fecha.patron), 'i'), ' ');
  s = s.replace(new RegExp(flexible('\\b(?:en|al|a)\\s+(?:el\\s+)?(?:apartado\\s+de\\s+|seccion\\s+de\\s+)?(?:instituto|personal|judo)\\b'), 'i'), ' ');
  s = s.replace(new RegExp(flexible('\\b(?:es\\s+)?(?:muy\\s+)?(?:urgente|importante|con\\s+prioridad\\s+(?:alta|media|baja)|prioridad\\s+(?:alta|media|baja)|sin\\s+prisa)\\b'), 'gi'), ' ');
  s = s.replace(/\s+/g, ' ').trim();
  s = s.replace(/^(?:[,:;.-]\s*)+|(?:\s*[,:;.-])+$/g, '').trim();
  s = s.replace(new RegExp(`^${flexible('(?:que|de|para|el|la|a)')}\\s+`, 'i'), '');
  s = s.replace(new RegExp(`\\s+${flexible('(?:para|el|la|de|del|a|y|en)')}$`, 'i'), '');
  return capital(s.trim()).slice(0, 200);
}

function planAnadir(original, n, vista, hoy) {
  const fecha = leerFecha(n, hoy);
  let seccion = '';
  if (/\b(?:en|al|a)\s+(?:el\s+)?(?:apartado\s+de\s+|seccion\s+de\s+)?instituto\b/.test(n)) seccion = 'instituto';
  else if (/\b(?:en|al|a)\s+(?:el\s+)?(?:apartado\s+de\s+|seccion\s+de\s+)?personal\b/.test(n)) seccion = 'personal';
  else if (/\b(?:en|al|a)\s+(?:el\s+)?(?:apartado\s+de\s+|seccion\s+de\s+)?judo\b/.test(n)) seccion = 'judo';
  const asignatura = asignaturaDe(n, vista);
  if (!seccion) seccion = PALABRAS_JUDO.test(n) ? 'judo' : asignatura || PALABRAS_INSTITUTO.test(n) ? 'instituto' : 'personal';
  const titulo = limpiarTitulo(original, fecha);
  if (!titulo) {
    return respuesta([T('¿Qué quieres que apunte? Dímelo así: «Apunta estudiar historia para el jueves».')], 'dudando');
  }
  let prioridad = 'media';
  if (/\b(?:urgente|importante|prioridad\s+alta|con\s+prioridad\s+alta)\b/.test(n)) prioridad = 'alta';
  else if (/\b(?:sin\s+prisa|prioridad\s+baja|cuando\s+pueda)\b/.test(n)) prioridad = 'baja';
  const campos = { titulo, fecha: fecha ? (fecha.tipo === 'dia' ? fecha.fecha : fecha.desde) : '', prioridad, notas: '' };
  if (seccion === 'instituto') {
    campos.asignatura = asignatura;
    campos.tipo = /\b(?:examen|control|prueba|recuperacion)\b/.test(n) ? 'examen' : /\b(?:trabajo|proyecto|exposicion|presentacion)\b/.test(n) ? 'trabajo' : 'deberes';
  }
  return { tipo: 'anadir', seccion, campos };
}

/** Lo que dice Asta después de apuntar una tarea. */
export function textoAnadida(tarea, seccion, hoy = hoyISO()) {
  const cuando = tarea.fecha ? ` para ${fechaRelativa(tarea.fecha, hoy)}` : ' sin fecha';
  return respuesta(
    [
      T(`${azar(['¡Apuntado!', '¡Hecho, apuntada!', '¡Marchando!'])} «${tarea.titulo}» en ${NOMBRES[seccion]}${cuando}.`),
      L([itemTarea({ ...tarea, seccion }, hoy)]),
      B([
        { texto: 'Deshacer', accion: 'deshacer-anadir', id: tarea.id },
        { texto: `Ver ${NOMBRES[seccion]}`, accion: 'ir', ruta: seccion },
      ]),
    ],
    'contento',
  );
}

/* ---------- marcar tareas como hechas ---------- */

const RE_MARCAR =
  /^(?:marca(?:me)?|marcar|tacha(?:me)?|tachar|completa|completar|termina|terminar|finaliza|cierra)\b|\b(?:ya\s+)?(?:he|hemos|acabo\s+de)\s+(?:hecho|terminado|acabado|completado|entregado|hacer|terminar|acabar|entregar)\b|\bya\s+(?:hice|termine|acabe|entregue|esta\s+hech[oa]|tengo\s+hech[oa])\b|\bcomo\s+(?:hech[oa]|completad[oa]|terminad[oa])\b/;

function planMarcar(n, vista, hoy) {
  const consulta = n
    .replace(RE_MARCAR, ' ')
    .replace(/\b(?:ya|lo|la|el|de|del|como|hech[oa]|completad[oa]|terminad[oa]|tarea|que|he|hecho)\b/g, ' ')
    .trim();
  // Si una tarea diaria coincide, vale la de hoy (o la atrasada), no sus repeticiones futuras.
  const ocultas = idsOcultos(vista, hoy);
  const candidatas = buscarTareas(consulta, vista, { soloPendientes: true });
  const visibles = candidatas.filter((t) => !ocultas.has(t.id));
  const pendientes = visibles.length ? visibles : candidatas;
  if (consulta && !pendientes.length) {
    const [hecha] = buscarTareas(consulta, vista).filter((t) => t.hecho);
    if (hecha && hecha.parecido >= 0.5) {
      return respuesta([T(`«${hecha.titulo}» ya la tenías marcada como hecha. ¡Bien hecho!`), L([itemTarea(hecha, hoy)])], 'contento');
    }
  }
  if (!consulta || !pendientes.length) {
    const { foco: opciones } = pendientesHasta(vista, hoy);
    if (!opciones.length) {
      return respuesta([T('No encuentro esa tarea entre las pendientes. Dime alguna palabra de su título y la busco.')], 'dudando');
    }
    return respuesta(
      [T(consulta ? 'No encuentro esa tarea. ¿Es alguna de estas? Toca el círculo para marcarla:' : '¿Cuál has terminado? Toca el círculo para marcarla:'), L(opciones.map((t) => itemTarea(t, hoy)))],
      'dudando',
    );
  }
  const [mejor, segunda] = pendientes;
  const claro = mejor.parecido >= 0.5 && (!segunda || mejor.parecido - segunda.parecido >= 0.15);
  if (claro) return { tipo: 'marcar', id: mejor.id, titulo: mejor.titulo, seccion: mejor.seccion };
  const parecidas = pendientes.filter((t) => t.parecido >= Math.max(0.34, mejor.parecido - 0.2)).slice(0, 5);
  return respuesta([T('Tengo varias que se parecen. ¿Cuál es? Toca el círculo para marcarla:'), L(parecidas.map((t) => itemTarea(t, hoy)))], 'dudando');
}

/** Lo que dice Asta después de marcar una tarea como hecha. */
export function textoMarcada(tarea, hoy = hoyISO()) {
  return respuesta(
    [
      T(`${azar(['¡Una menos!', '¡Así se hace!', '¡Toma ya!'])} He marcado «${tarea.titulo}» como hecha.`),
      B([{ texto: 'Deshacer', accion: 'deshacer-marcar', id: tarea.id }]),
    ],
    'contento',
  );
}

/* ---------- entender la frase ---------- */

const RE = {
  ayuda: /\b(?:ayuda|que\s+(?:puedes|sabes)\s+hacer|como\s+(?:funcionas|te\s+uso)|comandos|instrucciones)\b/,
  quien: /\b(?:quien\s+eres|como\s+te\s+llamas|que\s+eres|presentate)\b/,
  saludo: /^(?:hola+|holi|buenas|buenos\s+dias|buenas\s+(?:tardes|noches)|hey|ey|que\s+tal|que\s+pasa|saludos)\b/,
  gracias: /\b(?:gracias|grax|thanks?|genial|perfecto|guay|vale|ok|okey|okay|jaja\w*|jeje\w*|crack|maquina|top)\b/,
  atrasadas: /\b(?:atrasad[ao]s?|retrasad[ao]s?|vencid[ao]s?|se\s+me\s+(?:ha|han)\s+pasado|llevo\s+tarde)\b/,
  examen: /\b(?:examen|examenes|control|controles|prueba|pruebas)\b/,
  deberes: /\bdeberes\b/,
  trabajo: /\btrabajos?\b/,
  gastos: /\b(?:gastos?|gastado|dinero|ahorr[oa]r?|ahorro|recort\w*|presupuesto|euros?|pasta|pagar|compras?|suscripcion(?:es)?|ingresos?|cobrad[oa]|cobro|apartar|paises\s+bajos|holanda|saldo|revolut|amsterdam)\b/,
  progreso: /\b(?:como\s+voy|que\s+tal\s+voy|resumen|progreso|estado|cuanto\s+llevo|balance|cuant[ao]s?\s+(?:tareas\s+|cosas\s+)?(?:he\s+(?:hecho|terminado|acabado)|llevo\s+hech[ao]s))\b/,
  consejo: /\b(?:consejo|que\s+hago|por\s+donde\s+empiezo|que\s+me\s+recomiendas|prioridad(?:es)?|motivame|animo|que\s+deberia)\b/,
  clases: /\b(?:clases|horario|entrenos?|entrenamientos?|entrenar|tatami|dar\s+clase|proxima\s+clase|clase\s+de\s+judo|competicion(?:es)?|competir|torneos?|campeonatos?|pesaje|training\s+camp)\b/,
  judo: /\bjudo\b/,
  instituto: /\b(?:instituto|insti|cole)\b/,
  personal: /\bpersonal(?:es)?\b/,
  buscar: /^(?:y\s+)?(?:cuando|para\s+cuando|que\s+dia|donde\s+esta|busca|buscame)\b/,
  general: /\b(?:tareas|pendientes?|que\s+tengo|que\s+me\s+queda|que\s+hay|que\s+toca|me\s+toca)\b/,
  pregunta: /^(?:que|cuant|cuales|como)/,
};

// Palabras de "tema" que no sirven para reconocer una tarea concreta.
const TEMAS = /\b(?:judo|clases?|entren\w*|competicion(?:es)?|competir|pesaje|torneos?|campeonatos?|tatami|horario|instituto|insti|personal|gastos?|hoy|manana|semana|proxima|proximo|siguiente)\b/g;

/**
 * Entiende lo que le escribes a Asta.
 * @param {string} entrada lo que ha escrito la persona
 * @param {object} vista los datos que se ven en la web
 */
export function pensar(entrada, vista, hoy = hoyISO(), ahora = new Date()) {
  const n = normalizar(entrada);
  if (!n) return respuesta([T('¿Me dices algo? Escríbeme lo que necesites.')], 'dudando');

  if (RE_ANADIR.test(n)) return planAnadir(String(entrada), n, vista, hoy);
  if (RE_MARCAR.test(n) && !RE.pregunta.test(n)) return planMarcar(n, vista, hoy);
  if (RE.ayuda.test(n)) return ayuda();
  if (RE.quien.test(n)) return quienSoy();
  const corta = n.split(' ').length <= 4;
  if (RE.gracias.test(n) && corta) {
    return respuesta([T(azar(['¡A mandar! Aquí estoy para lo que necesites.', '¡De nada! Seguimos dándolo todo.', '¡Para eso estoy!']))], 'contento');
  }
  // Un saludo solo ("hola", "buenas") se contesta con el resumen; si trae pregunta, se contesta la pregunta.
  const sinSaludo = n.replace(RE.saludo, ' ').replace(/\basta\b/g, ' ').trim();
  if (RE.saludo.test(n) && !sinSaludo) return saludo(vista, hoy, ahora);
  const q = sinSaludo || n;

  // "¿Cuándo es…?": primero se busca una tarea concreta (los exámenes, deberes y trabajos van aparte).
  if (RE.buscar.test(q) && !RE.examen.test(q) && !RE.deberes.test(q) && !RE.trabajo.test(q)) {
    const consulta = q.replace(RE.buscar, ' ').replace(TEMAS, ' ');
    const encontradas = buscarTareas(consulta, vista);
    if (encontradas.length && encontradas[0].parecido >= 0.5) return sobreTarea(encontradas[0], hoy);
  }

  if (RE.gastos.test(q)) return gastos(vista, hoy);
  if (RE.atrasadas.test(q)) return atrasadas(vista, hoy);
  if (RE.examen.test(q)) return deTipo(vista, 'examen', q, hoy);
  if (RE.deberes.test(q)) return deTipo(vista, 'deberes', q, hoy);
  if (RE.progreso.test(q)) return progreso(vista, hoy);
  if (RE.consejo.test(q)) return consejo(vista, hoy);
  if (RE.judo.test(q) || RE.clases.test(q)) {
    if (RE.clases.test(q) || /\bcuando\b/.test(q) || !vista.judo.tareas.some((t) => !t.hecho)) return horarioJudo(vista, hoy, ahora);
    return deSeccion(vista, 'judo', hoy);
  }
  if (RE.trabajo.test(q)) return deTipo(vista, 'trabajo', q, hoy);

  const fecha = leerFecha(q, hoy);
  if (fecha) return fecha.tipo === 'dia' ? delDia(vista, fecha.fecha, hoy) : delRango(vista, fecha, hoy);
  if (RE.instituto.test(q)) return deSeccion(vista, 'instituto', hoy);
  if (RE.personal.test(q)) return deSeccion(vista, 'personal', hoy);
  if (RE.general.test(q)) return general(vista, hoy);

  // ¿Habla de alguna tarea concreta? ("lo del dentista")
  const encontradas = buscarTareas(q.replace(TEMAS, ' '), vista);
  if (encontradas.length && encontradas[0].parecido >= 0.67) return sobreTarea(encontradas[0], hoy);
  if (RE.saludo.test(n)) return saludo(vista, hoy, ahora);
  return desconocido();
}

/** Texto que se copia para Claude: la pregunta, la fecha y todos los datos. */
export function textoParaClaude(pregunta, datosJson, hoy = hoyISO()) {
  const [a, m, d] = hoy.split('-').map(Number);
  const fecha = `${DIAS[diaSemana(hoy)]} ${d} de ${MESES[m - 1]} de ${a}`;
  const p = String(pregunta || '').trim();
  return [
    'Hola, Claude. Te escribo desde Asta, mi organizador personal (instituto, cosas personales, las clases de judo que doy y mis gastos del mes).',
    `Hoy es ${fecha}. Estos son mis datos actuales en JSON:`,
    '```json',
    datosJson,
    '```',
    p ? `Mi pregunta: ${p}` : 'Ayúdame a organizarme con estos datos.',
    'Respóndeme en español, de forma breve y práctica.',
  ].join('\n');
}
