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
  tareasParaHoy,
  resumenGastos,
  resumenHoy,
  cargaSemana,
  eventosDelDia,
  redondear,
} from './datos.js';
import { icono } from './iconos.js';
import { htmlAstaMini } from './asta.js';

export const SECCIONES = {
  instituto: { nombre: 'Instituto', lema: 'Deberes, exámenes y trabajos', rapida: 'Tarea de instituto', rapidaSub: 'Deberes, examen o trabajo' },
  personal: { nombre: 'Personal', lema: 'Tus cosas pendientes', rapida: 'Tarea personal', rapidaSub: 'Recados, citas, compras…' },
  judo: { nombre: 'Judo', lema: 'Clases y tareas de profe', rapida: 'Tarea de judo', rapidaSub: 'Preparar clases, avisos…' },
  gastos: { nombre: 'Gastos', lema: 'Presupuesto y ahorro del mes' },
};

const NOMBRE_TIPO = { deberes: 'Deberes', examen: 'Examen', trabajo: 'Trabajo' };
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

function fechaCorta(fecha) {
  return fechaLocal(fecha).toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' });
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

function htmlTarea(t, s, hoy, conSeccion = false, serie = null) {
  const meta = [];
  if (conSeccion) meta.push(`<span class="chip ${s}">${icono(s)}${SECCIONES[s].nombre}</span>`);
  if (t.fecha) {
    const atrasada = !t.hecho && diasHasta(t.fecha, hoy) < 0;
    meta.push(`<span class="fecha${atrasada ? ' atrasada' : ''}">${icono('calendario')}${esc(textoFecha(t.fecha, hoy))}</span>`);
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
  return `<li class="tarea ${s}${t.hecho ? ' hecha' : ''}">
    <button type="button" class="check" data-accion="alternar" data-id="${esc(t.id)}" aria-pressed="${t.hecho}" aria-label="${accion}: ${esc(t.titulo)}" title="${accion}">${icono('check')}</button>
    <div class="tarea-texto">
      <span class="tarea-titulo">${prioridad}${esc(t.titulo)}</span>
      ${meta.length ? `<span class="tarea-meta">${meta.join('')}</span>` : ''}
      ${t.notas ? `<span class="tarea-notas">${esc(t.notas)}</span>` : ''}
    </div>
    <button type="button" class="borrar" data-accion="borrar" data-id="${esc(t.id)}" aria-label="Borrar: ${esc(t.titulo)}" title="Borrar">${icono('cerrar')}</button>
  </li>`;
}

/** series: { apartado: Map id → { desde, hasta } } de seriesDiarias, para el aviso «Cada día…». */
function listaTareas(tareas, s, hoy, conSeccion = false, series = {}) {
  return `<ul class="lista">${tareas
    .map((t) => {
      const sec = conSeccion ? t.seccion : s;
      return htmlTarea(t, sec, hoy, conSeccion, series[sec]?.get(t.id));
    })
    .join('')}</ul>`;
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
        <label>Fecha<input type="date" name="fecha"></label>
        <label>Prioridad<select name="prioridad"><option value="alta">Alta</option><option value="media" selected>Media</option><option value="baja">Baja</option></select></label>
      </div>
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

function hero(est, hoy) {
  const r = resumenHoy(est.vista, hoy);
  const pendientes = r.paraHoy + r.atrasadas;
  const adjetivo = pendientes === 0 ? 'tranquilo' : pendientes <= 3 ? 'ligero' : 'intenso';
  const clasesHoy = est.vista.judo.clases.filter((c) => indiceDia(c.dia) === diaSemana(hoy)).length;
  const diaNombre = capital(fechaLocal(hoy).toLocaleDateString('es-ES', { weekday: 'long' }));
  const etiqueta = `${diaNombre} · ${clasesHoy ? plural(clasesHoy, 'clase de judo', 'clases de judo') : 'sin clases de judo'}`;
  const mensaje =
    est.vista.mensaje_del_dia ||
    (r.total ? `Llevas hecho el ${r.pct} % de lo que tocaba hasta hoy.` : 'No tienes nada con fecha para hoy. Buen momento para adelantar.');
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
        <div><strong data-contar="${r.paraHoy}">${r.paraHoy}</strong><span>para hoy</span></div>
        <div><strong data-contar="${r.atrasadas}">${r.atrasadas}</strong><span>${r.atrasadas === 1 ? 'atrasada' : 'atrasadas'}</span></div>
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
      <div class="anillo-centro" role="img" aria-label="${r.pct} % de lo que tocaba hasta hoy está hecho">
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
  const visibles = eventos.slice(0, 4);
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
          (e) => `<li class="evento ${e.seccion}${e.hecho ? ' hecho' : ''}">
            <span class="evento-hora">${e.hora ? esc(e.hora) : icono(e.seccion)}</span>
            <span class="evento-barra"></span>
            <span class="evento-texto"><strong>${esc(e.titulo)}</strong><span>${e.tipo === 'clase' ? `${icono('lugar')}${esc(e.sub || 'Judo')}` : esc([SECCIONES[e.seccion].nombre, e.sub].filter(Boolean).join(' · '))}</span></span>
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
  let sub = r.proxima ? `${esc(r.proxima.titulo)} · ${esc(textoFecha(r.proxima.fecha, hoy).toLowerCase())}` : 'Nada con fecha';
  if (s === 'judo') {
    const hoyIdx = diaSemana(hoy);
    const clases = est.vista.judo.clases.filter((c) => indiceDia(c.dia) === hoyIdx).sort((a, b) => a.hora.localeCompare(b.hora));
    if (clases.length) sub = `Clase hoy: ${esc(clases.map((c) => c.hora || c.grupo).join(', '))}`;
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
  const r = resumenGastos(est.vista.gastos);
  let cuerpo;
  if (!r.hayDatos) {
    cuerpo = `<span class="mini-cab"><span class="mini-icono">${icono('gastos')}</span></span>
      <strong class="mini-numero">—</strong>
      <span class="mini-titulo">Gastos · sin datos todavía</span>`;
  } else {
    const pct = r.objetivo > 0 ? porcentaje(r.previsto, r.objetivo) : 100;
    const pastilla =
      r.objetivo <= 0
        ? ''
        : r.faltan > 0
          ? `<span class="pastilla blanca">${icono('tijeras')}Recorta ${euros(r.faltan)}</span>`
          : `<span class="pastilla blanca">${icono('check')}En objetivo</span>`;
    cuerpo = `<span class="mini-cab"><span class="mini-icono">${icono('gastos')}</span>${pastilla}</span>
      <strong class="mini-numero" data-contar="${r.previsto}" data-formato="euros">${euros(r.previsto)}</strong>
      <span class="mini-titulo">Ahorro previsto${r.objetivo > 0 ? ` · objetivo ${euros(r.objetivo)}` : ''}</span>
      <span class="medidor blanco" role="img" aria-label="Ahorro previsto: ${pct} % del objetivo"><span style="width:${pct}%"></span></span>`;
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
  const paraHoy = tareasParaHoy(est.vista, hoy);
  const series = Object.fromEntries(SECCIONES_TAREAS.map((s) => [s, seriesDiarias(est.vista[s].tareas)]));
  return `${cabeceraPagina(saludo, sub, acciones)}
    ${bannerEjemplo(est)}
    ${bannerCarga(est)}
    <div class="rejilla-hall">
      ${hero(est, hoy)}
      ${calendario(est, ui, hoy)}
      ${SECCIONES_TAREAS.map((s, i) => widgetSeccion(est, s, hoy, 3 + i)).join('')}
      ${widgetGastos(est, 6)}
      ${accionesRapidas(7)}
      <section class="panel cristal para-hoy aparece" style="--i:8" id="para-hoy" tabindex="-1" aria-label="Para hoy">
        <div class="panel-cab"><h2>Para hoy</h2><span class="contador">${paraHoy.length}</span></div>
        ${paraHoy.length ? listaTareas(paraHoy, '', hoy, true, series) : '<p class="vacio">Nada pendiente para hoy</p>'}
      </section>
    </div>`;
}

/* ---------- apartados de tareas: instituto, personal, judo ---------- */

function htmlClases(clases, hoy) {
  if (!clases.length) return '<p class="vacio">Aún no hay clases en el horario.</p>';
  const hoyIdx = diaSemana(hoy);
  const ordenadas = [...clases].sort((a, b) => {
    const ia = indiceDia(a.dia);
    const ib = indiceDia(b.dia);
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.hora.localeCompare(b.hora);
  });
  return `<ul class="lista clases">${ordenadas
    .map((c) => {
      const esHoy = indiceDia(c.dia) === hoyIdx;
      return `<li class="clase${esHoy ? ' hoy' : ''}">
        <span class="clase-dia">${esc(capital(c.dia) || '—')}</span>
        <span class="clase-hora">${esc(c.hora || '—')}</span>
        <span class="clase-grupo"><strong>${esc(c.grupo || 'Clase')}</strong>${c.lugar ? `<span>${icono('lugar')}${esc(c.lugar)}</span>` : ''}</span>
        ${esHoy ? '<span class="pastilla roja">Hoy</span>' : ''}
      </li>`;
    })
    .join('')}</ul>`;
}

export function vistaSeccion(est, s, ui) {
  const hoy = hoyISO();
  const info = SECCIONES[s];
  const tareas = est.vista[s].tareas;
  const g = agruparTareas(tareas, hoy);
  // Las repeticiones futuras de una serie diaria no se enseñan ni se cuentan aquí.
  const pendientes = g.atrasadas.length + g.hoy.length + g.proximas.length + g.sinFecha.length;
  const series = { [s]: seriesDiarias(tareas) };
  const acciones = `<button type="button" class="boton oscuro solo-escritorio" data-accion="anadir-rapido" data-seccion="${s}">${icono('mas')}Nueva tarea</button>`;
  let html = cabeceraPagina(info.nombre, `${esc(info.lema)} · ${plural(pendientes, 'pendiente', 'pendientes')}`, acciones);
  html += bannerEjemplo(est);
  html += '<div class="columna">';
  let i = 1;
  if (s === 'judo') {
    html += `<section class="panel cristal aparece" style="--i:${i++}" aria-label="Horario de clases">
      <div class="panel-cab"><h2>Horario de clases</h2><span class="contador">${est.vista.judo.clases.length}</span></div>
      ${htmlClases(est.vista.judo.clases, hoy)}
    </section>`;
  }
  html += formAnadir(s, est, ui, i++);
  const grupos = [
    ['atrasadas', 'Atrasadas'],
    ['hoy', 'Hoy'],
    ['proximas', 'Próximos días'],
    ['sinFecha', 'Sin fecha'],
  ];
  let hayPendientes = false;
  for (const [clave, titulo] of grupos) {
    if (!g[clave].length) continue;
    hayPendientes = true;
    html += `<section class="panel cristal grupo-${clave} aparece" style="--i:${i++}" aria-label="${titulo}">
      <div class="panel-cab"><h2>${titulo}</h2><span class="contador">${g[clave].length}</span></div>
      ${listaTareas(g[clave], s, hoy, false, series)}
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
      ${listaTareas(g.repeticiones, s, hoy)}
    </details>`;
  }
  if (g.hechas.length) {
    const abierto = ui.abiertos[`hechas-${s}`] ? ' open' : '';
    html += `<details class="panel cristal plegable aparece" style="--i:${i++}" data-plegable="hechas-${s}"${abierto}>
      <summary><span>Hechas</span><span class="contador">${g.hechas.length}</span>${icono('derecha', 'flecha-plegable')}</summary>
      ${listaTareas(g.hechas, s, hoy)}
    </details>`;
  }
  return `${html}</div>`;
}

/* ---------- gastos ---------- */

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

export function vistaGastos(est) {
  const g = est.vista.gastos;
  const r = resumenGastos(g);
  const mes = g.mes ? capital(textoMes(g.mes)) : 'Este mes';
  let html = cabeceraPagina('Gastos', esc(mes));
  html += bannerEjemplo(est);
  if (!r.hayDatos) {
    return `${html}<section class="panel cristal aparece" style="--i:1"><p class="vacio">Aún no hay datos de gastos. La IA los pondrá en el apartado "gastos" de los datos.</p></section>`;
  }
  const explicacion = r.calculadoPorIA ? 'Calculado por la IA.' : 'Ingresos menos lo presupuestado (o lo gastado, si ya te has pasado).';
  const pct = r.objetivo > 0 ? porcentaje(r.previsto, r.objetivo) : 100;
  const cumple = r.faltan <= 0;
  let estadoObjetivo;
  if (r.objetivo <= 0) estadoObjetivo = 'No hay objetivo de ahorro definido.';
  else if (cumple) estadoObjetivo = `Llegas al objetivo y te sobran ${euros(-r.faltan)}.`;
  else estadoObjetivo = `Te faltan <strong>${euros(r.faltan)}</strong> para el objetivo.`;
  const conRecortes =
    !cumple && r.objetivo > 0 && r.recortes > 0
      ? `<p>Con los recortes sugeridos llegarías a <strong>${euros(r.conRecortes)}</strong>${r.conRecortes >= r.objetivo ? '&nbsp;✓' : ''}.</p>`
      : '';

  html += `<div class="rejilla-gastos">
    <section class="hero rojo objetivo aparece" style="--i:1" aria-label="Objetivo de ahorro">
      <div class="hero-cuerpo">
      <div class="hero-texto">
        <span class="etiqueta-hero"><span class="punto-vivo"></span>${r.objetivo > 0 ? `Objetivo de ahorro · ${euros(r.objetivo)}` : 'Ahorro del mes'}</span>
        <h2 class="hero-titulo"><span data-contar="${r.previsto}" data-formato="euros">${euros(r.previsto)}</span> <em>previstos</em></h2>
        <p class="hero-parrafo">${estadoObjetivo}</p>
        ${conRecortes ? `<div class="hero-parrafo">${conRecortes}</div>` : ''}
        <p class="hero-nota">${esc(explicacion)}</p>
      </div>
      ${
        r.objetivo > 0
          ? `<div class="hero-anillo pequeno">${anillo(pct, 'mediano')}<div class="anillo-centro" role="img" aria-label="Ahorro previsto: ${pct} % del objetivo"><strong><span data-contar="${pct}">${pct}</span>%</strong><span>del objetivo</span></div></div>`
          : ''
      }
      </div>
    </section>
    <div class="cifras aparece" style="--i:2">
      <div class="cifra cristal"><span>${icono('bandeja')}Ingresos</span><strong data-contar="${r.ingresos}" data-formato="euros">${euros(r.ingresos)}</strong></div>
      <div class="cifra cristal"><span>${icono('gastos')}Gastado</span><strong data-contar="${r.gastado}" data-formato="euros">${euros(r.gastado)}</strong></div>
      <div class="cifra cristal"><span>${icono('objetivo')}Presupuesto</span><strong data-contar="${r.presupuesto}" data-formato="euros">${euros(r.presupuesto)}</strong></div>
    </div>`;

  if (g.recortes.length) {
    html += `<section class="panel cristal recortes aparece" style="--i:3" aria-label="Recortes sugeridos">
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
  if (g.categorias.length) {
    html += `<section class="panel cristal categorias aparece" style="--i:4" aria-label="Por categoría">
      <div class="panel-cab"><h2>Por categoría</h2><span class="contador">${g.categorias.length}</span></div>
      <ul class="lista">${g.categorias.map(htmlCategoria).join('')}</ul>
    </section>`;
  }
  if (g.resumen) {
    html += `<section class="panel cristal resumen aparece" style="--i:5" aria-label="Resumen de la IA">
      <div class="panel-cab"><h2>${icono('chispa')}Resumen de la IA</h2></div>
      <p class="resumen-texto">${esc(g.resumen)}</p>
    </section>`;
  }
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
        <dt>Cambios en este dispositivo</dt><dd>${plural(c.hechos, 'marcada', 'marcadas')} · ${plural(c.anadidas, 'añadida', 'añadidas')} · ${plural(c.borradas, 'borrada', 'borradas')}</dd>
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
