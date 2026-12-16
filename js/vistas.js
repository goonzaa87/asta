// Pantallas de Asta. Cada función devuelve el HTML de una parte de la página.
// Todo lo que viene de los datos pasa por esc() para que se muestre como texto.

import {
  SECCIONES_TAREAS,
  hoyISO,
  diasHasta,
  sumarDias,
  diaSemana,
  indiceDia,
  agruparTareas,
  seriesDiarias,
  resumenSeccion,
  focoDelDia,
  ordenFoco,
  fechaHacer,
  fechaLimite,
  situacion,
  opcionesPosponer,
  UMBRAL_TRIAJE,
  resumenGastos,
  dineroTotal,
  gastosDelMes,
  planViaje,
  nombreMes,
  SIN_CATEGORIA,
  resumenHoy,
  cargaSemana,
  eventosDelDia,
  semanaJudo,
  eventosVigentes,
  esViaje,
  puntosEvento,
  redondear,
} from './datos.js';
import { icono } from './iconos.js';
import { htmlAstaMini } from './asta.js';
import { PLANIFICACIONES } from './planificaciones.js';

export const SECCIONES = {
  instituto: { nombre: 'Instituto', lema: 'Deberes, exámenes y trabajos', rapida: 'Tarea de instituto', rapidaSub: 'Deberes, examen o trabajo' },
  personal: { nombre: 'Personal', lema: 'Tus cosas pendientes', rapida: 'Tarea personal', rapidaSub: 'Recados, citas, compras…' },
  judo: { nombre: 'Judo', lema: 'Clases y tareas de profe', rapida: 'Tarea de judo', rapidaSub: 'Preparar clases, avisos…' },
  gastos: { nombre: 'Gastos', lema: 'Tu dinero, gastos y ahorro del viaje' },
};

const NOMBRE_TIPO = { deberes: 'Deberes', examen: 'Examen', trabajo: 'Trabajo' };
const NOMBRE_JUDO = { clase: 'Das clase', entreno: 'Entreno', competicion: 'Competición' };
const DIAS_CORTOS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

/* ---------- utilidades de formato ---------- */

const ENTIDADES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export function esc(v) {
  return String(v ?? '').replace(/[&<>"']/g, (c) => ENTIDADES[c]);
}

const capital = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

const euros0 = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', minimumFractionDigits: 0, maximumFractionDigits: 0 });
const euros2 = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', minimumFractionDigits: 2, maximumFractionDigits: 2 });
export function euros(n) {
  const r = redondear(n);
  return (Number.isInteger(r) ? euros0 : euros2).format(r);
}

function fechaLocal(fecha) {
  const [a, m, d] = fecha.split('-').map(Number);
  return new Date(a, m - 1, d);
}

export function fechaCorta(fecha) {
  return fechaLocal(fecha).toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' });
}

const NOMBRES_DIA = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

/** «16:30–18:00», «18:30 aprox.», «20:00–21:30 aprox.» */
function horario(x) {
  if (!x.hora) return '';
  return `${x.hora}${x.hasta ? `–${x.hasta}` : ''}${x.aprox ? ' aprox.' : ''}`;
}

/** «Lunes y miércoles» */
function listaDias(indices) {
  const nombres = indices.map((i, n) => (n ? NOMBRES_DIA[i].toLowerCase() : NOMBRES_DIA[i]));
  return nombres.length <= 1 ? nombres.join('') : `${nombres.slice(0, -1).join(', ')} y ${nombres[nombres.length - 1]}`;
}

const diaMes = (fecha) => fechaLocal(fecha).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });

/** Aviso de serie diaria en la tarea de hoy (o en el primer día de una que aún no ha empezado). */
function textoSerie(t, serie, hoy) {
  if (!serie || t.hecho || t.fecha >= serie.hasta || diasHasta(t.fecha, hoy) < 0) return '';
  if (diasHasta(serie.desde, hoy) > 0) return `Cada día del ${diaMes(serie.desde)} al ${diaMes(serie.hasta)}`;
  return `Cada día hasta el ${diaMes(serie.hasta)}`;
}

export function textoFecha(fecha, hoy = hoyISO()) {
  const d = diasHasta(fecha, hoy);
  if (d === 0) return 'Hoy';
  if (d === 1) return 'Mañana';
  if (d === -1) return 'Ayer';
  if (d < 0) return `${fechaCorta(fecha)} · hace ${-d} días`;
  if (d < 7) return `${fechaCorta(fecha)} · en ${d} días`;
  return fechaCorta(fecha);
}

/** "a las 18:40" si es de hoy; si no, con el día. */
function textoHoraSync(s) {
  return s ? textoActualizado(s) : 'todavía no';
}

export function textoActualizado(s) {
  const t = s ? Date.parse(s) : NaN;
  if (!Number.isFinite(t)) return 'sin fecha';
  const f = new Date(t);
  const hora = f.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
  const d = diasHasta(hoyISO(f), hoyISO());
  if (d === 0) return `hoy a las ${hora}`;
  if (d === -1) return `ayer a las ${hora}`;
  return `el ${f.toLocaleDateString('es-ES', { day: 'numeric', month: 'long' })} a las ${hora}`;
}

function textoMes(mes) {
  const m = /^(\d{4})-(\d{2})$/.exec(mes || '');
  if (!m) return mes || '';
  return new Date(Number(m[1]), Number(m[2]) - 1, 1).toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });
}

const porcentaje = (parte, total) => (total > 0 ? Math.max(0, Math.min(100, Math.round((parte / total) * 100))) : 0);

/* ---------- piezas comunes ---------- */

function cabeceraPagina(titulo, subtituloHtml, acciones = '', botonDatos = true) {
  // En el móvil, la foto de perfil (Asta) lleva a los datos y ajustes, como en las apps de Apple.
  const datos = botonDatos
    ? `<a class="perfil solo-movil" href="#/datos" aria-label="Datos y ajustes" title="Datos y ajustes">
        <img src="imagenes/asta-cara.jpg" alt="" width="40" height="40"><span class="perfil-ajustes">${icono('datos')}</span>
      </a>`
    : '';
  return `<header class="cabecera-pagina aparece" style="--i:0">
    <div class="cabecera-texto"><h1>${esc(titulo)}</h1>${subtituloHtml ? `<p>${subtituloHtml}</p>` : ''}</div>
    <div class="cabecera-acciones">${acciones}${datos}</div>
  </header>`;
}

function bannerEjemplo(est) {
  if (est.vista.ejemplo !== true) return '';
  return `<p class="banner cristal aparece" style="--i:0">${icono('chispa')}<span>Estás viendo <strong>datos de ejemplo</strong>. Cuando tengas los tuyos, pégalos en <a href="#/datos">Datos</a>.</span></p>`;
}

function bannerCarga(est) {
  if (est.carga !== 'error') return '';
  if (est.origen === 'ninguno') {
    return `<p class="banner cristal error aparece" style="--i:0">${icono('aviso')}<span>No se han podido cargar los datos (${esc(est.errorCarga)}). Puedes pegarlos en <a href="#/datos">Datos</a>.</span></p>`;
  }
  if (est.origen === 'web') {
    return `<p class="banner cristal aparece" style="--i:0">${icono('aviso')}<span>Sin conexión: estás viendo la última copia guardada.</span></p>`;
  }
  return '';
}

/**
 * Contexto para pintar tareas: hoy, las series diarias de cada apartado y lo pospuesto en los
 * dispositivos (id → fecha de hacer que tenía antes), para el aviso «Pospuesta».
 */
function contextoTareas(est, hoy) {
  const series = Object.fromEntries(SECCIONES_TAREAS.map((s) => [s, seriesDiarias(est.vista[s].tareas)]));
  const pospuestas = new Map();
  const hacer = (est.cambios && est.cambios.hacer) || {};
  for (const s of SECCIONES_TAREAS) {
    for (const t of est.vista[s].tareas) {
      const p = Object.prototype.hasOwnProperty.call(hacer, t.id) ? hacer[t.id] : null;
      if (p && t.hacer === p.a) pospuestas.set(t.id, p.de);
    }
  }
  return { hoy, series, pospuestas };
}

/** Chips de fecha: cuándo toca hacerla, si va atrasada y, si es otro día, cuándo vence de verdad. */
function chipsFecha(t, hoy) {
  const meta = [];
  const hacer = fechaHacer(t);
  const limite = fechaLimite(t);
  const sit = situacion(t, hoy);
  const distinta = limite && limite !== hacer;
  if (hacer) {
    if (sit === 'atrasada' || sit === 'triaje') {
      // Si vencía ese mismo día, está vencida; si no, va atrasada de hacer (y su vencimiento sale aparte).
      const etiqueta = distinta || !limite ? 'Atrasada de hacer' : 'Vencida';
      meta.push(`<span class="fecha atrasada">${icono('calendario')}${etiqueta} · ${esc(textoFecha(hacer, hoy))}</span>`);
    } else {
      meta.push(`<span class="fecha">${icono('calendario')}${distinta ? 'Hacer: ' : ''}${esc(textoFecha(hacer, hoy))}</span>`);
    }
  }
  if (distinta) {
    const d = diasHasta(limite, hoy);
    const clase = t.hecho ? '' : d < 0 ? ' vencida' : d <= 1 ? ' pronto' : '';
    const hora = t.hora ? ` · ${esc(t.hora)}` : '';
    meta.push(`<span class="vence${clase}">${icono(d < 0 && !t.hecho ? 'aviso' : 'objetivo')}${d < 0 && !t.hecho ? 'Vencida' : 'Vence'}: ${esc(textoFecha(limite, hoy))}${hora}</span>`);
  } else if (t.hora) {
    meta.push(`<span class="hora">${icono('reloj')}${esc(t.hora)}</span>`);
  }
  return meta;
}

/** Botones para cambiar la fecha de hacer: Hoy (si no es hoy), Mañana, En 3 días y Semana que viene, con su fecha. */
function htmlPosponer(t, hoy, conHoy = true) {
  const actual = fechaHacer(t);
  const limite = fechaLimite(t);
  const botones = opcionesPosponer(hoy)
    .filter((o) => o.clave !== 'hoy' || (conHoy && actual !== hoy))
    .map((o) => {
      const igual = o.fecha === actual;
      const tarde = limite && o.fecha > limite;
      const extra = tarde ? `, después de la fecha límite (${fechaCorta(limite)})` : '';
      return `<button type="button" class="boton-mini${tarde ? ' tarde' : ''}" data-accion="posponer" data-id="${esc(t.id)}" data-fecha="${o.fecha}"${igual ? ' disabled' : ''} aria-label="${esc(`${o.texto}: ${fechaCorta(o.fecha)}${extra}. ${t.titulo}`)}"${tarde ? ` title="Después de la fecha límite (${esc(fechaCorta(limite))})"` : ''}>
        <strong>${o.texto}</strong><span>${esc(fechaCorta(o.fecha))}${tarde ? ' ⚠' : ''}</span>
      </button>`;
    })
    .join('');
  return `<details class="posponer">
      <summary>${icono('reloj')}<span>${situacion(t, hoy) === 'futura' ? 'Cambiar día' : 'Posponer'}</span></summary>
      <div class="posponer-opciones">${botones}</div>
    </details>`;
}

/**
 * Una tarea. opciones: conSeccion (chip del apartado), triaje (botones Hacer hoy / Posponer / Borrar)
 * y numero (su puesto en el Top 3).
 */
function htmlTarea(t, s, ctx, opciones = {}) {
  const { hoy } = ctx;
  const { conSeccion = false, triaje = false, numero = 0 } = opciones;
  const serie = ctx.series[s]?.get(t.id) || null;
  const meta = [];
  if (conSeccion) meta.push(`<span class="chip ${s}">${icono(s)}${SECCIONES[s].nombre}</span>`);
  meta.push(...chipsFecha(t, hoy));
  if (t.recordatorio) meta.push(`<span class="recordatorio">${icono('campana')}Recordatorio</span>`);
  if (!t.hecho && ctx.pospuestas.has(t.id)) {
    const de = ctx.pospuestas.get(t.id);
    meta.push(`<span class="pospuesta"${de ? ` title="Antes: ${esc(fechaCorta(de))}"` : ''}>${icono('recargar')}Pospuesta${de ? ` (antes ${esc(fechaCorta(de))})` : ''}</span>`);
  }
  const repite = textoSerie(t, serie, hoy);
  if (repite) meta.push(`<span class="serie">${icono('recargar')}${esc(repite)}</span>`);
  if (t.asignatura) meta.push(`<span>${esc(t.asignatura)}</span>`);
  if (t.tipo) {
    meta.push(`<span class="tipo${t.tipo === 'examen' ? ' examen' : ''}">${esc(NOMBRE_TIPO[t.tipo] || capital(String(t.tipo)))}</span>`);
  }
  const prioridad =
    t.prioridad === 'alta' && !t.hecho
      ? '<span class="prioridad" aria-hidden="true">!!!</span><span class="oculto-visual">Prioridad alta: </span>'
      : '';
  const accion = t.hecho ? 'Marcar como pendiente' : 'Marcar como hecha';
  let acciones = '';
  if (!t.hecho && triaje) {
    acciones = `<div class="triaje-acciones">
        <button type="button" class="boton-mini hacer-hoy" data-accion="posponer" data-id="${esc(t.id)}" data-fecha="${hoy}" aria-label="Hacer hoy: ${esc(t.titulo)}"><strong>Hacer hoy</strong></button>
        <button type="button" class="boton-mini peligro" data-accion="borrar-triaje" data-id="${esc(t.id)}" aria-label="Borrar: ${esc(t.titulo)}"><strong>Borrar</strong></button>
        ${htmlPosponer(t, hoy, false)}
      </div>`;
  } else if (!t.hecho) {
    acciones = htmlPosponer(t, hoy);
  }
  return `<li class="tarea ${s}${t.hecho ? ' hecha' : ''}${numero ? ' en-top' : ''}">
    ${numero ? `<span class="top-numero" aria-hidden="true">${numero}</span>` : ''}
    <button type="button" class="check" data-accion="alternar" data-id="${esc(t.id)}" aria-pressed="${t.hecho}" aria-label="${accion}: ${esc(t.titulo)}" title="${accion}">${icono('check')}</button>
    <div class="tarea-texto">
      <span class="tarea-titulo">${numero ? `<span class="oculto-visual">${numero}.º: </span>` : ''}${prioridad}${esc(t.titulo)}</span>
      ${meta.length ? `<span class="tarea-meta">${meta.join('')}</span>` : ''}
      ${t.notas ? `<span class="tarea-notas">${esc(t.notas)}</span>` : ''}
      ${acciones}
    </div>
    <button type="button" class="borrar" data-accion="borrar" data-id="${esc(t.id)}" aria-label="Borrar: ${esc(t.titulo)}" title="Borrar">${icono('cerrar')}</button>
  </li>`;
}

/** Lista de tareas de un apartado (o de varios, si llevan «seccion» y opciones.conSeccion). */
function listaTareas(tareas, s, ctx, opciones = {}) {
  const etiqueta = opciones.numerada ? 'ol' : 'ul';
  return `<${etiqueta} class="lista${opciones.numerada ? ' top3' : ''}">${tareas
    .map((t, i) => htmlTarea(t, opciones.conSeccion ? t.seccion : s, ctx, { ...opciones, numero: opciones.numerada ? i + 1 : 0 }))
    .join('')}</${etiqueta}>`;
}

function formAnadir(s, est, ui, i) {
  const abierto = ui.abiertos[`anadir-${s}`] ? ' open' : '';
  let extra = '';
  if (s === 'instituto') {
    const asignaturas = [...new Set(est.vista.instituto.tareas.map((t) => t.asignatura).filter(Boolean))].sort((a, b) =>
      a.localeCompare(b, 'es'),
    );
    extra = `<div class="fila">
      <label>Asignatura<input name="asignatura" maxlength="60" autocomplete="off" list="lista-asignaturas" placeholder="Matemáticas"></label>
      <label>Tipo<select name="tipo"><option value="deberes">Deberes</option><option value="examen">Examen</option><option value="trabajo">Trabajo</option></select></label>
    </div>
    <datalist id="lista-asignaturas">${asignaturas.map((a) => `<option value="${esc(a)}"></option>`).join('')}</datalist>`;
  }
  return `<details class="panel cristal anadir aparece" style="--i:${i}" data-plegable="anadir-${s}"${abierto}>
    <summary><span class="anadir-icono">${icono('mas')}</span><span>Nueva tarea</span></summary>
    <form class="formulario" data-form="anadir" data-seccion="${s}">
      <label>Tarea<input name="titulo" required maxlength="200" autocomplete="off" placeholder="¿Qué hay que hacer?"></label>
      ${extra}
      <div class="fila">
        <label>Fecha límite<input type="date" name="fecha"></label>
        <label>Hacer el día <small>(si es otro)</small><input type="date" name="hacer"></label>
      </div>
      <label>Prioridad<select name="prioridad"><option value="alta">Alta</option><option value="media" selected>Media</option><option value="baja">Baja</option></select></label>
      <label>Notas<input name="notas" maxlength="300" autocomplete="off" placeholder="Opcional"></label>
      <div class="form-pie"><button type="submit" class="boton rojo">${icono('mas')}Añadir</button></div>
    </form>
  </details>`;
}

/* ---------- barra lateral (ordenador) y pestañas (móvil) ---------- */

function insignias(est) {
  const hoy = hoyISO();
  const r = {};
  for (const s of SECCIONES_TAREAS) {
    const x = resumenSeccion(est.vista[s].tareas, hoy);
    const n = x.atrasadas + x.paraHoy;
    r[s] = n ? { n, urgente: x.atrasadas > 0 } : null;
  }
  const g = resumenGastos(est.vista.gastos);
  r.gastos = g.hayDatos && g.objetivo > 0 && g.faltan > 0 ? { n: icono('tijeras'), urgente: true } : null;
  return r;
}

function htmlInsignia(x, etiqueta) {
  if (!x) return '';
  return `<span class="insignia${x.urgente ? ' urgente' : ''}" aria-hidden="true">${x.n}</span><span class="oculto-visual">, ${esc(etiqueta)}</span>`;
}

const ETIQUETA_INSIGNIA = (s, x) =>
  s === 'gastos' ? 'Hay que recortar gastos' : `${x.n} para hoy o atrasadas`;

export function vistaLateral(est, r, sync = null) {
  const ins = insignias(est);
  const enlace = (ruta, nombre, ic, extra = '') =>
    `<a class="lateral-enlace" href="#/${ruta}"${r === ruta ? ' aria-current="page"' : ''}>${icono(ic)}<span>${nombre}</span>${extra}</a>`;
  const estado =
    est.origen === 'ninguno'
      ? est.carga === 'cargando'
        ? 'Cargando datos…'
        : 'Sin datos todavía'
      : `Actualizado ${textoActualizado(est.vista.actualizado)}`;
  return `<div class="lateral-marca">
      <img src="imagenes/asta-cara.jpg" alt="" width="40" height="40">
      <div><strong>Asta</strong><span>Tu organizador</span></div>
    </div>
    <div class="lateral-estado">${icono('reloj')}<span>${esc(estado)}</span></div>
    ${sync && sync.activa ? `<a class="lateral-estado lateral-sync ${sync.estado}" href="#/datos" title="Sincronización entre dispositivos">${icono('nube')}<span>${esc(TEXTO_SYNC_CORTO[sync.estado] || 'Sincronización')}</span></a>` : ''}
    <nav class="lateral-nav" aria-label="Menú principal">
      <span class="lateral-grupo">General</span>
      ${enlace('', 'Inicio', 'inicio')}
      <span class="lateral-grupo">Apartados</span>
      ${['instituto', 'personal', 'judo', 'gastos']
        .map((s) => enlace(s, SECCIONES[s].nombre, s, ins[s] ? htmlInsignia(ins[s], ETIQUETA_INSIGNIA(s, ins[s])) : ''))
        .join('')}
      <span class="lateral-grupo">Ajustes</span>
      ${enlace('datos', 'Datos', 'datos')}
    </nav>
    <div class="lateral-pie">
      <button type="button" class="lateral-asta" data-abrir-asistente aria-haspopup="dialog">
        ${htmlAstaMini()}
        <span class="lateral-asta-texto"><strong>Habla con Asta</strong><span class="lateral-asta-estado"><i></i><span class="asta-estado-texto"></span></span></span>
        ${icono('burbuja', 'lateral-asta-icono')}
      </button>
      <button type="button" class="lateral-enlace" data-accion="copiar">${icono('copiar')}<span>Copiar para la IA</span></button>
    </div>`;
}

export function vistaPestanas(est, r) {
  const ins = insignias(est);
  const pestana = (ruta, nombre, ic) => {
    const x = ins[ruta];
    return `<a href="#/${ruta}"${r === ruta ? ' aria-current="page"' : ''}>
      <span class="pestana-icono">${icono(ic)}${x ? `<span class="punto-insignia${x.urgente ? ' urgente' : ''}"></span>` : ''}</span>
      <span class="pestana-texto">${nombre}</span>${x ? `<span class="oculto-visual">, ${esc(ETIQUETA_INSIGNIA(ruta, x))}</span>` : ''}
    </a>`;
  };
  return [
    pestana('', 'Inicio', 'inicio'),
    pestana('instituto', 'Instituto', 'instituto'),
    pestana('personal', 'Personal', 'personal'),
    pestana('judo', 'Judo', 'judo'),
    pestana('gastos', 'Gastos', 'gastos'),
  ].join('');
}

/* ---------- inicio (hall) ---------- */

function anillo(pct, tamano = 'grande') {
  const C = 326.73; // 2·π·52
  const offset = (C * (1 - pct / 100)).toFixed(2);
  return `<svg class="anillo ${tamano}" viewBox="0 0 120 120" aria-hidden="true">
    <circle class="anillo-pista" cx="60" cy="60" r="52"/>
    <circle class="anillo-progreso${pct <= 0 ? ' vacio' : ''}" cx="60" cy="60" r="52" style="stroke-dashoffset:${offset}"/>
  </svg>`;
}

/** «1 clase y 2 entrenos», «Pesaje y viaje a Torrelavega» o «sin judo». */
function textoJudoHoy(est, hoy) {
  const judo = eventosDelDia(est.vista, hoy).filter((e) => e.tipo !== 'tarea');
  const comp = judo.filter((e) => e.tipo === 'competicion');
  if (comp.length) return comp.map((e) => e.titulo).join(' · ');
  const clases = judo.filter((e) => e.tipo === 'clase').length;
  const entrenos = judo.filter((e) => e.tipo === 'entreno').length;
  const partes = [];
  if (clases) partes.push(plural(clases, 'clase', 'clases'));
  if (entrenos) partes.push(plural(entrenos, 'entreno', 'entrenos'));
  return partes.length ? partes.join(' y ') : 'sin judo';
}

function hero(est, hoy) {
  const r = resumenHoy(est.vista, hoy);
  const pendientes = r.paraHoy + r.atrasadas;
  const adjetivo = pendientes === 0 ? 'tranquilo' : pendientes <= 3 ? 'ligero' : 'intenso';
  const paraHoy = r.paraHoy + r.atrasadas;
  const diaNombre = capital(fechaLocal(hoy).toLocaleDateString('es-ES', { weekday: 'long' }));
  const etiqueta = `${diaNombre} · ${textoJudoHoy(est, hoy)}`;
  const mensaje =
    est.vista.mensaje_del_dia ||
    (r.total ? `Llevas hecho el ${r.pct} % de lo que tocaba estos días.` : 'No tienes nada con fecha para hoy. Buen momento para adelantar.');
  const orbitas = SECCIONES_TAREAS.map(
    (s, i) =>
      `<a class="orbita orbita-${i}" href="#/${s}" aria-label="Ir a ${SECCIONES[s].nombre}" title="${SECCIONES[s].nombre}">${icono(s)}</a>`,
  ).join('');
  return `<section class="hero rojo aparece" style="--i:1" aria-label="Resumen de hoy">
    <div class="hero-cuerpo">
    <div class="hero-texto">
      <span class="etiqueta-hero"><span class="punto-vivo"></span>${esc(etiqueta)}</span>
      <h2 class="hero-titulo">Un día <em>${adjetivo}</em> por delante</h2>
      <p class="hero-parrafo">${esc(mensaje)}</p>
      <div class="hero-cifras">
        <div><strong data-contar="${paraHoy}">${paraHoy}</strong><span>para hoy</span></div>
        <div><strong data-contar="${r.triaje}">${r.triaje}</strong><span>para revisar</span></div>
        <div><strong data-contar="${r.semana}">${r.semana}</strong><span>esta semana</span></div>
      </div>
      <div class="hero-botones">
        <button type="button" class="boton blanco" data-accion="ir-hoy">Ver lo de hoy ${icono('flecha')}</button>
        <button type="button" class="boton contorno" data-accion="anadir-rapido" data-seccion="personal">${icono('mas')}Añadir tarea</button>
      </div>
    </div>
    <div class="hero-anillo">
      ${orbitas}
      ${anillo(r.pct)}
      <div class="anillo-centro" role="img" aria-label="${r.pct} % de lo que tocaba estos días está hecho">
        <strong><span data-contar="${r.pct}">${r.pct}</span>%</strong><span>hecho</span>
      </div>
    </div>
    </div>
  </section>`;
}

function calendario(est, ui, hoy) {
  const lunesHoy = sumarDias(hoy, -diaSemana(hoy));
  const lunes = sumarDias(lunesHoy, 7 * ui.semana);
  const dias = Array.from({ length: 7 }, (_, i) => sumarDias(lunes, i));
  const sel = dias.includes(ui.diaSel) ? ui.diaSel : dias.includes(hoy) ? hoy : dias[0];
  const eventos = eventosDelDia(est.vista, sel);
  const f = fechaLocal(sel);
  const mismoAno = sel.slice(0, 4) === hoy.slice(0, 4);
  const mesAno = f.toLocaleDateString('es-ES', mismoAno ? { month: 'long' } : { month: 'long', year: 'numeric' });
  // Caben 4. Si hay más, se quedan las tareas pendientes y la competición antes que la rutina de clases y entrenos (en su orden).
  const peso = (e) => (e.tipo === 'tarea' ? (e.hecho ? 4 : 0) : e.tipo === 'competicion' ? 1 : e.tipo === 'clase' ? 2 : 3);
  const elegidos = new Set(
    eventos
      .map((e, i) => ({ e, i }))
      .sort((a, b) => peso(a.e) - peso(b.e) || a.i - b.i)
      .slice(0, 4)
      .map((x) => x.i),
  );
  const visibles = eventos.filter((_, i) => elegidos.has(i));
  const celdas = dias
    .map((d, i) => {
      const hay = eventosDelDia(est.vista, d).some((e) => !e.hecho);
      const clases = ['cal-celda', d === hoy ? 'hoy' : '', d === sel ? 'sel' : ''].filter(Boolean).join(' ');
      const nombre = fechaLocal(d).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
      return `<button type="button" class="${clases}" data-accion="dia" data-id="${d}" aria-pressed="${d === sel}" aria-label="${esc(nombre)}${hay ? ', con cosas' : ''}">
        <span>${DIAS_CORTOS[i]}</span><strong>${Number(d.slice(8))}</strong><i class="${hay ? 'hay' : ''}"></i>
      </button>`;
    })
    .join('');
  const lista = visibles.length
    ? `<ul class="cal-eventos">${visibles
        .map(
          (e) => `<li class="evento ${e.seccion} tipo-${e.tipo}${e.hecho ? ' hecho' : ''}">
            <span class="evento-hora">${e.hora ? esc(e.hora) : icono(e.tipo === 'competicion' ? 'objetivo' : e.seccion)}</span>
            <span class="evento-barra"></span>
            <span class="evento-texto"><strong>${esc(e.titulo)}</strong><span>${e.tipo === 'tarea' ? esc([e.vence ? 'Vence' : '', SECCIONES[e.seccion].nombre, e.sub].filter(Boolean).join(' · ')) : e.sub ? `${icono('lugar')}${esc(e.sub)}` : esc(NOMBRE_JUDO[e.tipo] || 'Judo')}</span></span>
          </li>`,
        )
        .join('')}</ul>${eventos.length > 4 ? `<p class="cal-mas">y ${plural(eventos.length - 4, 'cosa más', 'cosas más')}</p>` : ''}`
    : '<p class="cal-vacio">Nada este día</p>';
  return `<section class="widget cristal calendario aparece" style="--i:2" aria-label="Calendario">
    <div class="cal-cabecera">
      <span class="cal-numero">${String(f.getDate()).padStart(2, '0')}</span>
      <div class="cal-dia"><strong>${esc(capital(f.toLocaleDateString('es-ES', { weekday: 'long' })))}</strong><span>${esc(capital(mesAno))} · ${plural(eventos.length, 'cosa', 'cosas')}</span></div>
      <div class="cal-nav">
        <button type="button" class="boton-icono" data-accion="semana" data-id="-1" aria-label="Semana anterior" title="Semana anterior">${icono('izquierda')}</button>
        <button type="button" class="boton-icono" data-accion="semana" data-id="1" aria-label="Semana siguiente" title="Semana siguiente">${icono('derecha')}</button>
      </div>
    </div>
    <div class="cal-semana">${celdas}</div>
    ${lista}
  </section>`;
}

function miniBarras(tareas, hoy) {
  const dias = cargaSemana(tareas, hoy);
  const max = Math.max(1, ...dias.map((d) => d.n));
  const desc = dias.map((d) => `${fechaCorta(d.fecha)}: ${d.n}`).join(', ');
  return `<div class="mini-barras" role="img" aria-label="Tareas de los próximos 7 días: ${esc(desc)}">${dias
    .map(
      (d) =>
        `<span class="${d.n ? '' : 'cero'}" style="height:${d.n ? Math.max(18, Math.round((d.n / max) * 100)) : 10}%" title="${esc(`${fechaCorta(d.fecha)}: ${plural(d.n, 'tarea', 'tareas')}`)}"></span>`,
    )
    .join('')}</div>`;
}

function widgetSeccion(est, s, hoy, i) {
  const r = resumenSeccion(est.vista[s].tareas, hoy);
  let pastilla = '<span class="pastilla bien">Al día</span>';
  if (r.atrasadas) pastilla = `<span class="pastilla mal">${plural(r.atrasadas, 'atrasada', 'atrasadas')}</span>`;
  else if (r.paraHoy) pastilla = `<span class="pastilla neutra">${r.paraHoy} para hoy</span>`;
  else if (r.triaje) pastilla = `<span class="pastilla neutra">${r.triaje} para revisar</span>`;
  let sub = r.proxima ? `${esc(r.proxima.titulo)} · ${esc(textoFecha(fechaHacer(r.proxima), hoy).toLowerCase())}` : 'Nada con fecha';
  if (s === 'judo') {
    // Lo primero, una competición en las próximas dos semanas; si no, lo que hay hoy.
    const ev = eventosVigentes(est.vista.judo, hoy).find((e) => diasHasta(e.fecha, hoy) >= 0 && diasHasta(e.fecha, hoy) <= 14);
    const delDia = eventosDelDia(est.vista, hoy);
    const compHoy = delDia.filter((e) => e.tipo === 'competicion');
    const deHoy = delDia.filter((e) => e.tipo === 'clase' || e.tipo === 'entreno');
    if (ev) sub = `${esc(ev.titulo)} · ${esc(textoFecha(ev.fecha, hoy).toLowerCase())}`;
    else if (compHoy.length) sub = `Hoy: ${esc(compHoy.map((e) => e.titulo).join(' · '))}`;
    else if (deHoy.length) sub = `Hoy: ${esc(deHoy.map((e) => (e.hora ? `${e.hora} ${e.titulo}` : e.titulo)).join(', '))}`;
  }
  return `<a class="widget cristal mini ${s} aparece" style="--i:${i}" href="#/${s}">
    <span class="mini-cab"><span class="mini-icono">${icono(s)}</span>${pastilla}</span>
    <span class="mini-cifra"><strong class="mini-numero" data-contar="${r.pendientes}">${r.pendientes}</strong><span>${r.pendientes === 1 ? 'pendiente' : 'pendientes'}</span></span>
    <span class="mini-titulo">${SECCIONES[s].nombre}</span>
    <span class="mini-sub">${sub}</span>
    ${miniBarras(est.vista[s].tareas, hoy)}
  </a>`;
}

function widgetGastos(est, i) {
  const g = est.vista.gastos;
  const r = resumenGastos(g);
  const hoy = hoyISO();
  const t = dineroTotal(g);
  const v = planViaje(g, hoy);
  let cuerpo;
  if (!r.hayDatos) {
    cuerpo = `<span class="mini-cab"><span class="mini-icono">${icono('gastos')}</span></span>
      <strong class="mini-numero">—</strong>
      <span class="mini-titulo">Gastos · sin datos todavía</span>`;
  } else {
    const mesHoy = hoy.slice(0, 7);
    const m = gastosDelMes(g, mesHoy);
    const viaje = v ? `<span class="pastilla blanca">${icono('avion')}Viaje ${euros(v.ahorrado)} de ${euros(v.cantidad)}</span>` : '';
    const numero = t ? t.total : m.gastado;
    const titulo = t ? `Tu dinero · gastado en ${nombreMes(mesHoy)} ${euros(m.gastado)}` : `Gastado en ${nombreMes(mesHoy)}`;
    cuerpo = `<span class="mini-cab"><span class="mini-icono">${icono('gastos')}</span>${viaje}</span>
      <strong class="mini-numero" data-contar="${numero}" data-formato="euros">${euros(numero)}</strong>
      <span class="mini-titulo">${esc(titulo)}</span>
      ${v ? `<span class="medidor blanco" role="img" aria-label="Viaje: ${v.pct} % de ${euros(v.cantidad)} apartado"><span style="width:${v.pct}%"></span></span>` : ''}`;
  }
  return `<a class="widget rojo mini gastos aparece" style="--i:${i}" href="#/gastos">${cuerpo}</a>`;
}

function accionesRapidas(i) {
  const boton = (s) =>
    `<button type="button" class="rapida cristal" data-accion="anadir-rapido" data-seccion="${s}">
      <span class="rapida-icono ${s}">${icono(s)}</span>
      <span class="rapida-texto"><strong>${SECCIONES[s].rapida}</strong><small>${SECCIONES[s].rapidaSub}</small></span>
      ${icono('mas', 'rapida-mas')}
    </button>`;
  return `<section class="rapidas aparece" style="--i:${i}" aria-label="Acciones rápidas">
    ${SECCIONES_TAREAS.map(boton).join('')}
    <a class="rapida cristal" href="#/datos">
      <span class="rapida-icono datos">${icono('pegar')}</span>
      <span class="rapida-texto"><strong>Pegar datos de la IA</strong><small>Actualiza lo de hoy</small></span>
      ${icono('flecha', 'rapida-mas')}
    </a>
  </section>`;
}

export function vistaHall(est, ui) {
  const hoy = hoyISO();
  const ahora = new Date();
  const h = ahora.getHours();
  const saludo = h < 6 ? 'Buenas noches' : h < 14 ? 'Buenos días' : h < 21 ? 'Buenas tardes' : 'Buenas noches';
  const fechaLarga = capital(ahora.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }));
  const r = resumenHoy(est.vista, hoy);
  const atencion = r.paraHoy + r.atrasadas;
  let sub = `${esc(fechaLarga)} · `;
  if (est.origen === 'ninguno' && est.carga === 'cargando') sub += 'cargando datos…';
  else sub += atencion ? `${plural(atencion, 'cosa necesita', 'cosas necesitan')} tu atención` : 'todo al día';
  const acciones = `<button type="button" class="boton cristal solo-escritorio" data-accion="copiar">${icono('copiar')}Copiar para la IA</button>
    <a class="boton oscuro solo-escritorio" href="#/datos">${icono('pegar')}Pegar datos</a>`;
  return `${cabeceraPagina(saludo, sub, acciones)}
    ${bannerEjemplo(est)}
    ${bannerCarga(est)}
    <div class="rejilla-hall">
      ${hero(est, hoy)}
      ${panelFoco(est, hoy, 2)}
      ${calendario(est, ui, hoy)}
      ${SECCIONES_TAREAS.map((s, i) => widgetSeccion(est, s, hoy, 4 + i)).join('')}
      ${widgetGastos(est, 7)}
      ${accionesRapidas(8)}
      ${panelTriaje(est, ui, hoy, 9)}
    </div>`;
}

const CRITERIO_TOP3 = 'Primero la prioridad; si empatan, lo que vence antes y lo que lleva más retraso.';

/** Inicio: el Top 3 de hoy, destacado, y debajo el resto de lo de hoy. Sin futuras ni atrasadas viejas. */
function panelFoco(est, hoy, i) {
  const { top3, resto } = focoDelDia(est.vista, hoy);
  const ctx = contextoTareas(est, hoy);
  const total = top3.length + resto.length;
  return `<section class="panel cristal foco para-hoy aparece" style="--i:${i}" id="para-hoy" tabindex="-1" aria-label="Top 3 de hoy">
    <div class="panel-cab"><h2>${icono('objetivo')}Top 3 de hoy</h2><span class="contador" title="Tareas para hoy">${total} hoy</span></div>
    ${top3.length ? `<p class="foco-criterio">${esc(CRITERIO_TOP3)}</p>${listaTareas(top3, '', ctx, { conSeccion: true, numerada: true })}` : '<p class="vacio">Nada pendiente para hoy</p>'}
    ${resto.length ? `<h3 class="foco-sub">También para hoy <span class="contador">${resto.length}</span></h3>${listaTareas(resto, '', ctx, { conSeccion: true })}` : ''}
  </section>`;
}

const TEXTO_TRIAJE = `Llevan ${UMBRAL_TRIAJE} días o más sin hacer, así que no salen en «Hoy». Decide una a una: hacer hoy, posponer o borrar. Nada se borra solo.`;

/** Las atrasadas de 7 días o más, plegadas y apartadas: no se mezclan con el Top 3 ni con lo de hoy. */
function panelTriaje(est, ui, hoy, i, s = '') {
  const lista = s ? agruparTareas(est.vista[s].tareas, hoy).triaje : focoDelDia(est.vista, hoy).triaje;
  if (!lista.length) return '';
  const clave = `triaje-${s || 'inicio'}`;
  const abierto = ui.abiertos[clave] ? ' open' : '';
  return `<details class="panel cristal plegable triaje aparece" style="--i:${i}" data-plegable="${clave}"${abierto}>
    <summary>${icono('bandeja')}<span>Atrasadas para revisar</span><span class="contador">${lista.length}</span>${icono('derecha', 'flecha-plegable')}</summary>
    <p class="triaje-texto">${esc(TEXTO_TRIAJE)}</p>
    ${listaTareas(lista, s, contextoTareas(est, hoy), { conSeccion: !s, triaje: true })}
  </details>`;
}

/* ---------- apartados de tareas: instituto, personal, judo ---------- */

/* ---------- judo: competición, semana tipo y clases que das ---------- */

/** Tarjeta destacada de una competición: cuenta atrás y agenda (pesaje, viaje, competición, después…). */
function htmlEvento(e, hoy, i) {
  const d = diasHasta(e.fecha, hoy);
  const cuando = d > 1 ? `Faltan ${d} días` : d === 1 ? 'Mañana' : d === 0 ? 'Hoy' : 'En curso';
  const puntos = puntosEvento(e).map((a) => {
    const estado = a.fecha ? (a.fecha < hoy ? ' pasado' : a.fecha === hoy ? ' hoy' : '') : '';
    return `<li class="comp-punto${estado}">
      <span class="comp-cuando">${a.fecha ? esc(capital(fechaCorta(a.fecha))) : 'Después'}</span>
      <span class="comp-texto"><strong>${esc(a.texto)}</strong>${a.hora ? `<span>${icono('reloj')}${esc(horario(a))}</span>` : ''}</span>
    </li>`;
  });
  if (esViaje(e)) {
    puntos.push(`<li class="comp-punto vuelta">
      <span class="comp-cuando">Vuelta</span>
      <span class="comp-texto"><strong>${e.hasta ? esc(capital(fechaCorta(e.hasta))) : 'Sin confirmar'}</strong></span>
    </li>`);
  }
  const etiqueta = e.tipo === 'competicion' ? 'Competición' : capital(e.tipo);
  return `<section class="panel rojo tarjeta-competicion aparece" style="--i:${i}" aria-label="${esc(`${etiqueta}: ${e.titulo}`)}">
    <div class="comp-cab">
      <span class="pastilla blanca">${icono('objetivo')}${esc(etiqueta)}</span>
      <span class="pastilla blanca comp-cuenta">${esc(cuando)}</span>
    </div>
    <h2 class="comp-titulo">${esc(e.titulo)}</h2>
    ${e.lugar ? `<p class="comp-lugar">${icono('lugar')}${esc(e.lugar)}</p>` : ''}
    <ol class="comp-agenda">${puntos.join('')}</ol>
    ${e.notas ? `<p class="comp-notas">${esc(e.notas)}</p>` : ''}
  </section>`;
}

/**
 * Planificación semanal de las clases (PDF): la más reciente arriba y destacada; las anteriores debajo.
 * La lista está en js/planificaciones.js (ahí se añade la de cada domingo).
 */
function htmlPlanificaciones(hoy, i) {
  const planes = [...PLANIFICACIONES].sort((a, b) => (a.desde < b.desde ? 1 : a.desde > b.desde ? -1 : 0));
  if (!planes.length) return '';
  const filas = planes
    .map((p, n) => {
      const nombre = p.archivo.split('/').pop();
      const estado = hoy >= p.desde && hoy <= p.hasta ? 'Esta semana' : hoy < p.desde ? 'Próxima semana' : '';
      const cuando = p.desde && p.hasta ? `${fechaCorta(p.desde)} – ${fechaCorta(p.hasta)}` : '';
      return `<li class="plan${n === 0 ? ' reciente' : ''}">
        <a class="plan-abrir" href="${esc(p.archivo)}" target="_blank" rel="noopener" aria-label="Abrir el PDF: ${esc(p.titulo)}">
          <span class="plan-ico">${icono('documento')}</span>
          <span class="plan-texto">
            <span class="plan-cab"><strong>${esc(p.titulo)}</strong>${estado ? `<span class="pastilla${estado === 'Esta semana' ? ' roja' : ' neutra'}">${estado}</span>` : ''}</span>
            <span class="plan-sub">PDF${cuando ? ` · ${esc(cuando)}` : ''}</span>
          </span>
        </a>
        <a class="boton-mini plan-descargar" href="${esc(p.archivo)}" download="${esc(nombre)}" aria-label="Descargar el PDF: ${esc(p.titulo)}">${icono('descargar')}<strong>Descargar</strong></a>
      </li>`;
    })
    .join('');
  return `<section class="panel cristal planificacion aparece" style="--i:${i}" aria-label="Planificación de clases">
    <div class="panel-cab"><h2>Planificación de clases</h2><span class="contador">${planes.length}</span></div>
    <ul class="lista planes">${filas}</ul>
  </section>`;
}

/** Semana tipo: cada día con sus clases (las que das) y sus entrenos, por hora. */
function htmlSemanaJudo(judo, hoy, i) {
  const semana = semanaJudo(judo);
  const hoyIdx = diaSemana(hoy);
  const dias = semana
    .map(({ dia, items }) => {
      const esHoy = dia === hoyIdx;
      const filas = items
        .map((x) => {
          const sub =
            x.tipo === 'clase'
              ? [x.edades, x.lugar].filter(Boolean).join(' · ')
              : [x.lugar, x.notas].filter(Boolean).join(' · ');
          return `<li class="act ${x.tipo}">
            <span class="act-hora">${esc(horario(x) || '—')}</span>
            <span class="act-texto"><strong>${esc(x.titulo)}</strong>${sub ? `<span>${esc(sub)}</span>` : ''}</span>
            <span class="act-tipo">${esc(NOMBRE_JUDO[x.tipo])}</span>
          </li>`;
        })
        .join('');
      return `<li class="semana-dia${esHoy ? ' hoy' : ''}">
        <div class="semana-nombre"><strong>${NOMBRES_DIA[dia]}</strong>${esHoy ? '<span class="pastilla roja">Hoy</span>' : ''}</div>
        <ul class="lista semana-items">${filas}</ul>
      </li>`;
    })
    .join('');
  return `<section class="panel cristal semana-judo aparece" style="--i:${i}" aria-label="Mi semana">
    <div class="panel-cab"><h2>Mi semana</h2>${judo.club ? `<span class="pastilla neutra">Club ${esc(judo.club)}</span>` : ''}</div>
    ${semana.length ? `<ul class="lista semana-lista">${dias}</ul>` : '<p class="vacio">Aún no hay horario. La IA puede añadirlo en los datos.</p>'}
  </section>`;
}

/** Las clases que das, agrupadas: días, horario, sitio, dirección y edades del grupo. */
function htmlClasesQueDoy(clases, hoy, i) {
  const grupos = new Map();
  for (const c of clases) {
    const k = [c.grupo, c.lugar, c.direccion, c.edades, c.hora, c.hasta].join('|');
    if (!grupos.has(k)) grupos.set(k, { ...c, dias: [] });
    const dia = indiceDia(c.dia);
    if (dia >= 0 && !grupos.get(k).dias.includes(dia)) grupos.get(k).dias.push(dia);
  }
  const hoyIdx = diaSemana(hoy);
  const lista = [...grupos.values()]
    .map((g) => ({ ...g, dias: g.dias.sort((a, b) => a - b) }))
    .sort((a, b) => (a.dias[0] ?? 9) - (b.dias[0] ?? 9) || a.hora.localeCompare(b.hora))
    .map((g) => {
      const esHoy = g.dias.includes(hoyIdx);
      const cuando = [g.dias.length ? listaDias(g.dias) : '', horario(g)].filter(Boolean).join(' · ');
      return `<li class="clase-doy${esHoy ? ' hoy' : ''}">
        <div class="cd-cab"><strong>${esc(g.grupo || 'Clase')}</strong>${g.edades ? `<span class="pastilla neutra">${esc(g.edades)}</span>` : ''}${esHoy ? '<span class="pastilla roja">Hoy</span>' : ''}</div>
        ${cuando ? `<span class="cd-linea">${icono('calendario')}${esc(cuando)}</span>` : ''}
        ${g.lugar || g.direccion ? `<span class="cd-linea">${icono('lugar')}${esc([g.lugar, g.direccion].filter(Boolean).join(' · '))}</span>` : ''}
      </li>`;
    })
    .join('');
  return `<section class="panel cristal clases-que-doy aparece" style="--i:${i}" aria-label="Clases que doy">
    <div class="panel-cab"><h2>Clases que doy</h2><span class="contador">${grupos.size}</span></div>
    ${grupos.size ? `<ul class="lista">${lista}</ul>` : '<p class="vacio">Aún no hay clases en el horario.</p>'}
  </section>`;
}

export function vistaSeccion(est, s, ui) {
  const hoy = hoyISO();
  const info = SECCIONES[s];
  const tareas = est.vista[s].tareas;
  const g = agruparTareas(tareas, hoy);
  // Las repeticiones futuras de una serie diaria no se enseñan ni se cuentan aquí.
  const pendientes = g.triaje.length + g.atrasadas.length + g.hoy.length + g.proximas.length + g.sinFecha.length;
  const ctx = contextoTareas(est, hoy);
  // «Hoy»: lo que toca hoy y lo atrasado de hacer (de 1 a 6 días), en el orden del Top 3.
  const deHoy = [...g.atrasadas, ...g.hoy].sort(ordenFoco);
  const acciones = `<button type="button" class="boton oscuro solo-escritorio" data-accion="anadir-rapido" data-seccion="${s}">${icono('mas')}Nueva tarea</button>`;
  const lema = s === 'judo' && est.vista.judo.club ? `Club ${est.vista.judo.club}` : info.lema;
  let html = cabeceraPagina(info.nombre, `${esc(lema)} · ${plural(pendientes, 'pendiente', 'pendientes')}`, acciones);
  html += bannerEjemplo(est);
  html += '<div class="columna">';
  let i = 1;
  if (s === 'judo') {
    const judo = est.vista.judo;
    html += htmlPlanificaciones(hoy, i++);
    for (const e of eventosVigentes(judo, hoy)) html += htmlEvento(e, hoy, i++);
    html += htmlSemanaJudo(judo, hoy, i++);
    html += htmlClasesQueDoy(judo.clases, hoy, i++);
  }
  html += formAnadir(s, est, ui, i++);
  const grupos = [
    ['hoy', 'Hoy', deHoy],
    ['triaje', null, g.triaje],
    ['proximas', 'Próximos días', g.proximas],
    ['sinFecha', 'Sin fecha', g.sinFecha],
  ];
  let hayPendientes = false;
  for (const [clave, titulo, lista] of grupos) {
    if (!lista.length) continue;
    hayPendientes = true;
    if (clave === 'triaje') {
      html += panelTriaje(est, ui, hoy, i++, s);
      continue;
    }
    html += `<section class="panel cristal grupo-${clave} aparece" style="--i:${i++}" aria-label="${titulo}">
      <div class="panel-cab"><h2>${titulo}</h2><span class="contador">${lista.length}</span></div>
      ${listaTareas(lista, s, ctx)}
    </section>`;
  }
  if (!hayPendientes) {
    const vacio = g.repeticiones.length ? '¡Todo hecho por hoy!' : g.hechas.length ? '¡Todo hecho!' : 'No hay tareas todavía.';
    html += `<section class="panel cristal aparece" style="--i:${i++}"><p class="vacio">${vacio}</p></section>`;
  }
  // Las repeticiones futuras de las series diarias, plegadas: no llenan «Próximos días»,
  // pero se pueden marcar o borrar si hace falta (por ejemplo, si el tratamiento acaba antes).
  if (g.repeticiones.length) {
    const abierto = ui.abiertos[`repeticiones-${s}`] ? ' open' : '';
    html += `<details class="panel cristal plegable grupo-repeticiones aparece" style="--i:${i++}" data-plegable="repeticiones-${s}"${abierto}>
      <summary><span>Repeticiones de los próximos días</span><span class="contador">${g.repeticiones.length}</span>${icono('derecha', 'flecha-plegable')}</summary>
      ${listaTareas(g.repeticiones, s, ctx)}
    </details>`;
  }
  if (g.hechas.length) {
    const abierto = ui.abiertos[`hechas-${s}`] ? ' open' : '';
    html += `<details class="panel cristal plegable aparece" style="--i:${i++}" data-plegable="hechas-${s}"${abierto}>
      <summary><span>Hechas</span><span class="contador">${g.hechas.length}</span>${icono('derecha', 'flecha-plegable')}</summary>
      ${listaTareas(g.hechas, s, ctx)}
    </details>`;
  }
  return `${html}</div>`;
}

/* ---------- gastos ---------- */

/** Categoría sin presupuesto: lo gastado y qué parte es del total. */
function htmlCategoriaSinPresupuesto(c, total) {
  const pct = total > 0 ? porcentaje(c.gastado, total) : 0;
  return `<li class="categoria">
    <div class="categoria-cab"><span class="categoria-nombre">${esc(c.nombre)}</span><span class="categoria-cifra">${euros(c.gastado)}</span></div>
    <span class="medidor" role="img" aria-label="${esc(c.nombre)}: ${pct} % de lo gastado"><span style="width:${pct}%"></span></span>
    <span class="categoria-nota">${pct} % de lo gastado${c.nota ? ` · ${esc(c.nota)}` : ''}</span>
  </li>`;
}

/** Una fila de ingresos, suscripciones o gastos habituales. Sin importe: «Por rellenar». */
function htmlConcepto(x, sufijo = '', extra = '') {
  const cifra =
    x.cantidad === null
      ? '<span class="pastilla neutra">Por rellenar</span>'
      : `<span class="concepto-cifra">${euros(x.cantidad)}${sufijo ? `<span>${sufijo}</span>` : ''}</span>`;
  return `<li class="concepto">
    <span class="concepto-texto"><strong>${esc(x.nombre)}${extra}</strong>${x.nota ? `<span>${esc(x.nota)}</span>` : ''}</span>
    ${cifra}
  </li>`;
}

function htmlCategoria(c) {
  const pct = c.presupuesto > 0 ? porcentaje(c.gastado, c.presupuesto) : c.gastado > 0 ? 100 : 0;
  let estado = 'estado-normal';
  let nota = `Quedan ${euros(c.presupuesto - c.gastado)}`;
  if (c.gastado > c.presupuesto) {
    estado = 'estado-pasado';
    nota = `${icono('aviso')}Te has pasado ${euros(c.gastado - c.presupuesto)}`;
  } else if (c.presupuesto > 0 && c.gastado === c.presupuesto) {
    estado = 'estado-cerca';
    nota = `${icono('aviso')}Presupuesto agotado`;
  } else if (c.presupuesto > 0 && c.gastado / c.presupuesto >= 0.85) {
    estado = 'estado-cerca';
    nota = `${icono('aviso')}Cerca del límite · quedan ${euros(c.presupuesto - c.gastado)}`;
  }
  return `<li class="categoria ${estado}">
    <div class="categoria-cab"><span class="categoria-nombre">${esc(c.nombre)}</span><span class="categoria-cifra">${euros(c.gastado)} <span>de ${euros(c.presupuesto)}</span></span></div>
    <span class="medidor" role="img" aria-label="${esc(c.nombre)}: gastado ${pct} % del presupuesto" title="${esc(c.nombre)}: ${euros(c.gastado)} de ${euros(c.presupuesto)} (${pct} %)"><span style="width:${pct}%"></span></span>
    <span class="categoria-nota">${nota}</span>
  </li>`;
}

/** «mié, 16 dic» */
const diaCorto = (fecha) => fechaCorta(fecha);

/** Signo e importe de un movimiento: −9,64 € (gasto), +5 € (ingreso o ahorro del viaje). */
const importeMov = (m) => `${m.tipo === 'gasto' ? '−' : '+'}${euros(m.cantidad)}`;

/** Un movimiento del historial, con el total que quedó después (si se sabe). */
function htmlMovimiento(m, conSaldo = true) {
  const detalle = [diaCorto(m.fecha), m.tipo === 'ingreso' ? 'Ingreso' : m.tipo === 'viaje' ? 'Viaje' : m.categoria || SIN_CATEGORIA].map(esc).join(' · ');
  const saldo = conSaldo && typeof m.saldoTras === 'number' ? `<span class="mov-saldo">Total: ${euros(m.saldoTras)}</span>` : '';
  return `<li class="movimiento ${esc(m.tipo)}">
    <span class="mov-icono" aria-hidden="true">${m.tipo === 'gasto' ? '−' : '+'}</span>
    <span class="mov-texto"><strong>${esc(m.nombre)}</strong><span>${detalle}</span>${m.nota ? `<span class="mov-nota">${esc(m.nota)}</span>` : ''}</span>
    <span class="mov-cifras"><span class="mov-importe"><span class="oculto-visual">${m.tipo === 'gasto' ? 'Gasto de' : 'Entrada de'} </span>${importeMov(m)}</span>${saldo}</span>
    <button type="button" class="borrar" data-accion="borrar-mov" data-id="${esc(m.id)}" aria-label="Borrar: ${esc(m.nombre)} (${esc(importeMov(m))})" title="Borrar">${icono('cerrar')}</button>
  </li>`;
}

/** Pestañas de Gastos: tu dinero y el viaje. */
function pestanasGastos(actual) {
  const boton = (id, texto, ic) =>
    `<button type="button" role="tab" id="pestana-gastos-${id}" class="segmento-opcion" data-accion="pestana-gastos" data-id="${id}" aria-selected="${actual === id}" aria-controls="panel-gastos"${actual === id ? '' : ' tabindex="-1"'}>${icono(ic)}<span>${texto}</span></button>`;
  return `<div class="segmento cristal aparece" style="--i:1" role="tablist" aria-label="Apartados de Gastos">
    ${boton('dinero', 'Dinero', 'cartera')}${boton('viaje', 'Viaje', 'avion')}
  </div>`;
}

/** El total general, protagonista. */
function heroDinero(t) {
  const partes = [`partías de ${euros(t.inicial)}`];
  if (t.gastos > 0) partes.push(`−${euros(t.gastos)} en gastos`);
  if (t.ingresos > 0) partes.push(`+${euros(t.ingresos)} en ingresos`);
  const ultimo = t.ultimo ? `Último: ${esc(t.ultimo.nombre)} ${esc(importeMov(t.ultimo))} (${esc(diaCorto(t.ultimo.fecha))}).` : 'Aún no hay movimientos desde el punto de partida.';
  return `<section class="hero rojo dinero aparece" style="--i:2" aria-label="Tu dinero en total">
    <div class="hero-cuerpo"><div class="hero-texto">
      <span class="etiqueta-hero"><span class="punto-vivo"></span>Tu dinero en total</span>
      <h2 class="hero-titulo dinero-total"><span data-contar="${t.total}" data-formato="euros">${euros(t.total)}</span></h2>
      <p class="hero-parrafo">Desde el ${esc(diaCorto(t.desde))}: ${esc(partes.join(', '))}.</p>
      <p class="hero-parrafo">${ultimo}</p>
      <p class="hero-nota">No incluye el saldo de Vinted, la paga en efectivo ni lo que apartes para el viaje.</p>
      <div class="hero-botones">
        <button type="button" class="boton blanco" data-accion="capturar" data-tipo="gasto">${icono('mas')}Apuntar gasto</button>
        <button type="button" class="boton contorno" data-accion="capturar" data-tipo="ingreso">${icono('mas')}Ingreso</button>
      </div>
    </div></div>
  </section>`;
}

const LIMITE_HISTORIAL = 8;

function panelHistorial(t, ui) {
  const visibles = t.historial.slice(0, LIMITE_HISTORIAL);
  const resto = t.historial.slice(LIMITE_HISTORIAL);
  const partida = `<li class="movimiento partida">
      <span class="mov-icono" aria-hidden="true">${icono('objetivo')}</span>
      <span class="mov-texto"><strong>Punto de partida</strong><span>${esc(diaCorto(t.desde))}</span>${t.nota ? `<span class="mov-nota">${esc(t.nota)}</span>` : ''}</span>
      <span class="mov-cifras"><span class="mov-importe">${euros(t.inicial)}</span></span>
    </li>`;
  const mas = resto.length
    ? `<details class="mov-mas" data-plegable="mov-mas"${ui.abiertos['mov-mas'] ? ' open' : ''}>
        <summary>Ver ${plural(resto.length, 'movimiento más antiguo', 'movimientos más antiguos')}</summary>
        <ul class="lista movimientos">${resto.map((m) => htmlMovimiento(m)).join('')}${partida}</ul>
      </details>`
    : '';
  const anteriores = t.anteriores.length
    ? `<details class="mov-mas" data-plegable="mov-antes"${ui.abiertos['mov-antes'] ? ' open' : ''}>
        <summary>Antes del punto de partida (${t.anteriores.length})</summary>
        <p class="panel-nota">Ya están dentro de los ${euros(t.inicial)} del ${esc(diaCorto(t.desde))}: no cambian el total.</p>
        <ul class="lista movimientos">${t.anteriores.map((m) => htmlMovimiento(m, false)).join('')}</ul>
      </details>`
    : '';
  return `<section class="panel cristal historial aparece" style="--i:4" aria-label="Movimientos">
    <div class="panel-cab"><h2>Movimientos</h2><span class="contador">${t.historial.length}</span></div>
    <p class="panel-nota historial-explica">Del más reciente al más antiguo, con el total que te quedó después de cada uno.</p>
    <ul class="lista movimientos">${visibles.map((m) => htmlMovimiento(m)).join('')}${resto.length ? '' : partida}</ul>
    ${mas}${anteriores}
  </section>`;
}

function panelMes(m, mesNombre) {
  if (!m.categorias.length) {
    return `<section class="panel cristal categorias aparece" style="--i:5" aria-label="${esc(capital(mesNombre))} por categoría">
      <div class="panel-cab"><h2>${esc(capital(mesNombre))} por categoría</h2></div>
      <p class="vacio">Aún no hay gastos apuntados en ${esc(mesNombre)}.</p>
    </section>`;
  }
  return `<section class="panel cristal categorias aparece" style="--i:5" aria-label="${esc(capital(mesNombre))} por categoría">
    <div class="panel-cab"><h2>${esc(capital(mesNombre))} por categoría</h2><span class="contador">${euros(m.gastado)}</span></div>
    <ul class="lista">${m.categorias.map((c) => (c.presupuesto === null ? htmlCategoriaSinPresupuesto(c, m.gastado) : htmlCategoria(c))).join('')}</ul>
    <p class="panel-nota">Total gastado en ${esc(mesNombre)}: ${euros(m.gastado)}. Lo que apuntas se suma solo a su categoría.</p>
  </section>`;
}

/** Lo que va aparte del total: el saldo de Vinted, el efectivo… */
function panelAparte(g) {
  const efectivo = g.fuentes_ingresos.filter((f) => !f.en_cuenta);
  if (!g.aparte.length && !efectivo.length) return '';
  return `<section class="panel cristal aparte aparece" style="--i:6" aria-label="Aparte, no cuenta en el total">
    <div class="panel-cab"><h2>Aparte</h2><span class="pastilla neutra">No cuenta en el total</span></div>
    <ul class="lista">${g.aparte.map((x) => htmlConcepto(x)).join('')}${efectivo.map((f) => htmlConcepto(f, '/mes', ' <span class="pastilla neutra">Efectivo</span>')).join('')}</ul>
  </section>`;
}

function vistaDinero(est, ui, g, hoy) {
  const t = dineroTotal(g);
  const r = resumenGastos(g);
  const v = planViaje(g, hoy);
  const mesHoy = hoy.slice(0, 7);
  const mesNombre = textoMes(mesHoy).split(' ')[0];
  const m = gastosDelMes(g, mesHoy);
  let html = '';
  if (t) html += heroDinero(t);
  else {
    html += `<section class="hero rojo dinero aparece" style="--i:2" aria-label="Gastos del mes">
      <div class="hero-cuerpo"><div class="hero-texto">
        <span class="etiqueta-hero"><span class="punto-vivo"></span>Gastado en ${esc(mesNombre)}</span>
        <h2 class="hero-titulo dinero-total"><span data-contar="${m.gastado}" data-formato="euros">${euros(m.gastado)}</span></h2>
        <p class="hero-nota">Para ver tu dinero total hace falta un punto de partida («saldo» en los datos).</p>
        <div class="hero-botones"><button type="button" class="boton blanco" data-accion="capturar" data-tipo="gasto">${icono('mas')}Apuntar gasto</button></div>
      </div></div>
    </section>`;
  }
  html += `<div class="cifras aparece" style="--i:3">
    <div class="cifra cristal"><span>${icono('gastos')}Gastado en ${esc(mesNombre)}</span><strong data-contar="${m.gastado}" data-formato="euros">${euros(m.gastado)}</strong></div>
    <div class="cifra cristal"><span>${icono('bandeja')}Cobrado en ${esc(mesNombre)}</span><strong data-contar="${m.cobrado}" data-formato="euros">${euros(m.cobrado)}</strong></div>
    ${
      v
        ? `<button type="button" class="cifra cristal cifra-boton" data-accion="pestana-gastos" data-id="viaje"><span>${icono('avion')}Viaje · aparte</span><strong>${euros(v.ahorrado)} <small>de ${euros(v.cantidad)}</small></strong></button>`
        : `<div class="cifra cristal"><span>${icono('check')}Movimientos</span><strong>${m.movimientos}</strong></div>`
    }
  </div>`;
  if (t) html += panelHistorial(t, ui);
  html += panelMes(m, mesNombre);
  html += panelAparte(g);
  if (g.recortes.length) {
    html += `<section class="panel cristal recortes aparece" style="--i:7" aria-label="Recortes sugeridos">
      <div class="panel-cab"><h2>Recortes sugeridos por la IA</h2><span class="contador">${euros(r.recortes)}</span></div>
      <ul class="lista">${g.recortes
        .map(
          (x) => `<li class="recorte">
            <span class="recorte-icono">${icono('tijeras')}</span>
            <span class="recorte-texto"><strong>${esc(x.categoria || 'General')}</strong>${x.consejo ? `<span>${esc(x.consejo)}</span>` : ''}</span>
            <span class="recorte-cantidad">−${euros(x.cantidad)}</span>
          </li>`,
        )
        .join('')}</ul>
    </section>`;
  }
  const enCuenta = g.fuentes_ingresos.filter((f) => f.en_cuenta);
  if (enCuenta.length) {
    html += `<section class="panel cristal ingresos aparece" style="--i:7" aria-label="Ingresos de cada mes">
      <div class="panel-cab"><h2>Ingresos de cada mes</h2><span class="contador">${euros(r.ingresos)}</span></div>
      <ul class="lista">${enCuenta.map((f) => htmlConcepto(f)).join('')}</ul>
      <p class="panel-nota">Cuando cobres, apúntalo como ingreso y se sumará a tu total.</p>
    </section>`;
  }
  if (g.suscripciones.length) {
    const faltan = g.suscripciones.filter((x) => x.cantidad === null).length;
    html += `<section class="panel cristal suscripciones aparece" style="--i:8" aria-label="Suscripciones fijas">
      <div class="panel-cab"><h2>Suscripciones fijas</h2><span class="contador">${euros(r.fijos)}/mes</span></div>
      <ul class="lista">${g.suscripciones.map((x) => htmlConcepto(x, '/mes')).join('')}</ul>
      <p class="panel-nota">${faltan ? `Conocidas: ${euros(r.fijos)} al mes; ${faltan === 1 ? 'falta 1 importe' : `faltan ${faltan} importes`} por rellenar. ` : ''}Informativo: cuando se cobren, apúntalas como gasto.</p>
    </section>`;
  }
  if (g.habituales.length) {
    html += `<section class="panel cristal habituales aparece" style="--i:8" aria-label="Otros gastos habituales">
      <div class="panel-cab"><h2>Otros gastos habituales</h2></div>
      <ul class="lista">${g.habituales.map((x) => htmlConcepto(x)).join('')}</ul>
      <p class="panel-nota">Informativo: no se suman aparte al total.</p>
    </section>`;
  }
  if (g.resumen) {
    html += `<section class="panel cristal resumen aparece" style="--i:9" aria-label="Resumen de la IA">
      <div class="panel-cab"><h2>${icono('chispa')}Resumen de la IA</h2></div>
      <p class="resumen-texto">${esc(g.resumen)}</p>
    </section>`;
  }
  return html;
}

const MES_CORTO = (am) => capital(nombreMes(am).slice(0, 3));

function vistaViaje(v, hoy) {
  const p = v.plan;
  let estado;
  if (v.falta <= 0) estado = `¡Ya tienes los ${euros(v.cantidad)}!`;
  else if (p && !v.empezado) estado = `Empiezas en ${nombreMes(p.desde)}: ${euros(p.mensual)} ese mes.`;
  else if (v.siguiente && v.siguiente.actual) estado = `Este mes toca llegar a ${euros(v.siguiente.acumulado)} (te faltan ${euros(redondear(v.siguiente.acumulado - v.ahorrado))}).`;
  else if (v.atrasado && v.siguiente) estado = `Vas por detrás del plan: deberías llevar ${euros(v.siguiente.acumulado)}.`;
  else estado = `Te faltan ${euros(v.falta)}.`;
  const planTexto = p
    ? `Plan: <strong>${euros(p.mensual)} al mes</strong> de ${esc(nombreMes(p.desde))} a ${esc(nombreMes(p.hasta))} de ${esc(p.hasta.slice(0, 4))} (${plural(v.meses.length, 'mes', 'meses')}: ${euros(v.totalPlan)})${v.donde ? `, en ${esc(v.donde.charAt(0).toLowerCase() + v.donde.slice(1).replace(/\.$/, ''))}` : ''}.`
    : '';
  const hero = `<section class="hero rojo objetivo viaje aparece" style="--i:2" aria-label="Ahorro del viaje">
    <div class="hero-cuerpo">
      <div class="hero-texto">
        <span class="etiqueta-hero"><span class="punto-vivo"></span>${esc(v.titulo)}</span>
        <h2 class="hero-titulo"><span data-contar="${v.ahorrado}" data-formato="euros">${euros(v.ahorrado)}</span> <em>de ${euros(v.cantidad)}</em></h2>
        ${v.detalle ? `<p class="hero-parrafo">${esc(v.detalle)}</p>` : ''}
        ${planTexto ? `<p class="hero-parrafo">${planTexto}</p>` : ''}
        <p class="hero-parrafo"><strong>${esc(estado)}</strong></p>
        ${p && p.nota ? `<p class="hero-nota">${esc(p.nota)}</p>` : ''}
        ${v.nota ? `<p class="hero-nota">${esc(v.nota)}</p>` : ''}
      </div>
      <div class="hero-anillo pequeno">${anillo(v.pct, 'mediano')}<div class="anillo-centro" role="img" aria-label="Apartado: ${v.pct} % de ${euros(v.cantidad)}"><strong><span data-contar="${v.pct}">${v.pct}</span>%</strong><span>apartado</span></div></div>
    </div>
  </section>`;
  const meses = v.meses.length
    ? `<section class="panel cristal meses-viaje aparece" style="--i:3" aria-label="Plan mes a mes">
        <div class="panel-cab"><h2>Mes a mes</h2><span class="contador">${euros(p.mensual)}/mes</span></div>
        <ol class="meses">${v.meses
          .map(
            (x) => `<li class="mes${x.hecho ? ' hecho' : ''}${x.actual ? ' actual' : ''}${x.pasado && !x.hecho ? ' atrasado' : ''}">
              <span class="mes-nombre">${esc(MES_CORTO(x.am))}<span class="oculto-visual"> de ${esc(x.anio)}</span></span>
              <span class="mes-marca" aria-hidden="true">${x.hecho ? icono('check') : ''}</span>
              <span class="mes-cifra">${euros(x.acumulado)}</span>
              <span class="oculto-visual">${x.hecho ? 'conseguido' : x.actual ? 'este mes' : 'pendiente'}</span>
            </li>`,
          )
          .join('')}</ol>
        <p class="panel-nota">Cada mes, lo que deberías llevar apartado en total. Se marca solo cuando lo apuntas abajo.</p>
      </section>`
    : '';
  const lista = v.aportaciones.length
    ? `<ul class="lista movimientos">${v.aportaciones.map((m) => htmlMovimiento(m, false)).join('')}</ul>`
    : '<p class="vacio">Aún no has apartado nada para el viaje.</p>';
  const apartado = `<section class="panel cristal apartado aparece" style="--i:4" aria-label="Lo apartado para el viaje">
    <div class="panel-cab"><h2>Lo apartado</h2><span class="contador">${euros(v.ahorrado)}</span></div>
    ${lista}
    <form class="formulario fila-viaje" data-form="viaje">
      <label>Importe (€)<input name="cantidad" type="text" inputmode="decimal" autocomplete="off" required placeholder="${p ? String(p.mensual) : '0,00'}"></label>
      <label>Fecha<input name="fecha" type="date" value="${hoy}" required></label>
      <div class="form-pie"><button type="submit" class="boton rojo">${icono('mas')}Apuntar ahorro</button></div>
    </form>
    <p class="panel-nota">Va aparte: lo del viaje ni se suma ni se resta de tu dinero total.</p>
  </section>`;
  return `${hero}${meses}${apartado}`;
}

export function vistaGastos(est, ui = { abiertos: {} }) {
  const g = est.vista.gastos;
  const hoy = hoyISO();
  const r = resumenGastos(g);
  const v = planViaje(g, hoy);
  const pestana = v && ui.pestanaGastos === 'viaje' ? 'viaje' : 'dinero';
  let html = cabeceraPagina('Gastos', esc(capital(textoMes(hoy.slice(0, 7)))));
  html += bannerEjemplo(est);
  if (!r.hayDatos) {
    return `${html}<section class="panel cristal aparece" style="--i:1"><p class="vacio">Aún no hay datos de gastos. Apunta un gasto con el botón + o pídeselo a la IA.</p></section>`;
  }
  if (v) html += pestanasGastos(pestana);
  html += `<div class="rejilla-gastos" id="panel-gastos"${v ? ` role="tabpanel" aria-labelledby="pestana-gastos-${pestana}"` : ''}>`;
  html += pestana === 'viaje' ? vistaViaje(v, hoy) : vistaDinero(est, ui, g, hoy);
  return `${html}</div>`;
}

/* ---------- datos ---------- */

const TEXTO_SYNC_CORTO = {
  pendiente: 'Sincronizando…',
  sincronizando: 'Sincronizando…',
  ok: 'Sincronizado',
  error: 'Sincronización con error',
};

function panelSync(sync, ui) {
  if (!sync) return '';
  if (sync.activa) {
    let estado;
    if (sync.estado === 'error') estado = `<span class="sync-punto error"></span>Error`;
    else if (sync.estado === 'ok') estado = `<span class="sync-punto ok"></span>Sincronizado`;
    else estado = `<span class="sync-punto"></span>Sincronizando…`;
    return `<section class="panel cristal aparece" style="--i:2" aria-label="Sincronización">
      <div class="panel-cab"><h2>${icono('nube')}Sincronización</h2></div>
      <p>Lo que marques, añadas o borres aquí aparece solo en tus otros dispositivos, y al revés. También los datos que pegues de la IA.</p>
      <dl class="estado">
        <dt>Estado</dt><dd>${estado}</dd>
        <dt>Última vez</dt><dd>${esc(textoHoraSync(sync.ultima))}</dd>
        <dt>Repositorio privado</dt><dd>${esc(sync.repo)}</dd>
      </dl>
      ${sync.estado === 'error' && sync.error ? `<p class="mensaje error">${esc(sync.error)}</p>` : ''}
      <div class="botones">
        <button type="button" class="boton rojo" data-accion="sync-ahora"${sync.estado === 'sincronizando' ? ' disabled' : ''}>${icono('recargar')}Sincronizar ahora</button>
        <button type="button" class="boton cristal" data-accion="sync-desactivar">Desactivar en este dispositivo</button>
      </div>
    </section>`;
  }
  const m = ui.mensajeSync;
  return `<section class="panel cristal aparece" style="--i:2" aria-label="Sincronización">
    <div class="panel-cab"><h2>${icono('nube')}Sincronización</h2></div>
    <p>Activa la sincronización y lo que marques, añadas o borres en un dispositivo aparecerá solo en los demás. Se guarda en un repositorio <strong>privado</strong> de tu GitHub.</p>
    <form class="formulario" data-form="sync" autocomplete="off">
      <label>Repositorio privado (usuario/nombre)
        <input id="sync-repo" name="repo" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" required value="${esc(ui.syncRepo)}" placeholder="usuario/asta-datos">
      </label>
      <label>Token de GitHub
        <input id="sync-token" name="token" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" required placeholder="github_pat_…">
      </label>
      ${m ? `<p class="mensaje ${m.tipo}" role="status">${esc(m.texto)}</p>` : ''}
      <div class="botones"><button type="submit" class="boton rojo"${ui.activandoSync ? ' disabled' : ''}>${icono('nube')}${ui.activandoSync ? 'Comprobando…' : 'Activar sincronización'}</button></div>
    </form>
    <p class="nota-sync">El token se guarda solo en este dispositivo y solo se envía a GitHub. Hay que ponerlo una vez en cada dispositivo (en el móvil, desde la app instalada).</p>
    <details class="plegable-simple" data-plegable="sync-ayuda"${ui.abiertos['sync-ayuda'] ? ' open' : ''}>
      <summary>${icono('derecha', 'flecha-plegable')}Cómo conseguir el token</summary>
      <ol class="pasos-sync">
        <li>En GitHub, crea un repositorio <strong>privado</strong> llamado <code>asta-datos</code> (marca «Add a README file»).</li>
        <li>Ve a <strong>Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token</strong>.</li>
        <li>Nombre: <em>Asta</em>. Caducidad: la más larga que te deje. En <strong>Repository access</strong> elige <strong>Only select repositories</strong> y marca solo <code>asta-datos</code>.</li>
        <li>En <strong>Permissions → Repository permissions</strong>, pon <strong>Contents</strong> en <strong>Read and write</strong>.</li>
        <li>Pulsa <strong>Generate token</strong>, cópialo y pégalo aquí arriba. No se lo pases a nadie.</li>
      </ol>
    </details>
  </section>`;
}

function mensajeImportar(m) {
  if (!m) return '';
  const avisos = m.avisos || [];
  const lista = avisos.length
    ? `<ul>${avisos
        .slice(0, 10)
        .map((a) => `<li>${esc(a)}</li>`)
        .join('')}${avisos.length > 10 ? `<li>…y ${avisos.length - 10} avisos más.</li>` : ''}</ul>`
    : '';
  return `<div class="mensaje ${m.tipo}" role="status">${esc(m.texto)}${lista}</div>`;
}

export function vistaDatos(est, ui, extra) {
  const c = extra.cambios;
  const origen =
    est.origen === 'importado'
      ? 'Los datos que pegaste o importaste'
      : est.origen === 'web'
        ? `Los datos de la web (${est.url || 'datos.json'})`
        : 'Ninguno todavía';
  let web;
  if (est.carga === 'cargando') web = 'Comprobando…';
  else if (est.carga === 'ok') web = 'Descargado correctamente';
  else web = `No se pudo descargar: ${est.errorCarga}`;

  return `${cabeceraPagina('Datos', 'Actualiza tus datos y pásaselos a la IA', '', false)}
    <div class="rejilla-datos">
    <section class="panel cristal aparece" style="--i:1" aria-label="Estado">
      <div class="panel-cab"><h2>Estado</h2></div>
      <dl class="estado">
        <dt>Mostrando</dt><dd>${esc(origen)}</dd>
        <dt>Actualizados</dt><dd>${esc(textoActualizado(est.vista.actualizado))}</dd>
        <dt>Cambios en este dispositivo</dt><dd>${plural(c.hechos, 'marcada', 'marcadas')} · ${plural(c.anadidas, 'añadida', 'añadidas')} · ${plural(c.borradas, 'borrada', 'borradas')} · ${plural(c.pospuestas || 0, 'pospuesta', 'pospuestas')}</dd>
        <dt>Archivo de la web</dt><dd>${esc(web)}</dd>
      </dl>
      ${est.errorGuardado ? '<p class="mensaje error">No se pueden guardar cambios en este dispositivo (¿navegación privada o memoria llena?).</p>' : ''}
    </section>

    ${panelSync(extra.sync, ui)}

    <section class="panel cristal aparece" style="--i:2" aria-label="Pegar datos nuevos">
      <div class="panel-cab"><h2><span class="paso">1</span>Pegar datos nuevos</h2></div>
      <p>Pega aquí el texto (JSON) que te dé la IA y pulsa <strong>Importar</strong>.</p>
      <textarea id="texto-importar" rows="7" spellcheck="false" autocapitalize="off" autocomplete="off" aria-label="Datos para importar" placeholder='{ "actualizado": "…", "instituto": { … } }'>${esc(ui.textoImportar)}</textarea>
      ${mensajeImportar(ui.mensajeImportar)}
      <div class="botones">
        <button type="button" class="boton rojo" data-accion="importar">${icono('pegar')}Importar</button>
        <label class="boton cristal">${icono('descargar')}Elegir archivo…<input type="file" id="archivo-importar" class="oculto-visual" accept=".json,application/json,text/plain"></label>
      </div>
    </section>

    <section class="panel cristal aparece" style="--i:3" aria-label="Pasar tus datos a la IA">
      <div class="panel-cab"><h2><span class="paso">2</span>Pasar tus datos a la IA</h2></div>
      <p>Si has marcado, añadido o borrado tareas, copia tus datos y pégaselos a la IA para que los tenga en cuenta.</p>
      <div class="botones">
        <button type="button" class="boton rojo" data-accion="copiar">${icono('copiar')}Copiar datos</button>
        <button type="button" class="boton cristal" data-accion="descargar">${icono('descargar')}Descargar datos.json</button>
      </div>
      <details class="plegable-simple" data-plegable="ver-json"${ui.abiertos['ver-json'] ? ' open' : ''}>
        <summary>${icono('derecha', 'flecha-plegable')}Ver los datos</summary>
        <textarea id="texto-exportar" rows="10" readonly spellcheck="false" aria-label="Datos actuales">${esc(extra.exportado)}</textarea>
      </details>
    </section>

    <section class="panel cristal aparece" style="--i:4" aria-label="Datos de la web">
      <div class="panel-cab"><h2>Datos de la web</h2></div>
      <p>Cada vez que se abre, la web lee también <code>${esc(est.url || 'datos.json')}</code> y se queda con los datos más recientes.</p>
      <div class="botones"><button type="button" class="boton cristal" data-accion="recargar">${icono('recargar')}Recargar ahora</button></div>
      <details class="plegable-simple" data-plegable="url"${ui.abiertos.url ? ' open' : ''}>
        <summary>${icono('derecha', 'flecha-plegable')}Cambiar la dirección de los datos (avanzado)</summary>
        <label>Dirección (déjala vacía para usar datos.json)
          <input id="url-datos" type="text" inputmode="url" autocomplete="off" spellcheck="false" value="${esc(est.url)}" placeholder="https://…">
        </label>
        <div class="botones"><button type="button" class="boton cristal" data-accion="guardar-url">Guardar dirección</button></div>
      </details>
    </section>

    <section class="panel cristal aparece" style="--i:5" aria-label="Restablecer">
      <div class="panel-cab"><h2>Restablecer</h2></div>
      <div class="botones">
        ${est.importado ? '<button type="button" class="boton cristal" data-accion="olvidar-importado">Olvidar los datos pegados</button>' : ''}
        <button type="button" class="boton cristal peligro" data-accion="borrar-cambios">${extra.sync && extra.sync.activa ? 'Borrar los cambios (en todos los dispositivos)' : 'Borrar cambios de este dispositivo'}</button>
      </div>
    </section>
    </div>`;
}
