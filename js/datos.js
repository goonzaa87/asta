// Datos de Asta: lectura, validación, cambios locales e importación/exportación.
// Las funciones "puras" (sin efectos secundarios) se exportan para poder probarlas.

export const SECCIONES_TAREAS = ['instituto', 'personal', 'judo'];
export const PRIORIDADES = ['alta', 'media', 'baja'];
const PESO_PRIORIDAD = { alta: 0, media: 1, baja: 2 };

export const CLAVES = {
  remoto: 'asta.remoto',
  importado: 'asta.importado',
  cambios: 'asta.cambios',
  url: 'asta.url',
  importadoT: 'asta.importadoT',
};
// Antes la web se llamaba PlanGRV: se copian sus datos guardados la primera vez.
const PREFIJO_ANTIGUO = 'plangrv.';
export const URL_POR_DEFECTO = 'datos.json';

/* ---------- utilidades ---------- */

const esObjeto = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const tieneClave = (obj, k) => Object.prototype.hasOwnProperty.call(obj, k);
const clonar = (v) => JSON.parse(JSON.stringify(v));

function texto(v) {
  if (typeof v === 'string') return v;
  if (typeof v === 'number' && Number.isFinite(v)) return String(v);
  if (typeof v === 'boolean') return String(v);
  return '';
}

function numero(v) {
  const n = typeof v === 'string' ? Number(v.trim().replace(',', '.')) : Number(v);
  return Number.isFinite(n) ? n : 0;
}

export const redondear = (n) => Math.round(n * 100) / 100;

/* ---------- fechas ---------- */

const dos = (n) => String(n).padStart(2, '0');

export function hoyISO(d = new Date()) {
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
}

export function ahoraISO(d = new Date()) {
  return `${hoyISO(d)}T${dos(d.getHours())}:${dos(d.getMinutes())}:${dos(d.getSeconds())}`;
}

/** Devuelve "AAAA-MM-DD" si la fecha es real, o "" si no se entiende. */
export function soloFecha(v) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(texto(v).trim());
  if (!m) return '';
  const a = Number(m[1]);
  const mes = Number(m[2]);
  const d = Number(m[3]);
  const f = new Date(Date.UTC(a, mes - 1, d));
  const real = f.getUTCFullYear() === a && f.getUTCMonth() === mes - 1 && f.getUTCDate() === d;
  return real ? `${m[1]}-${m[2]}-${m[3]}` : '';
}

/** Días que faltan desde hoy hasta la fecha (negativo si ya pasó). */
export function diasHasta(fecha, hoy = hoyISO()) {
  const [a, m, d] = fecha.split('-').map(Number);
  const [ha, hm, hd] = hoy.split('-').map(Number);
  return Math.round((Date.UTC(a, m - 1, d) - Date.UTC(ha, hm - 1, hd)) / 86400000);
}

/** Acepta "2026-12-11T07:00:00" (y también con espacio en vez de T). */
function fechaHoraValida(v) {
  const s = texto(v).trim().replace(/^(\d{4}-\d{2}-\d{2}) (\d)/, '$1T$2');
  return /^\d{4}-\d{2}-\d{2}/.test(s) && Number.isFinite(Date.parse(s)) ? s : '';
}

/** Suma (o resta) días a una fecha "AAAA-MM-DD". */
export function sumarDias(fecha, n) {
  const [a, m, d] = fecha.split('-').map(Number);
  const f = new Date(Date.UTC(a, m - 1, d + n));
  return `${f.getUTCFullYear()}-${dos(f.getUTCMonth() + 1)}-${dos(f.getUTCDate())}`;
}

/** Día de la semana empezando en lunes: lunes = 0 … domingo = 6. */
export function diaSemana(fecha) {
  const [a, m, d] = fecha.split('-').map(Number);
  return (new Date(Date.UTC(a, m - 1, d)).getUTCDay() + 6) % 7;
}

/* ---------- fecha de hacer y fecha límite ----------
   «fecha» es la fecha límite real (cuándo vence de verdad; "" si no tiene).
   «hacer» es cuándo toca ponerse con ella; si no viene, es la misma que «fecha».
   Así los datos antiguos (solo «fecha») se siguen leyendo igual. */

/** Fecha de hacer: «hacer» si la tiene; si no, su fecha límite. "" si no tiene ninguna. */
export const fechaHacer = (t) => (t && (t.hacer || t.fecha)) || '';
/** Fecha límite real (cuándo vence): «fecha». "" si no tiene. */
export const fechaLimite = (t) => (t && t.fecha) || '';
/**
 * Umbral del triaje: una tarea pendiente cuya fecha de hacer pasó hace 7 días o más va a
 * «Atrasadas para revisar» en vez de a «Hoy». Las de 1 a 6 días de retraso siguen en «Hoy».
 */
export const UMBRAL_TRIAJE = 7;

/**
 * Dónde va una tarea hoy: 'hecha', 'sinFecha', 'triaje' (atrasada 7 días o más),
 * 'atrasada' (atrasada de hacer, de 1 a 6 días), 'hoy' o 'futura'. Solo mira la fecha de hacer.
 */
export function situacion(t, hoy = hoyISO()) {
  if (t.hecho) return 'hecha';
  const f = fechaHacer(t);
  if (!f) return 'sinFecha';
  const d = diasHasta(f, hoy);
  if (d <= -UMBRAL_TRIAJE) return 'triaje';
  if (d < 0) return 'atrasada';
  if (d === 0) return 'hoy';
  return 'futura';
}

/** Fechas de los botones de posponer. «Semana que viene» = dentro de 7 días (el mismo día de la semana que viene). */
export function opcionesPosponer(hoy = hoyISO()) {
  return [
    { clave: 'hoy', texto: 'Hoy', fecha: hoy },
    { clave: 'manana', texto: 'Mañana', fecha: sumarDias(hoy, 1) },
    { clave: 'tres', texto: 'En 3 días', fecha: sumarDias(hoy, 3) },
    { clave: 'semana', texto: 'Semana que viene', fecha: sumarDias(hoy, 7) },
  ];
}

const DIAS = ['lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo'];
const sinTildes = (s) => s.normalize('NFD').replace(/\p{M}/gu, '');

/** Convierte "miércoles", "Miercoles"… en su número (lunes = 0). -1 si no se entiende. */
export function indiceDia(dia) {
  return DIAS.indexOf(sinTildes(texto(dia)).trim().toLowerCase());
}

export function marcaTiempo(datos) {
  const s = datos && typeof datos.actualizado === 'string' ? datos.actualizado : '';
  const t = s ? Date.parse(s) : NaN;
  return Number.isFinite(t) ? t : 0;
}

/* ---------- validación y normalización ---------- */

/** «9:05», «09:05» o «9.05» → «09:05»; cualquier otra cosa → null. */
function horaTarea(v) {
  const m = /^(\d{1,2})[:.](\d{2})$/.exec(texto(v).trim());
  if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) return null;
  return `${m[1].padStart(2, '0')}:${m[2]}`;
}

export function normalizarTarea(t, s, i, avisos = [], usados = new Set()) {
  if (!esObjeto(t)) {
    avisos.push(`En "${s}" hay un elemento que no es una tarea; se ha ignorado.`);
    return null;
  }
  const titulo = texto(t.titulo).trim().slice(0, 300);
  if (!titulo) {
    avisos.push(`En "${s}" hay una tarea sin título; se ha ignorado.`);
    return null;
  }
  let id = texto(t.id).trim();
  if (!id) {
    id = `${s}-${i + 1}`;
    avisos.push(`La tarea "${titulo}" no tenía "id"; se le ha puesto "${id}".`);
  }
  if (id === '__proto__') id = 'proto';
  if (usados.has(id)) {
    let n = 2;
    while (usados.has(`${id}-${n}`)) n += 1;
    avisos.push(`El id "${id}" estaba repetido; se ha cambiado por "${id}-${n}".`);
    id = `${id}-${n}`;
  }
  usados.add(id);
  const fecha = soloFecha(t.fecha);
  if (texto(t.fecha).trim() && !fecha) {
    avisos.push(`No entiendo la fecha de "${titulo}" (el formato correcto es 2026-12-11).`);
  }
  const tarea = {
    ...t,
    id,
    titulo,
    fecha,
    prioridad: PRIORIDADES.includes(t.prioridad) ? t.prioridad : 'media',
    hecho: t.hecho === true || t.hecho === 'true',
    notas: texto(t.notas).trim(),
  };
  // Hora opcional («16:20»); si no se entiende queda en null. Es la hora de «fecha» (la del vencimiento o la cita).
  if ('hora' in t) tarea.hora = horaTarea(t.hora);
  // Fecha de hacer opcional: si falta o va vacía, cuenta la fecha límite.
  if ('hacer' in t) {
    tarea.hacer = soloFecha(t.hacer);
    if (texto(t.hacer).trim() && !tarea.hacer) {
      avisos.push(`No entiendo la fecha de hacer de "${titulo}" (el formato correcto es 2026-12-11); se usa su fecha límite.`);
    } else if (tarea.hacer && fecha && tarea.hacer > fecha) {
      avisos.push(`La fecha de hacer de "${titulo}" (${tarea.hacer}) es posterior a su fecha límite (${fecha}).`);
    }
  }
  if (s === 'instituto') {
    tarea.asignatura = texto(t.asignatura).trim();
    tarea.tipo = texto(t.tipo).trim().toLowerCase();
  }
  return tarea;
}

function normalizarTareas(lista, s, avisos, usados) {
  if (lista === undefined || lista === null) return [];
  if (!Array.isArray(lista)) {
    avisos.push(`En "${s}", "tareas" debería ser una lista [ ... ]; se ha ignorado.`);
    return [];
  }
  const salida = [];
  lista.forEach((t, i) => {
    const tarea = normalizarTarea(t, s, i, avisos, usados);
    if (tarea) salida.push(tarea);
  });
  return salida;
}

/** Lista de judo (clases, entrenamientos o eventos): si no es una lista, avisa y la deja vacía. */
function listaJudo(lista, nombre, avisos) {
  if (lista === undefined || lista === null) return [];
  if (!Array.isArray(lista)) {
    avisos.push(`En "judo", "${nombre}" debería ser una lista [ ... ]; se ha ignorado.`);
    return [];
  }
  return lista.filter(esObjeto);
}

const siNo = (v) => v === true || v === 'true';

/**
 * «lunes, miércoles y viernes» → una entrada por día. Si un día no se entiende, se avisa
 * (si no, la clase o el entreno no saldría en la semana, el calendario ni el chat).
 */
function porDias(lista, que, avisos) {
  return lista.flatMap((x) => {
    if (!x.dia) return [x];
    const partes = x.dia.split(/\s*(?:,|;|\/|&|\+|\by\b|\be\b)\s*/).map((d) => d.trim()).filter(Boolean);
    const buenas = partes.filter((d) => indiceDia(d) >= 0);
    if (buenas.length < partes.length || !buenas.length) {
      avisos.push(`En "judo", no entiendo el día "${x.dia}" de ${que} "${x.titulo || x.grupo || ''}" (pon lunes, martes, miércoles…).`);
      return [x];
    }
    return buenas.map((d) => ({ ...x, dia: d }));
  });
}

/** Hora de judo («9:00» → «09:00»); vacía si no hay; si no se entiende, aviso y vacía. */
function horaJudo(v, que, avisos) {
  if (texto(v).trim() === '') return '';
  const h = horaTarea(v);
  if (!h) avisos.push(`En "judo", no entiendo la hora "${texto(v)}" de ${que} (el formato es 18:30).`);
  return h || '';
}

/** Las clases que das: día, hora de inicio y fin, grupo, sitio, dirección y edades del grupo. */
function normalizarClases(lista, avisos) {
  return porDias(listaJudo(lista, 'clases', avisos)
    .map((c) => ({
      ...c,
      dia: texto(c.dia).trim().toLowerCase(),
      hora: horaJudo(c.hora, `la clase "${texto(c.grupo).trim()}"`, avisos),
      hasta: horaJudo(c.hasta, `la clase "${texto(c.grupo).trim()}"`, avisos),
      grupo: texto(c.grupo).trim(),
      lugar: texto(c.lugar).trim(),
      direccion: texto(c.direccion).trim(),
      edades: texto(c.edades).trim(),
    }))
    .filter((c) => c.dia || c.grupo), 'la clase', avisos);
}

/** Tus entrenamientos de la semana tipo. «aprox» = la hora es aproximada. */
function normalizarEntrenamientos(lista, avisos) {
  return porDias(listaJudo(lista, 'entrenamientos', avisos)
    .map((e) => ({
      ...e,
      dia: texto(e.dia).trim().toLowerCase(),
      hora: horaJudo(e.hora, `el entreno "${texto(e.titulo).trim()}"`, avisos),
      hasta: horaJudo(e.hasta, `el entreno "${texto(e.titulo).trim()}"`, avisos),
      aprox: siNo(e.aprox),
      titulo: texto(e.titulo).trim() || 'Entrenamiento',
      lugar: texto(e.lugar).trim(),
      notas: texto(e.notas).trim(),
    }))
    .filter((e) => e.dia), 'el entreno', avisos);
}

/** Competiciones y otros eventos con fecha. «hasta» vacío = vuelta sin confirmar. */
function normalizarEventos(lista, avisos) {
  const fechaMala = (v) => texto(v).trim() !== '' && !soloFecha(v);
  return listaJudo(lista, 'eventos', avisos)
    .filter((e) => {
      if (!texto(e.titulo).trim() || !soloFecha(e.fecha)) {
        avisos.push(`En "judo", el evento "${texto(e.titulo).trim() || 'sin título'}" necesita "titulo" y una "fecha" como 2026-12-19; se ha ignorado.`);
        return false;
      }
      return true;
    })
    .map((e, i) => ({
      ...e,
      id: texto(e.id).trim() || `jud-evento-${i + 1}`,
      tipo: texto(e.tipo).trim().toLowerCase() || 'competicion',
      titulo: texto(e.titulo).trim(),
      lugar: texto(e.lugar).trim(),
      fecha: soloFecha(e.fecha),
      hora: horaJudo(e.hora, `"${texto(e.titulo).trim()}"`, avisos),
      aprox: siNo(e.aprox),
      hasta: fechaMala(e.hasta) ? (avisos.push(`En "judo", no entiendo la vuelta "${texto(e.hasta)}" de "${texto(e.titulo).trim()}"; se deja sin confirmar.`), '') : soloFecha(e.hasta),
      notas: texto(e.notas).trim(),
      agenda: (Array.isArray(e.agenda) ? e.agenda : [])
        .filter(esObjeto)
        .filter((a) => {
          if (!fechaMala(a.fecha)) return true;
          avisos.push(`En "judo", no entiendo la fecha "${texto(a.fecha)}" de "${texto(a.texto).trim()}" (el formato es 2026-12-19); se ha ignorado.`);
          return false;
        })
        .map((a) => ({ ...a, fecha: soloFecha(a.fecha), hora: horaJudo(a.hora, `"${texto(a.texto).trim()}"`, avisos), aprox: siNo(a.aprox), texto: texto(a.texto).trim() }))
        .filter((a) => a.texto),
    }))
    .filter((e) => e.titulo && e.fecha);
}

/** Importe en euros; null si aún no se sabe («por rellenar»). */
function importe(v) {
  if (v === null || v === undefined || typeof v === 'boolean') return null;
  if (typeof v === 'string' && !v.trim()) return null;
  const n = typeof v === 'string' ? Number(v.trim().replace(',', '.')) : Number(v);
  return Number.isFinite(n) ? n : null;
}

function listaGastos(lista, nombre, avisos) {
  if (lista === undefined || lista === null) return [];
  if (!Array.isArray(lista)) {
    avisos.push(`En "gastos", "${nombre}" debería ser una lista [ ... ]; se ha ignorado.`);
    return [];
  }
  return lista.filter(esObjeto);
}

/** Ingresos, suscripciones y gastos habituales: nombre, importe (o null = por rellenar) y nota. */
const conceptos = (lista, nombre, avisos) =>
  listaGastos(lista, nombre, avisos).map((x) => ({
    ...x,
    nombre: texto(x.nombre).trim() || 'Sin nombre',
    cantidad: importe(x.cantidad),
    nota: texto(x.nota).trim(),
  }));

/* ---------- movimientos de dinero ----------
   Cada movimiento: id, fecha, nombre (el concepto), cantidad (siempre positiva) y tipo:
   «gasto» (resta del total), «ingreso» (suma) o «viaje» (lo apartado para el viaje: va aparte,
   ni suma ni resta del total). Opcional: categoria y nota. */

export const TIPOS_MOVIMIENTO = ['gasto', 'ingreso', 'viaje'];
export const SIN_CATEGORIA = 'Sin categoría';

/** Comprueba un movimiento. Devuelve el movimiento limpio o null (y lo explica en avisos). */
export function normalizarMovimiento(m, i = 0, avisos = [], usados = new Set()) {
  if (!esObjeto(m)) {
    avisos.push('En "gastos", hay un movimiento que no es un objeto { ... }; se ha ignorado.');
    return null;
  }
  const nombre = texto(m.nombre ?? m.concepto).trim().slice(0, 200);
  const fecha = soloFecha(m.fecha);
  const bruto = importe(m.cantidad ?? m.importe);
  if (!nombre || !fecha || bruto === null || bruto === 0) {
    avisos.push(`En "gastos", el movimiento ${nombre ? `"${nombre}"` : `número ${i + 1}`} necesita "nombre", "fecha" (2026-12-11) y "cantidad"; se ha ignorado.`);
    return null;
  }
  let tipo = texto(m.tipo).trim().toLowerCase();
  if (!TIPOS_MOVIMIENTO.includes(tipo)) {
    if (tipo) avisos.push(`En "gastos", no entiendo el tipo "${tipo}" del movimiento "${nombre}" (puede ser gasto, ingreso o viaje); se toma como gasto.`);
    tipo = 'gasto';
  }
  let id = texto(m.id).trim();
  if (!id) id = `mov-${fecha}-${i + 1}`;
  if (id === '__proto__') id = 'mov-proto';
  if (usados.has(id)) {
    let n = 2;
    while (usados.has(`${id}-${n}`)) n += 1;
    avisos.push(`El id "${id}" estaba repetido; se ha cambiado por "${id}-${n}".`);
    id = `${id}-${n}`;
  }
  usados.add(id);
  const r = { ...m, id, fecha, nombre, cantidad: redondear(Math.abs(bruto)), tipo, categoria: texto(m.categoria).trim(), nota: texto(m.nota).trim() };
  delete r.concepto;
  delete r.importe;
  return r;
}

/** Plan de ahorro del viaje: cuánto al mes y de qué mes a qué mes (AAAA-MM). */
function normalizarPlan(p) {
  if (!esObjeto(p)) return null;
  const mensual = numero(p.mensual);
  const mes = (v) => (/^\d{4}-(0[1-9]|1[0-2])$/.test(texto(v).trim()) ? texto(v).trim() : '');
  const desde = mes(p.desde);
  const hasta = mes(p.hasta);
  if (!(mensual > 0) || !desde || !hasta || hasta < desde) return null;
  return { ...p, mensual: redondear(mensual), desde, hasta, nota: texto(p.nota).trim() };
}

function normalizarGastos(g, avisos = [], usados = new Set()) {
  const o = esObjeto(g) ? g : {};
  const r = {
    ...o,
    mes: texto(o.mes).trim(),
    ingresos: numero(o.ingresos),
    objetivo_ahorro: numero(o.objetivo_ahorro),
    categorias: listaGastos(o.categorias, 'categorias', avisos).map((c) => ({
      ...c,
      nombre: texto(c.nombre).trim() || 'Sin nombre',
      // null = sin presupuesto: solo se apunta lo gastado.
      presupuesto: importe(c.presupuesto),
      gastado: numero(c.gastado),
    })),
    recortes: listaGastos(o.recortes, 'recortes', avisos).map((x) => ({
      ...x,
      categoria: texto(x.categoria).trim(),
      cantidad: numero(x.cantidad),
      consejo: texto(x.consejo).trim(),
    })),
    resumen: texto(o.resumen).trim(),
    fuentes_ingresos: conceptos(o.fuentes_ingresos, 'fuentes_ingresos', avisos).map((f) => ({
      ...f,
      en_cuenta: !(f.en_cuenta === false || f.en_cuenta === 'false'),
    })),
    suscripciones: conceptos(o.suscripciones, 'suscripciones', avisos),
    habituales: conceptos(o.habituales, 'habituales', avisos),
    // Dinero que va aparte y no cuenta en el total (saldo de Vinted, efectivo…).
    aparte: conceptos(o.aparte, 'aparte', avisos),
    movimientos: listaGastos(o.movimientos, 'movimientos', avisos)
      .map((m, i) => normalizarMovimiento(m, i, avisos, usados))
      .filter(Boolean),
  };
  // Punto de partida del dinero total: lo que tenías ese día, antes de sus movimientos.
  if (esObjeto(o.saldo) && importe(o.saldo.cantidad) !== null && soloFecha(o.saldo.fecha)) {
    r.saldo = { ...o.saldo, cantidad: redondear(importe(o.saldo.cantidad)), fecha: soloFecha(o.saldo.fecha), nota: texto(o.saldo.nota).trim() };
  } else {
    if (o.saldo !== undefined && o.saldo !== null) avisos.push('En "gastos", "saldo" necesita "cantidad" y "fecha" (2026-12-13); se ha ignorado.');
    delete r.saldo;
  }
  // Si hay fuentes de ingresos, «ingresos» es la suma de las que van a la cuenta.
  const enCuenta = r.fuentes_ingresos.filter((f) => f.en_cuenta && f.cantidad !== null);
  if (enCuenta.length) {
    const suma = redondear(enCuenta.reduce((acc, f) => acc + f.cantidad, 0));
    if (tieneClave(o, 'ingresos') && numero(o.ingresos) !== suma) {
      avisos.push(`En "gastos", "ingresos" (${numero(o.ingresos)}) no coincide con la suma de "fuentes_ingresos" en cuenta (${suma}); se usa la suma.`);
    }
    r.ingresos = suma;
  }
  if (esObjeto(o.meta) && numero(o.meta.cantidad) > 0) {
    r.meta = {
      ...o.meta,
      titulo: texto(o.meta.titulo).trim() || 'Ahorro',
      cantidad: numero(o.meta.cantidad),
      ahorrado: Math.max(0, numero(o.meta.ahorrado)),
      fecha: soloFecha(o.meta.fecha),
      nota: texto(o.meta.nota).trim(),
      detalle: texto(o.meta.detalle).trim(),
      donde: texto(o.meta.donde).trim(),
    };
    const plan = normalizarPlan(o.meta.plan);
    if (plan) r.meta.plan = plan;
    else {
      if (o.meta.plan !== undefined && o.meta.plan !== null) avisos.push('En "gastos", "meta.plan" necesita "mensual" (euros al mes), "desde" y "hasta" (AAAA-MM); se ha ignorado.');
      delete r.meta.plan;
    }
  } else {
    if (o.meta !== undefined && o.meta !== null) avisos.push('En "gastos", "meta" necesita una "cantidad" mayor que 0; se ha ignorado.');
    delete r.meta;
  }
  if (r.mes && !/^\d{4}-(0[1-9]|1[0-2])$/.test(r.mes)) {
    avisos.push(`En "gastos", no entiendo el mes "${r.mes}" (el formato es 2026-12).`);
    r.mes = '';
  }
  const hasta = soloFecha(o.gastado_hasta);
  if (hasta) r.gastado_hasta = hasta;
  else delete r.gastado_hasta;
  const p = o.ahorro_previsto;
  if (p === undefined || p === null || p === '' || !Number.isFinite(Number(texto(p).replace(',', '.')))) {
    delete r.ahorro_previsto;
  } else {
    r.ahorro_previsto = numero(p);
  }
  return r;
}

/**
 * Comprueba y ordena unos datos. Devuelve { ok: true, datos, avisos } o { ok: false, error }.
 * Es tolerante: lo que no entiende lo ignora y lo explica en "avisos".
 */
export function validar(obj) {
  if (!esObjeto(obj)) {
    return { ok: false, error: 'Los datos tienen que ser un objeto JSON: deben empezar por { y acabar por }.' };
  }
  const apartados = ['instituto', 'personal', 'judo', 'gastos'];
  if (!apartados.some((k) => tieneClave(obj, k))) {
    return {
      ok: false,
      error: 'No encuentro ningún apartado. Tiene que haber al menos uno de estos: "instituto", "personal", "judo" o "gastos".',
    };
  }
  const avisos = [];
  const usados = new Set();
  const datos = { ...obj };
  datos.version = Number(obj.version) || 1;
  datos.actualizado = fechaHoraValida(obj.actualizado);
  if (texto(obj.actualizado).trim() && !datos.actualizado) {
    avisos.push('No entiendo la fecha de "actualizado" (el formato correcto es 2026-12-11T07:00:00).');
  }
  datos.mensaje_del_dia = texto(obj.mensaje_del_dia).trim();
  for (const s of SECCIONES_TAREAS) {
    if (tieneClave(obj, s) && !esObjeto(obj[s])) {
      avisos.push(`"${s}" debería ser un objeto { ... }; se ha ignorado.`);
    }
    const sec = esObjeto(obj[s]) ? obj[s] : {};
    datos[s] = { ...sec, tareas: normalizarTareas(sec.tareas, s, avisos, usados) };
  }
  datos.judo.club = texto(datos.judo.club).trim();
  datos.judo.clases = normalizarClases(datos.judo.clases, avisos);
  datos.judo.entrenamientos = normalizarEntrenamientos(datos.judo.entrenamientos, avisos);
  datos.judo.eventos = normalizarEventos(datos.judo.eventos, avisos);
  if (tieneClave(obj, 'gastos') && !esObjeto(obj.gastos)) {
    avisos.push('"gastos" debería ser un objeto { ... }; se ha ignorado.');
  }
  datos.gastos = normalizarGastos(obj.gastos, avisos, usados);
  return { ok: true, datos, avisos };
}

export function datosVacios() {
  return validar({ instituto: {} }).datos;
}

/** Lee el texto pegado (JSON) y lo valida. Admite el bloque ```json ... ``` que ponen algunas IA. */
export function interpretarTexto(entrada) {
  let t = typeof entrada === 'string' ? entrada.trim() : '';
  if (!t) return { ok: false, error: 'No hay nada que importar: pega primero el texto de los datos.' };
  t = t.replace(/^```[a-zA-Z]*\s*/, '').replace(/\s*```$/, '').trim();
  let obj;
  try {
    obj = JSON.parse(t);
  } catch (e) {
    const ini = t.indexOf('{');
    const fin = t.lastIndexOf('}');
    let recuperado = false;
    if (ini >= 0 && fin > ini) {
      try {
        obj = JSON.parse(t.slice(ini, fin + 1));
        recuperado = true;
      } catch {
        recuperado = false;
      }
    }
    if (!recuperado) {
      return {
        ok: false,
        error: `El texto no es un JSON válido. Comprueba que esté completo (desde la primera { hasta la última }) y que no tenga comentarios. Detalle técnico: ${e.message}`,
      };
    }
  }
  return validar(obj);
}

/** Elige qué datos mostrar: los más recientes entre los de la web y los importados. */
export function elegirBase(remoto, importado) {
  if (remoto && importado) {
    if (remoto.ejemplo === true) return { datos: importado, origen: 'importado' };
    return marcaTiempo(importado) >= marcaTiempo(remoto)
      ? { datos: importado, origen: 'importado' }
      : { datos: remoto, origen: 'web' };
  }
  if (importado) return { datos: importado, origen: 'importado' };
  if (remoto) return { datos: remoto, origen: 'web' };
  return { datos: null, origen: 'ninguno' };
}

/* ---------- cambios locales (lo que se marca, añade o borra en el móvil) ---------- */

// "tiempos" guarda cuándo se tocó por última vez cada tarea en este dispositivo (milisegundos).
// Sirve para la sincronización: si dos dispositivos cambian la misma tarea, gana el cambio más reciente.
// "hacer" guarda lo pospuesto: id → { de, a, v }. «a» es la nueva fecha de hacer, «de» la fecha de hacer
// que tenía la tarea en los datos cuando se pospuso y «v» el "actualizado" de esos datos. Si llegan datos
// más nuevos con otra fecha de hacer (por ejemplo, la IA la reprograma o ya copia la pospuesta), manda lo de
// los datos y lo pospuesto se olvida en todos los dispositivos. Posponer nunca toca la fecha límite.
// "tiemposHacer" es como "tiempos", pero solo para lo pospuesto: así posponer en un dispositivo no pisa
// una tarea marcada o borrada en otro.
// "movimientos" son los gastos, ingresos y ahorros del viaje apuntados en un dispositivo (captura rápida o
// Gastos). Se sincronizan igual que las tareas añadidas: por id, con su hora en "tiempos". Para borrar un
// movimiento de los datos se usa "borradas", como con las tareas (los id no se repiten entre unos y otros).
export function cambiosVacios() {
  return { hechos: {}, anadidas: { instituto: [], personal: [], judo: [] }, borradas: [], hacer: {}, tiempos: {}, tiemposHacer: {}, movimientos: [] };
}

/** Los id de las tareas y movimientos que tienen algún cambio guardado (marcada, añadida, borrada o pospuesta). */
export function idsConCambios(c) {
  const ids = new Set([...Object.keys(c.hechos), ...c.borradas, ...Object.keys(c.hacer || {})]);
  for (const s of SECCIONES_TAREAS) for (const t of c.anadidas[s]) ids.add(t.id);
  for (const m of c.movimientos || []) ids.add(m.id);
  return ids;
}

export function normalizarCambios(c) {
  const r = cambiosVacios();
  if (!esObjeto(c)) return r;
  if (esObjeto(c.hechos)) {
    for (const [id, v] of Object.entries(c.hechos)) {
      if (typeof v === 'boolean' && id !== '__proto__') r.hechos[id] = v;
    }
  }
  if (esObjeto(c.anadidas)) {
    for (const s of SECCIONES_TAREAS) {
      const lista = Array.isArray(c.anadidas[s]) ? c.anadidas[s] : [];
      const usados = new Set();
      r.anadidas[s] = lista.map((t, i) => normalizarTarea(t, s, i, [], usados)).filter(Boolean);
    }
  }
  if (Array.isArray(c.borradas)) {
    r.borradas = [...new Set(c.borradas.filter((id) => typeof id === 'string'))];
  }
  if (Array.isArray(c.movimientos)) {
    const usados = new Set();
    r.movimientos = c.movimientos.map((m, i) => normalizarMovimiento(m, i, [], usados)).filter(Boolean);
  }
  if (esObjeto(c.hacer)) {
    for (const [id, p] of Object.entries(c.hacer)) {
      const a = esObjeto(p) ? soloFecha(p.a) : '';
      if (a && id !== '__proto__') r.hacer[id] = { de: soloFecha(p.de), a, v: typeof p.v === 'string' ? p.v.slice(0, 40) : '' };
    }
  }
  for (const clave of ['tiempos', 'tiemposHacer']) {
    if (!esObjeto(c[clave])) continue;
    for (const [id, t] of Object.entries(c[clave])) {
      if (id !== '__proto__' && typeof t === 'number' && Number.isFinite(t) && t > 0) r[clave][id] = t;
    }
  }
  return r;
}

/** Junta los datos base con los cambios locales. No modifica nada de lo que recibe. */
export function aplicarCambios(base, cambios) {
  const v = clonar(base);
  const borradas = new Set(cambios.borradas);
  for (const s of SECCIONES_TAREAS) {
    const ids = new Set(v[s].tareas.map((t) => t.id));
    const extra = (cambios.anadidas[s] || []).filter((t) => !ids.has(t.id));
    v[s].tareas = [...v[s].tareas.filter((t) => !borradas.has(t.id)), ...clonar(extra)].map((t) => {
      let r = tieneClave(cambios.hechos, t.id) ? { ...t, hecho: cambios.hechos[t.id] } : t;
      // Pospuesta: solo si los datos siguen teniendo la fecha de hacer de cuando se pospuso.
      const p = tieneClave(cambios.hacer, t.id) ? cambios.hacer[t.id] : null;
      if (p && fechaHacer(r) === p.de) r = { ...r, hacer: p.a };
      return r;
    });
  }
  // Movimientos: los de los datos (menos los borrados) y, después, los apuntados en los dispositivos.
  const movDatos = v.gastos.movimientos || [];
  const enDatos = new Set(movDatos.map((m) => m.id));
  v.gastos.movimientos = [...movDatos.filter((m) => !borradas.has(m.id)), ...clonar((cambios.movimientos || []).filter((m) => !enDatos.has(m.id)))];
  return v;
}

const DIAS_TIEMPOS = 90;

/** Quita de los cambios locales lo que ya no hace falta porque los datos base ya lo incluyen. */
export function limpiarCambios(base, cambios, ahora = Date.now()) {
  const c = clonar(cambios);
  const enBase = new Map();
  for (const s of SECCIONES_TAREAS) for (const t of base[s].tareas) enBase.set(t.id, t);
  for (const s of SECCIONES_TAREAS) c.anadidas[s] = (c.anadidas[s] || []).filter((t) => !enBase.has(t.id));
  const enAnadidas = new Set(SECCIONES_TAREAS.flatMap((s) => c.anadidas[s].map((t) => t.id)));
  for (const id of Object.keys(c.hechos)) {
    const t = enBase.get(id);
    const sobra = t ? t.hecho === c.hechos[id] : !enAnadidas.has(id);
    if (sobra) delete c.hechos[id];
  }
  // Movimientos apuntados que ya están en los datos (la IA los ha copiado): sobran aquí.
  const movBase = new Set((base.gastos && base.gastos.movimientos ? base.gastos.movimientos : []).map((m) => m.id));
  c.movimientos = (c.movimientos || []).filter((m) => !movBase.has(m.id));
  c.borradas = c.borradas.filter((id) => enBase.has(id) || movBase.has(id));
  // Lo pospuesto sobra si la tarea ya no existe o si los datos ya traen otra fecha de hacer (la IA
  // la ha reprogramado o ya ha copiado la pospuesta: manda lo nuevo). Solo se decide con datos al menos
  // tan nuevos como los de cuando se pospuso; con datos más viejos (un dispositivo que aún no ha cargado
  // los de hoy) se guarda sin aplicarlo. Al olvidarlo se apunta la hora para que los demás también lo olviden.
  const anadidas = new Map(SECCIONES_TAREAS.flatMap((s) => c.anadidas[s].map((t) => [t.id, t])));
  const version = texto(base.actualizado);
  for (const [id, p] of Object.entries(c.hacer)) {
    const t = enBase.get(id) || anadidas.get(id);
    const vigente = t && fechaHacer(t) === p.de && p.a !== p.de;
    if (vigente || (p.a !== p.de && version < p.v)) continue;
    delete c.hacer[id];
    c.tiemposHacer[id] = Math.max(ahora, (c.tiemposHacer[id] || 0) + 1);
  }
  // Las horas de tareas sin cambios se olvidan pasados unos meses para que no crezca sin fin.
  const conCambios = idsConCambios(c);
  for (const clave of ['tiempos', 'tiemposHacer']) {
    for (const [id, t] of Object.entries(c[clave])) {
      if (!conCambios.has(id) && ahora - t > DIAS_TIEMPOS * 86400000) delete c[clave][id];
    }
  }
  return c;
}

/* ---------- cálculos para las pantallas ---------- */

/** Por fecha de hacer (las que no tienen, al final), prioridad y título. */
function ordenTareas(a, b) {
  return (
    (fechaHacer(a) || '9999-99-99').localeCompare(fechaHacer(b) || '9999-99-99') ||
    PESO_PRIORIDAD[a.prioridad] - PESO_PRIORIDAD[b.prioridad] ||
    a.titulo.localeCompare(b.titulo, 'es')
  );
}

/**
 * Orden del foco del día (el Top 3 y el resto de «Hoy»). Siempre da el mismo resultado:
 *   1. prioridad (urgencia): alta, media, baja;
 *   2. fecha límite más cercana (las ya vencidas primero; sin fecha límite, al final);
 *   3. más días de retraso en la fecha de hacer;
 *   4. hora (con hora, de más temprano a más tarde; sin hora, después);
 *   5. título y, si todo coincide, el id.
 */
export function ordenFoco(a, b) {
  return (
    PESO_PRIORIDAD[a.prioridad] - PESO_PRIORIDAD[b.prioridad] ||
    (fechaLimite(a) || '9999-99-99').localeCompare(fechaLimite(b) || '9999-99-99') ||
    (fechaHacer(a) || '9999-99-99').localeCompare(fechaHacer(b) || '9999-99-99') ||
    (a.hora || '99:99').localeCompare(b.hora || '99:99') ||
    a.titulo.localeCompare(b.titulo, 'es') ||
    (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
  );
}

/* Series diarias: la misma tarea repetida en días seguidos (p. ej. «Ponte las férulas» cada
   noche). Los datos no cambian: solo se decide qué se enseña en «Próximos días». */

const normal = (v) => sinTildes(String(v ?? '')).toLowerCase().replace(/\s+/g, ' ').trim();

/* Dos tareas son «la misma» si coinciden título, asignatura, tipo y notas (sin contar
   mayúsculas, tildes ni espacios de más). Así no se juntan, por ejemplo, tres «Examen» de
   asignaturas distintas. Los exámenes y los trabajos nunca forman serie. */
const NUNCA_EN_SERIE = new Set(['examen', 'trabajo']);
const claveSerie = (t) => [t.titulo, t.asignatura, t.tipo, t.notas].map(normal).join('|');

/**
 * Tareas de un apartado que forman parte de una serie diaria: la misma tarea en dos o más
 * días seguidos. Cuentan también las ya hechas. Devuelve un Map id → { desde, hasta } con el
 * primer y el último día de su serie.
 */
export function seriesDiarias(tareas) {
  const porTitulo = new Map();
  for (const t of tareas) {
    if (!t.fecha || NUNCA_EN_SERIE.has(normal(t.tipo))) continue;
    const k = claveSerie(t);
    if (!porTitulo.has(k)) porTitulo.set(k, []);
    porTitulo.get(k).push(t);
  }
  const series = new Map();
  for (const grupo of porTitulo.values()) {
    if (grupo.length < 2) continue;
    const fechas = [...new Set(grupo.map((t) => t.fecha))].sort();
    let inicio = 0;
    for (let i = 1; i <= fechas.length; i += 1) {
      if (i < fechas.length && sumarDias(fechas[i - 1], 1) === fechas[i]) continue;
      if (i - inicio >= 2) {
        const desde = fechas[inicio];
        const hasta = fechas[i - 1];
        for (const t of grupo) if (t.fecha >= desde && t.fecha <= hasta) series.set(t.id, { desde, hasta });
      }
      inicio = i;
    }
  }
  return series;
}

/**
 * Ids que no se enseñan en «Próximos días» por ser repeticiones futuras de una serie diaria.
 * Si la serie ya ha empezado (tiene algún día hoy o antes), no sale ninguna de las que quedan:
 * cada una aparece en «Hoy» el día que le toca. Si aún no ha empezado, sale solo su primer
 * día pendiente, para que no pille por sorpresa.
 */
export function ocultasEnProximas(tareas, hoy = hoyISO(), series = seriesDiarias(tareas)) {
  const ocultas = new Set();
  const primeras = new Set();
  const futuras = tareas.filter((t) => !t.hecho && series.has(t.id) && diasHasta(fechaHacer(t), hoy) > 0).sort(ordenTareas);
  for (const t of futuras) {
    const { desde } = series.get(t.id);
    const k = `${claveSerie(t)}|${desde}`;
    if (diasHasta(desde, hoy) <= 0 || primeras.has(k)) ocultas.add(t.id);
    else primeras.add(k);
  }
  return ocultas;
}

/**
 * Grupos de un apartado según la fecha de hacer: «triaje» (atrasadas 7 días o más, para revisar),
 * «atrasadas» (de hacer, de 1 a 6 días), «hoy», «proximas», «repeticiones» (las repeticiones futuras
 * de una serie diaria, que no van en «Próximos días»), «sinFecha» y «hechas».
 * «atrasadas» y «hoy» van en el orden del foco del día; lo demás, por fecha de hacer.
 */
export function agruparTareas(tareas, hoy = hoyISO()) {
  const g = { triaje: [], atrasadas: [], hoy: [], proximas: [], repeticiones: [], sinFecha: [], hechas: [] };
  const ocultas = ocultasEnProximas(tareas, hoy);
  for (const t of tareas) {
    const sit = situacion(t, hoy);
    if (sit === 'hecha') g.hechas.push(t);
    else if (sit === 'sinFecha') g.sinFecha.push(t);
    else if (sit === 'triaje') g.triaje.push(t);
    else if (sit === 'atrasada') g.atrasadas.push(t);
    else if (sit === 'hoy') g.hoy.push(t);
    else if (ocultas.has(t.id)) g.repeticiones.push(t);
    else g.proximas.push(t);
  }
  for (const [k, lista] of Object.entries(g)) lista.sort(k === 'atrasadas' || k === 'hoy' ? ordenFoco : ordenTareas);
  return g;
}

/** Lo pendiente sin las repeticiones futuras de las series diarias (las que no se enseñan). */
export function resumenSeccion(tareas, hoy = hoyISO()) {
  const ocultas = ocultasEnProximas(tareas, hoy);
  const pendientes = tareas.filter((t) => !t.hecho && !ocultas.has(t.id));
  const cuenta = (sit) => pendientes.filter((t) => situacion(t, hoy) === sit).length;
  return {
    total: tareas.length,
    pendientes: pendientes.length,
    triaje: cuenta('triaje'),
    atrasadas: cuenta('atrasada'),
    paraHoy: cuenta('hoy'),
    proxima: pendientes.filter((t) => fechaHacer(t) && diasHasta(fechaHacer(t), hoy) >= 0).sort(ordenTareas)[0] || null,
  };
}

/** Lo de hoy de los tres apartados (lo que toca hoy y lo atrasado de hacer de 1 a 6 días), en el orden del foco. */
export function tareasParaHoy(vista, hoy = hoyISO()) {
  const lista = [];
  for (const s of SECCIONES_TAREAS) {
    for (const t of vista[s].tareas) {
      const sit = situacion(t, hoy);
      if (sit === 'hoy' || sit === 'atrasada') lista.push({ ...t, seccion: s });
    }
  }
  return lista.sort(ordenFoco);
}

/** Las atrasadas de 7 días o más de los tres apartados, de la más antigua a la más reciente. */
export function tareasParaRevisar(vista, hoy = hoyISO()) {
  const lista = [];
  for (const s of SECCIONES_TAREAS) {
    for (const t of vista[s].tareas) if (situacion(t, hoy) === 'triaje') lista.push({ ...t, seccion: s });
  }
  return lista.sort(ordenTareas);
}

/** El foco del día para Inicio: las 3 más importantes de hoy, el resto de hoy y lo que hay que revisar. */
export function focoDelDia(vista, hoy = hoyISO()) {
  const deHoy = tareasParaHoy(vista, hoy);
  return { top3: deHoy.slice(0, 3), resto: deHoy.slice(3), triaje: tareasParaRevisar(vista, hoy) };
}

/**
 * Resumen del día para la portada: lo de hoy (con lo atrasado de hacer de 1 a 6 días), lo que hay
 * que revisar, lo de la semana y el % hecho de lo que tocaba estos días (fecha de hacer de hoy o de
 * los 6 días anteriores; lo de triaje no cuenta).
 */
export function resumenHoy(vista, hoy = hoyISO()) {
  let paraHoy = 0;
  let atrasadas = 0;
  let triaje = 0;
  let semana = 0;
  let hechas = 0;
  let total = 0;
  for (const s of SECCIONES_TAREAS) {
    const ocultas = ocultasEnProximas(vista[s].tareas, hoy);
    for (const t of vista[s].tareas) {
      const f = fechaHacer(t);
      if (!f) continue;
      const d = diasHasta(f, hoy);
      if (d <= 0 && d > -UMBRAL_TRIAJE) {
        total += 1;
        if (t.hecho) hechas += 1;
      }
      const sit = situacion(t, hoy);
      if (sit === 'hoy') paraHoy += 1;
      else if (sit === 'atrasada') atrasadas += 1;
      else if (sit === 'triaje') triaje += 1;
      else if (sit === 'futura' && d <= 7 && !ocultas.has(t.id)) semana += 1;
    }
  }
  return { paraHoy, atrasadas, triaje, semana, hechas, total, pct: total ? Math.round((hechas / total) * 100) : 100 };
}

/** Tareas pendientes en cada uno de los próximos 7 días (hoy incluido) según su fecha de hacer, para las minigráficas. */
export function cargaSemana(tareas, hoy = hoyISO()) {
  const dias = Array.from({ length: 7 }, (_, i) => ({ fecha: sumarDias(hoy, i), n: 0 }));
  const ocultas = ocultasEnProximas(tareas, hoy); // como en «Próximos días»
  for (const t of tareas) {
    if (t.hecho || !fechaHacer(t) || ocultas.has(t.id)) continue;
    const d = diasHasta(fechaHacer(t), hoy);
    if (d >= 0 && d < 7) dias[d].n += 1;
  }
  return dias;
}

/* ---------- judo: semana tipo y competiciones ---------- */

const porHora = (a, b) => (a.hora || '').localeCompare(b.hora || '');

/** Lo fijo de un día de la semana (0 = lunes): las clases que das y tus entrenamientos, por hora. */
export function judoDelDiaSemana(judo, dia) {
  const clases = judo.clases
    .filter((c) => indiceDia(c.dia) === dia)
    .map((c) => ({ tipo: 'clase', hora: c.hora, hasta: c.hasta, aprox: false, titulo: c.grupo || 'Clase de judo', lugar: c.lugar, direccion: c.direccion, edades: c.edades, notas: '' }));
  const entrenos = (judo.entrenamientos || [])
    .filter((e) => indiceDia(e.dia) === dia)
    .map((e) => ({ tipo: 'entreno', hora: e.hora, hasta: e.hasta, aprox: e.aprox, titulo: e.titulo, lugar: e.lugar, notas: e.notas }));
  return [...clases, ...entrenos].sort(porHora);
}

/** Semana tipo de lunes a domingo; solo los días que tienen algo. */
export function semanaJudo(judo) {
  return DIAS.map((_, dia) => ({ dia, items: judoDelDiaSemana(judo, dia) })).filter((d) => d.items.length);
}

/** Días que dura un evento sin fecha de vuelta (p. ej. un training camp) que se sigue enseñando. */
const DIAS_SIN_VUELTA = 7;

/** Primer día de un evento: el más temprano entre su fecha y su agenda. */
export function inicioEvento(e) {
  return [e.fecha, ...(e.agenda || []).map((a) => a.fecha)].filter(Boolean).sort()[0];
}

/** El último día con fecha del evento: su fecha o lo último de la agenda. */
function ultimoConFecha(e) {
  return [e.fecha, ...(e.agenda || []).map((a) => a.fecha)].filter(Boolean).sort().pop();
}

/** ¿El evento es un viaje? (tiene vuelta confirmada o algo «después» sin fecha, como un training camp). */
export function esViaje(e) {
  return !!e.hasta || (e.agenda || []).some((a) => !a.fecha);
}

/**
 * Último día que ocupa el evento: la vuelta confirmada; si no la hay pero hay algo «después» sin fecha
 * (p. ej. un training camp), unos días más tras lo último con fecha. Nunca se inventa la vuelta.
 */
export function hastaEvento(e) {
  const fin = [ultimoConFecha(e), e.hasta].filter(Boolean).sort().pop();
  if (e.hasta) return fin;
  return (e.agenda || []).some((a) => !a.fecha) ? sumarDias(fin, DIAS_SIN_VUELTA) : fin;
}

/** Eventos que aún no han pasado (o en curso), del más cercano al más lejano. */
export function eventosVigentes(judo, hoy = hoyISO()) {
  return (judo.eventos || [])
    .filter((e) => diasHasta(hastaEvento(e), hoy) >= 0)
    .sort((a, b) => a.fecha.localeCompare(b.fecha));
}

/** La agenda del evento con el propio evento incluido si ningún punto cae en su fecha (los de «después», al final). */
export function puntosEvento(e) {
  const agenda = e.agenda || [];
  const principal = { fecha: e.fecha, hora: e.hora, aprox: e.aprox, texto: e.titulo };
  const puntos = agenda.some((a) => a.fecha === e.fecha) ? [...agenda] : [...agenda, principal];
  return puntos.sort((a, b) => (a.fecha || '9999').localeCompare(b.fecha || '9999'));
}

/** Lo de un evento en una fecha concreta: los puntos de su agenda con esa fecha (o el propio evento). */
function agendaDelDia(e, fecha) {
  const agenda = e.agenda || [];
  const delDia = puntosEvento(e)
    .filter((a) => a.fecha === fecha)
    .map((a) => ({ hora: a.hora, aprox: a.aprox, texto: a.texto }));
  if (delDia.length) return delDia;
  // Un hueco entre puntos con fecha (p. ej. pesaje el 18 y competición el 20): sigues con el evento, sin entrenos de Madrid.
  if (fecha > inicioEvento(e) && fecha < ultimoConFecha(e)) return [{ hora: '', aprox: false, texto: e.titulo }];
  // Entre lo último con fecha y la vuelta sigues fuera: lo que está «después» (el training camp) y, el día de la vuelta, la vuelta.
  if (fecha <= ultimoConFecha(e) || fecha > hastaEvento(e)) return [];
  if (e.hasta && fecha === e.hasta) return [{ hora: '', aprox: false, texto: 'Vuelta a casa' }];
  const despues = agenda.filter((a) => !a.fecha).map((a) => ({ hora: a.hora, aprox: a.aprox, texto: a.texto }));
  return despues.length ? despues : [{ hora: '', aprox: false, texto: e.titulo }];
}

/**
 * Lo que hay un día concreto: judo (clases, entrenos y competiciones) y tareas. Cada tarea sale el día
 * que toca hacerla; si su fecha límite es otro día, ese día sale también como «vence» (con la hora,
 * que es la del vencimiento).
 */
export function eventosDelDia(vista, fecha) {
  const dia = diaSemana(fecha);
  const judo = vista.judo;
  const competicion = [];
  for (const e of judo.eventos || []) {
    for (const a of agendaDelDia(e, fecha)) {
      competicion.push({ tipo: 'competicion', seccion: 'judo', hora: a.hora, titulo: a.texto, sub: e.lugar || e.titulo, hecho: false, id: e.id });
    }
  }
  // Los días de competición (pesaje, viaje, competición) no se enseñan tus entrenos de la semana tipo.
  const clases = judoDelDiaSemana(judo, dia)
    .filter((x) => x.tipo === 'clase' || !competicion.length)
    .map((x) => ({ tipo: x.tipo, seccion: 'judo', hora: x.hora, titulo: x.titulo, sub: x.lugar, hecho: false }));
  const deJudo = [...competicion, ...clases].sort(porHora);
  const tareas = [];
  for (const s of SECCIONES_TAREAS) {
    for (const t of vista[s].tareas) {
      const hacer = fechaHacer(t);
      const limite = fechaLimite(t);
      if (hacer === fecha || limite === fecha) {
        const vence = hacer !== fecha;
        const hora = limite === fecha ? t.hora || '' : '';
        tareas.push({ tipo: 'tarea', seccion: s, hora, titulo: t.titulo, sub: t.asignatura || '', hecho: t.hecho, id: t.id, vence });
      }
    }
  }
  tareas.sort((a, b) => Number(a.hecho) - Number(b.hecho) || a.titulo.localeCompare(b.titulo, 'es'));
  // Lo que tiene hora va junto y por orden (así se ve si una tarea choca con una clase); después, lo que no tiene hora.
  const conHora = [...deJudo, ...tareas.filter((t) => t.hora)].sort(porHora);
  return [...conHora, ...tareas.filter((t) => !t.hora)];
}

export function resumenGastos(g) {
  const suma = (lista, f) => redondear(lista.reduce((acc, x) => acc + f(x), 0));
  const fuentes = g.fuentes_ingresos || [];
  const suscripciones = g.suscripciones || [];
  const conImporte = (l) => l.filter((x) => typeof x.cantidad === 'number');
  const presupuesto = suma(g.categorias, (c) => c.presupuesto ?? 0);
  const gastado = suma(g.categorias, (c) => c.gastado);
  const comprometido = suma(g.categorias, (c) => Math.max(c.presupuesto ?? 0, c.gastado));
  const calculadoPorIA = typeof g.ahorro_previsto === 'number';
  const previsto = redondear(calculadoPorIA ? g.ahorro_previsto : g.ingresos - comprometido);
  const recortes = suma(g.recortes, (r) => r.cantidad);
  return {
    hayDatos:
      g.ingresos !== 0 ||
      g.categorias.length > 0 ||
      g.objetivo_ahorro !== 0 ||
      !!g.meta ||
      !!g.saldo ||
      (g.movimientos || []).length > 0 ||
      fuentes.length > 0 ||
      suscripciones.length > 0,
    conPresupuesto: g.categorias.some((c) => typeof c.presupuesto === 'number'),
    queda: redondear(g.ingresos - gastado),
    efectivo: suma(conImporte(fuentes.filter((f) => !f.en_cuenta)), (f) => f.cantidad),
    fijos: suma(conImporte(suscripciones), (x) => x.cantidad),
    ingresos: g.ingresos,
    objetivo: g.objetivo_ahorro,
    presupuesto,
    gastado,
    previsto,
    calculadoPorIA,
    faltan: redondear(g.objetivo_ahorro - previsto),
    recortes,
    conRecortes: redondear(previsto + recortes),
  };
}

/** Movimientos por fecha (y, el mismo día, en el orden en que se apuntaron). */
function porFechaMov(lista) {
  return lista.map((m, i) => ({ m, i })).sort((a, b) => a.m.fecha.localeCompare(b.m.fecha) || a.i - b.i).map((x) => x.m);
}

/**
 * El dinero total: el punto de partida («saldo», lo que había ese día antes de sus movimientos) más los
 * ingresos y menos los gastos desde ese día. Lo del viaje va aparte y no cuenta. Devuelve null si no hay saldo.
 * historial: del más reciente al más antiguo, con el total que quedó tras cada movimiento.
 * anteriores: movimientos de antes del punto de partida (ya incluidos en él; no cambian el total).
 */
export function dineroTotal(g) {
  if (!g || !g.saldo) return null;
  const { cantidad: inicial, fecha: desde } = g.saldo;
  const cuentan = porFechaMov((g.movimientos || []).filter((m) => m.tipo !== 'viaje' && m.fecha >= desde));
  let total = inicial;
  let gastos = 0;
  let ingresos = 0;
  const pasos = cuentan.map((m) => {
    if (m.tipo === 'ingreso') {
      ingresos += m.cantidad;
      total += m.cantidad;
    } else {
      gastos += m.cantidad;
      total -= m.cantidad;
    }
    total = redondear(total);
    return { ...m, saldoTras: total };
  });
  return {
    inicial,
    desde,
    nota: g.saldo.nota || '',
    total: redondear(total),
    gastos: redondear(gastos),
    ingresos: redondear(ingresos),
    historial: [...pasos].reverse(),
    anteriores: porFechaMov((g.movimientos || []).filter((m) => m.tipo !== 'viaje' && m.fecha < desde)).reverse(),
    ultimo: pasos.length ? pasos[pasos.length - 1] : null,
  };
}

/**
 * Lo gastado y cobrado en un mes (AAAA-MM), por categoría. En el mes de los datos («mes») se parte de lo que
 * ya traen las categorías (gastado hasta «gastado_hasta») y se suman los movimientos posteriores a ese día;
 * en los demás meses, solo los movimientos. Lo del viaje no cuenta.
 */
export function gastosDelMes(g, mes) {
  const esMesDatos = !!g.mes && g.mes === mes;
  const hasta = esMesDatos ? g.gastado_hasta || '' : '';
  const delMes = (g.movimientos || []).filter((m) => m.tipo !== 'viaje' && m.fecha.slice(0, 7) === mes && m.fecha > hasta);
  const cats = new Map();
  if (esMesDatos) for (const c of g.categorias) cats.set(c.nombre, { nombre: c.nombre, gastado: c.gastado, nota: c.nota || '', presupuesto: c.presupuesto ?? null });
  for (const m of delMes.filter((x) => x.tipo === 'gasto')) {
    const nombre = m.categoria || SIN_CATEGORIA;
    const c = cats.get(nombre) || { nombre, gastado: 0, nota: '', presupuesto: null };
    c.gastado = redondear(c.gastado + m.cantidad);
    cats.set(nombre, c);
  }
  const categorias = [...cats.values()];
  const cobradoMov = delMes.filter((m) => m.tipo === 'ingreso').reduce((acc, m) => acc + m.cantidad, 0);
  return {
    mes,
    categorias,
    gastado: redondear(categorias.reduce((acc, c) => acc + c.gastado, 0)),
    cobrado: redondear((esMesDatos ? g.ingresos : 0) + cobradoMov),
    movimientos: delMes.length,
  };
}

/**
 * El ahorro del viaje: la meta, lo apartado (meta.ahorrado + los movimientos de tipo «viaje») y, si hay plan
 * (tanto al mes, de un mes a otro), cómo va cada mes. Va aparte del dinero total.
 */
export function planViaje(g, hoy = hoyISO()) {
  const m = g && g.meta;
  if (!m || !(m.cantidad > 0)) return null;
  const aportaciones = porFechaMov((g.movimientos || []).filter((x) => x.tipo === 'viaje')).reverse();
  const ahorrado = redondear(m.ahorrado + aportaciones.reduce((acc, x) => acc + x.cantidad, 0));
  const falta = redondear(Math.max(0, m.cantidad - ahorrado));
  const mesHoy = hoy.slice(0, 7);
  const p = m.plan || null;
  const meses = [];
  if (p) {
    const n = mesesEntre(p.desde, p.hasta) + 1;
    for (let i = 0; i < n; i += 1) {
      const am = sumarMeses(p.desde, i);
      const acumulado = redondear(Math.min(m.cantidad, p.mensual * (i + 1)));
      const hecho = ahorrado >= acumulado;
      meses.push({ am, nombre: nombreMes(am), anio: am.slice(0, 4), acumulado, hecho, actual: am === mesHoy, pasado: am < mesHoy });
    }
  }
  const empezado = p ? mesHoy >= p.desde : true;
  const siguiente = meses.find((x) => !x.hecho) || null;
  return {
    titulo: m.titulo,
    cantidad: m.cantidad,
    ahorrado,
    falta,
    pct: Math.min(100, Math.round((ahorrado / m.cantidad) * 100)),
    detalle: m.detalle || '',
    donde: m.donde || '',
    nota: m.nota || '',
    plan: p,
    meses,
    totalPlan: p ? redondear(p.mensual * meses.length) : 0,
    empezado,
    siguiente,
    atrasado: meses.some((x) => x.pasado && !x.hecho),
    aportaciones,
  };
}

const NOMBRES_MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const nombreMes = (am) => NOMBRES_MES[Number(String(am).slice(5, 7)) - 1] || '';
function sumarMeses(am, n) {
  const [a, m] = am.split('-').map(Number);
  const t = a * 12 + (m - 1) + n;
  return `${Math.floor(t / 12)}-${dos((t % 12) + 1)}`;
}
const mesesEntre = (desde, hasta) => {
  const [a1, m1] = desde.split('-').map(Number);
  const [a2, m2] = hasta.split('-').map(Number);
  return (a2 - a1) * 12 + (m2 - m1);
};
function tramo(desde, hasta) {
  if (desde === hasta) return `en ${nombreMes(desde)}`;
  // Si hay más de un año de por medio, con el año para que no salga «de diciembre a diciembre».
  if (mesesEntre(desde, hasta) >= 12) return `de ${nombreMes(desde)} de ${desde.slice(0, 4)} a ${nombreMes(hasta)} de ${hasta.slice(0, 4)}`;
  return `de ${nombreMes(desde)} a ${nombreMes(hasta)}`;
}
const haciaArriba = (n) => Math.ceil(Number((n * 100).toFixed(6))) / 100;

/**
 * Plan para la meta de ahorro (p. ej. 750 € para el viaje de verano): lo que falta se reparte entre los meses
 * que quedan, del mes de hoy al anterior al de la fecha. Si «objetivo_ahorro» es lo de este mes, el resto
 * se reparte entre los meses siguientes.
 */
export function planMeta(g, hoy = hoyISO()) {
  const m = g && g.meta;
  if (!m || !(m.cantidad > 0)) return null;
  const falta = redondear(Math.max(0, m.cantidad - m.ahorrado));
  const mesHoy = hoy.slice(0, 7);
  const vencida = !!m.fecha && m.fecha < hoy;
  const meses = m.fecha && !vencida ? Math.max(1, mesesEntre(mesHoy, m.fecha.slice(0, 7))) : 0;
  const ultimo = meses ? sumarMeses(mesHoy, meses - 1) : '';
  const delMes = !g.mes || g.mes === mesHoy;
  const esteMes = delMes && g.objetivo_ahorro > 0 && falta > 0 ? redondear(Math.min(g.objetivo_ahorro, falta)) : null;
  const resto = esteMes !== null ? redondear(falta - esteMes) : falta;
  return {
    titulo: m.titulo,
    cantidad: m.cantidad,
    ahorrado: m.ahorrado,
    falta,
    pct: Math.min(100, Math.round((m.ahorrado / m.cantidad) * 100)),
    nota: m.nota,
    vencida,
    meses,
    ritmo: meses && falta > 0 ? haciaArriba(falta / meses) : null,
    esteMes,
    despues: esteMes !== null && meses > 1 && resto > 0 ? haciaArriba(resto / (meses - 1)) : null,
    resto,
    mes: nombreMes(mesHoy),
    tramo: meses ? tramo(mesHoy, ultimo) : '',
    tramoDespues: meses > 1 ? tramo(sumarMeses(mesHoy, 1), ultimo) : '',
    fechaTexto: m.fecha ? `${Number(m.fecha.slice(8, 10))} de ${nombreMes(m.fecha)}${meses > 11 || vencida ? ` de ${m.fecha.slice(0, 4)}` : ''}` : '',
  };
}

/* ---------- almacén: estado + guardado en el dispositivo ---------- */

function leer(clave, porDefecto) {
  try {
    const t = localStorage.getItem(clave);
    return t === null ? porDefecto : JSON.parse(t);
  } catch {
    return porDefecto;
  }
}

function guardar(clave, valor) {
  try {
    if (valor === null || valor === undefined) localStorage.removeItem(clave);
    else localStorage.setItem(clave, JSON.stringify(valor));
    return true;
  } catch {
    return false;
  }
}

function datosGuardados(v) {
  if (v === null || v === undefined) return null;
  const r = validar(v);
  return r.ok ? r.datos : null;
}

/** Copia los datos guardados con el nombre antiguo (PlanGRV) al nuevo (Asta), una sola vez. */
export function migrarClavesAntiguas() {
  try {
    for (const clave of Object.values(CLAVES)) {
      const antigua = PREFIJO_ANTIGUO + clave.split('.')[1];
      const valor = localStorage.getItem(antigua);
      if (valor !== null && localStorage.getItem(clave) === null) localStorage.setItem(clave, valor);
      if (valor !== null) localStorage.removeItem(antigua);
    }
  } catch {
    /* sin acceso al almacenamiento: no hay nada que migrar */
  }
}

/**
 * @param alCambiar se llama cada vez que cambia lo que hay que mostrar
 * @param alEditar se llama cuando cambias algo en este dispositivo (para sincronizarlo)
 */
export function crearAlmacen(alCambiar = () => {}, alEditar = () => {}) {
  migrarClavesAntiguas();
  const imp = leer(CLAVES.importado, null);
  const impDatos = esObjeto(imp) ? datosGuardados(imp.datos) : null;
  const est = {
    remoto: datosGuardados(leer(CLAVES.remoto, null)),
    importado: impDatos ? { datos: impDatos, cuando: texto(imp.cuando) } : null,
    cambios: normalizarCambios(leer(CLAVES.cambios, null)),
    url: texto(leer(CLAVES.url, '')).trim(),
    importadoT: Number(leer(CLAVES.importadoT, 0)) || 0,
    base: null,
    origen: 'ninguno',
    vista: datosVacios(),
    carga: 'cargando',
    errorCarga: '',
    errorGuardado: false,
  };
  let ultimoBorrado = null;

  function persistir() {
    est.errorGuardado = !guardar(CLAVES.cambios, est.cambios);
  }

  function recalcular() {
    const { datos, origen } = elegirBase(est.remoto, est.importado ? est.importado.datos : null);
    est.base = datos;
    est.origen = origen;
    if (datos) {
      est.cambios = limpiarCambios(datos, est.cambios);
      persistir();
    }
    est.vista = aplicarCambios(datos || datosVacios(), est.cambios);
    alCambiar();
  }

  /** Apunta la hora del cambio de una tarea. */
  function tocar(id) {
    est.cambios.tiempos[id] = Math.max(Date.now(), (est.cambios.tiempos[id] || 0) + 1);
  }

  /** Apunta la hora del cambio de la fecha de hacer de una tarea (va aparte de marcar, añadir y borrar). */
  function tocarHacer(id) {
    est.cambios.tiemposHacer[id] = Math.max(Date.now(), (est.cambios.tiemposHacer[id] || 0) + 1);
  }

  function ponerImportadoT() {
    est.importadoT = Math.max(Date.now(), est.importadoT + 1);
    guardar(CLAVES.importadoT, est.importadoT);
  }

  function buscar(id) {
    for (const s of SECCIONES_TAREAS) {
      const t = est.vista[s].tareas.find((x) => x.id === id);
      if (t) return { s, t };
    }
    return null;
  }

  async function descargar() {
    const url = est.url || URL_POR_DEFECTO;
    est.carga = 'cargando';
    try {
      const sep = url.includes('?') ? '&' : '?';
      const resp = await fetch(`${url}${sep}t=${Date.now()}`, { cache: 'no-store' });
      if (!resp.ok) throw new Error(`el servidor respondió con el código ${resp.status}`);
      const r = interpretarTexto(await resp.text());
      if (!r.ok) throw new Error(r.error);
      est.remoto = r.datos;
      guardar(CLAVES.remoto, r.datos);
      est.carga = 'ok';
      est.errorCarga = '';
    } catch (e) {
      est.carga = 'error';
      est.errorCarga = e instanceof TypeError ? 'no hay conexión o no se encuentra el archivo' : e.message;
    }
    recalcular();
  }

  function iniciar() {
    recalcular();
    return descargar();
  }

  function alternar(id) {
    const r = buscar(id);
    if (!r) return null;
    est.cambios.hechos[id] = !r.t.hecho;
    tocar(id);
    persistir();
    recalcular();
    alEditar();
    return !r.t.hecho;
  }

  function anadir(s, campos = {}) {
    if (!SECCIONES_TAREAS.includes(s)) return { ok: false, error: 'Ese apartado no existe.' };
    const titulo = texto(campos.titulo).trim();
    if (!titulo) return { ok: false, error: 'Escribe qué hay que hacer.' };
    const id = `loc-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    const nueva = { id, titulo, fecha: campos.fecha, prioridad: campos.prioridad, hecho: false, notas: campos.notas };
    // Fecha de hacer opcional: solo si es otra que la fecha límite.
    const hacer = soloFecha(campos.hacer);
    if (hacer && hacer !== soloFecha(campos.fecha)) nueva.hacer = hacer;
    // Hora opcional (la de la fecha) y marca de recordatorio (captura rápida).
    if (horaTarea(campos.hora)) nueva.hora = horaTarea(campos.hora);
    if (campos.recordatorio === true || campos.recordatorio === 'true') nueva.recordatorio = true;
    if (s === 'instituto') {
      nueva.asignatura = campos.asignatura;
      nueva.tipo = campos.tipo;
    }
    const tarea = normalizarTarea(nueva, s, 0);
    est.cambios.anadidas[s].push(tarea);
    tocar(id);
    persistir();
    recalcular();
    alEditar();
    return { ok: true, tarea };
  }

  /**
   * Apunta un gasto, un ingreso o un ahorro del viaje (tipo «gasto», «ingreso» o «viaje»). Se guarda en este
   * dispositivo, se sincroniza con los demás y el total se recalcula solo.
   */
  function anadirMovimiento(campos = {}) {
    const tipo = TIPOS_MOVIMIENTO.includes(campos.tipo) ? campos.tipo : 'gasto';
    const nombre = texto(campos.nombre).trim() || (tipo === 'viaje' ? 'Ahorro para el viaje' : '');
    if (!nombre) return { ok: false, error: tipo === 'ingreso' ? 'Escribe de dónde viene el ingreso.' : 'Escribe en qué ha sido el gasto.' };
    // Admite «4,50», «4.50», «4,50 €» o «−4,50» (el signo lo pone el tipo, no el número).
    const bruto = typeof campos.cantidad === 'string' ? campos.cantidad.replace(/[€\s+]/g, '').replace(/^[-−]/, '') : campos.cantidad;
    const cantidad = importe(bruto);
    if (cantidad === null || !(cantidad > 0)) return { ok: false, error: 'Escribe el importe en euros (por ejemplo 4,50).' };
    const fecha = soloFecha(campos.fecha) || hoyISO();
    const id = `locm-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    const usados = new Set(idsConCambios(est.cambios));
    const mov = normalizarMovimiento(
      { id, fecha, nombre, cantidad, tipo, categoria: tipo === 'gasto' ? texto(campos.categoria).trim() : '', nota: texto(campos.nota).trim() },
      0,
      [],
      usados,
    );
    if (!mov) return { ok: false, error: 'No se ha podido apuntar.' };
    est.cambios.movimientos.push(mov);
    tocar(mov.id);
    persistir();
    recalcular();
    alEditar();
    return { ok: true, movimiento: mov };
  }

  /** Borra un movimiento (apuntado aquí o de los datos). Se puede deshacer con deshacerBorrado(). */
  function borrarMovimiento(id) {
    const mov = (est.vista.gastos.movimientos || []).find((m) => m.id === id);
    if (!mov) return null;
    const lista = est.cambios.movimientos;
    const pos = lista.findIndex((m) => m.id === id);
    if (pos >= 0) {
      ultimoBorrado = { tipo: 'movimiento', mov: lista[pos], pos };
      lista.splice(pos, 1);
    } else {
      ultimoBorrado = { tipo: 'base', id };
      est.cambios.borradas.push(id);
    }
    tocar(id);
    persistir();
    recalcular();
    alEditar();
    return mov;
  }

  /** Fecha de hacer de una tarea en los datos, sin lo pospuesto en los dispositivos. */
  function hacerOriginal(id) {
    for (const s of SECCIONES_TAREAS) {
      const t = (est.base ? est.base[s].tareas : []).find((x) => x.id === id) || est.cambios.anadidas[s].find((x) => x.id === id);
      if (t) return fechaHacer(t);
    }
    return '';
  }

  /**
   * Cambia la fecha de hacer de una tarea (posponer, «hacer hoy» o volver a cambiarla). No toca la
   * fecha límite ni borra nada. Devuelve lo necesario para deshacerlo, o null si no se puede.
   */
  function posponer(id, fecha) {
    const r = buscar(id);
    const nueva = soloFecha(fecha);
    if (!r || !nueva) return null;
    const previo = tieneClave(est.cambios.hacer, id) ? { ...est.cambios.hacer[id] } : null;
    const antes = fechaHacer(r.t);
    const de = hacerOriginal(id);
    if (nueva === de) delete est.cambios.hacer[id];
    else est.cambios.hacer[id] = { de, a: nueva, v: est.base ? texto(est.base.actualizado) : '' };
    tocarHacer(id);
    persistir();
    recalcular();
    alEditar();
    return { tarea: r.t, antes, fecha: nueva, limite: fechaLimite(r.t), previo };
  }

  /** Deja la fecha de hacer como estaba antes de posponer (lo que devolvió posponer() en «previo»). */
  function restaurarHacer(id, previo) {
    if (previo && soloFecha(previo.a)) est.cambios.hacer[id] = { de: soloFecha(previo.de), a: soloFecha(previo.a), v: texto(previo.v) };
    else delete est.cambios.hacer[id];
    tocarHacer(id);
    persistir();
    recalcular();
    alEditar();
  }

  function borrar(id) {
    const r = buscar(id);
    if (!r) return null;
    const hecho = tieneClave(est.cambios.hechos, id) ? est.cambios.hechos[id] : undefined;
    const hacer = tieneClave(est.cambios.hacer, id) ? est.cambios.hacer[id] : undefined;
    const lista = est.cambios.anadidas[r.s];
    const pos = lista.findIndex((x) => x.id === id);
    if (pos >= 0) {
      ultimoBorrado = { tipo: 'anadida', s: r.s, tarea: lista[pos], pos, hecho, hacer };
      lista.splice(pos, 1);
      // Una tarea añadida que se borra ya no puede estar pospuesta (si se deshace, se recupera).
      if (hacer) {
        delete est.cambios.hacer[id];
        tocarHacer(id);
      }
    } else {
      ultimoBorrado = { tipo: 'base', id, hecho };
      est.cambios.borradas.push(id);
    }
    tocar(id);
    persistir();
    recalcular();
    alEditar();
    return r.t;
  }

  function deshacerBorrado() {
    const u = ultimoBorrado;
    if (!u) return false;
    ultimoBorrado = null;
    if (u.tipo === 'movimiento') {
      est.cambios.movimientos.splice(u.pos, 0, u.mov);
      tocar(u.mov.id);
      persistir();
      recalcular();
      alEditar();
      return true;
    }
    if (u.tipo === 'anadida') {
      est.cambios.anadidas[u.s].splice(u.pos, 0, u.tarea);
      if (u.hecho !== undefined) est.cambios.hechos[u.tarea.id] = u.hecho;
      if (u.hacer) {
        est.cambios.hacer[u.tarea.id] = u.hacer;
        tocarHacer(u.tarea.id);
      }
    } else {
      est.cambios.borradas = est.cambios.borradas.filter((x) => x !== u.id);
    }
    tocar(u.tipo === 'anadida' ? u.tarea.id : u.id);
    persistir();
    recalcular();
    alEditar();
    return true;
  }

  function importarTexto(entrada) {
    const r = interpretarTexto(entrada);
    if (!r.ok) return r;
    const avisos = [...r.avisos];
    if (!r.datos.actualizado) {
      r.datos.actualizado = ahoraISO();
      avisos.push('Los datos no traían una fecha "actualizado" válida; se ha puesto la de ahora.');
    }
    est.importado = { datos: r.datos, cuando: ahoraISO() };
    if (!guardar(CLAVES.importado, est.importado)) {
      avisos.push('No se han podido guardar en este dispositivo (¿navegación privada o memoria llena?).');
    }
    ponerImportadoT();
    recalcular();
    alEditar();
    return { ok: true, avisos, usado: est.origen === 'importado', datos: r.datos };
  }

  function exportarTexto() {
    return JSON.stringify(est.vista, null, 2);
  }

  function contarCambios() {
    return {
      hechos: Object.keys(est.cambios.hechos).length,
      anadidas: SECCIONES_TAREAS.reduce((n, s) => n + est.cambios.anadidas[s].length, 0),
      borradas: est.cambios.borradas.length,
      pospuestas: Object.keys(est.cambios.hacer).length,
      movimientos: est.cambios.movimientos.length,
    };
  }

  function olvidarImportado() {
    est.importado = null;
    guardar(CLAVES.importado, null);
    ponerImportadoT();
    recalcular();
    alEditar();
  }

  /** Borra los cambios. Si hay sincronización, el borrado también llega a los demás dispositivos. */
  function borrarCambios() {
    const tiempos = { ...est.cambios.tiempos };
    const tiemposHacer = { ...est.cambios.tiemposHacer };
    const ahora = Date.now();
    for (const id of idsConCambios(est.cambios)) tiempos[id] = Math.max(ahora, (tiempos[id] || 0) + 1);
    for (const id of Object.keys(est.cambios.hacer)) tiemposHacer[id] = Math.max(ahora, (tiemposHacer[id] || 0) + 1);
    est.cambios = { ...cambiosVacios(), tiempos, tiemposHacer };
    ultimoBorrado = null;
    persistir();
    recalcular();
    alEditar();
  }

  /** Lo que se sincroniza: los cambios de las tareas y los datos pegados. */
  function instantanea() {
    return { cambios: clonar(est.cambios), importado: est.importado ? clonar(est.importado) : null, importadoT: est.importadoT };
  }

  /** Recibe lo que ha llegado de la sincronización (ya combinado con lo de aquí). Devuelve true si algo ha cambiado. */
  function adoptar(doc) {
    const antes = JSON.stringify(instantanea());
    est.cambios = normalizarCambios(doc.cambios);
    est.importado = doc.importado && doc.importado.datos ? { datos: doc.importado.datos, cuando: texto(doc.importado.cuando) } : null;
    est.importadoT = Number(doc.importadoT) || 0;
    const despues = JSON.stringify(instantanea());
    if (antes === despues) return false;
    guardar(CLAVES.importado, est.importado);
    guardar(CLAVES.importadoT, est.importadoT || null);
    ultimoBorrado = null;
    persistir();
    recalcular();
    return true;
  }

  function cambiarUrl(nueva) {
    const url = texto(nueva).trim();
    if (url) {
      let u;
      try {
        u = new URL(url, location.href);
      } catch {
        return { ok: false, error: 'Esa dirección no es válida.' };
      }
      if (u.protocol !== 'https:' && u.protocol !== 'http:') {
        return { ok: false, error: 'La dirección tiene que empezar por https://' };
      }
    }
    est.url = url;
    guardar(CLAVES.url, url || null);
    est.remoto = null;
    guardar(CLAVES.remoto, null);
    return { ok: true, carga: descargar() };
  }

  return {
    estado: () => est,
    iniciar,
    descargar,
    alternar,
    anadir,
    anadirMovimiento,
    borrarMovimiento,
    borrar,
    deshacerBorrado,
    posponer,
    restaurarHacer,
    importarTexto,
    exportarTexto,
    contarCambios,
    olvidarImportado,
    borrarCambios,
    cambiarUrl,
    instantanea,
    adoptar,
  };
}
