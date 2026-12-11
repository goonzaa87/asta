// Pantallas de PlanGRV. Cada función devuelve el HTML de una pantalla.
// Todo lo que viene de los datos pasa por esc() para que se muestre como texto.

import {
  SECCIONES_TAREAS,
  hoyISO,
  diasHasta,
  agruparTareas,
  resumenSeccion,
  tareasParaHoy,
  resumenGastos,
  redondear,
} from './datos.js';

export const SECCIONES = {
  instituto: { nombre: 'Instituto', icono: '📚', lema: 'Deberes, exámenes y trabajos' },
  personal: { nombre: 'Personal', icono: '📝', lema: 'Tus cosas pendientes' },
  judo: { nombre: 'Judo', icono: '🥋', lema: 'Clases y tareas de profe' },
  gastos: { nombre: 'Gastos', icono: '💶', lema: 'Presupuesto y ahorro del mes' },
};

const NOMBRE_TIPO = { deberes: 'Deberes', examen: 'Examen', trabajo: 'Trabajo' };
const ORDEN_DIAS = ['lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo'];

/* ---------- utilidades de formato ---------- */

const ENTIDADES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export function esc(v) {
  return String(v ?? '').replace(/[&<>"']/g, (c) => ENTIDADES[c]);
}

const capital = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
const sinTildes = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '');
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

const euros0 = new Intl.NumberFormat('es-ES', {
  style: 'currency',
  currency: 'EUR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});
const euros2 = new Intl.NumberFormat('es-ES', {
  style: 'currency',
  currency: 'EUR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
export function euros(n) {
  const r = redondear(n);
  return (Number.isInteger(r) ? euros0 : euros2).format(r);
}

function fechaCorta(fecha) {
  const [a, m, d] = fecha.split('-').map(Number);
  return new Date(a, m - 1, d).toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' });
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

function indiceDia(dia) {
  return ORDEN_DIAS.indexOf(sinTildes(dia || '').toLowerCase());
}

const porcentaje = (parte, total) => (total > 0 ? Math.max(0, Math.min(100, Math.round((parte / total) * 100))) : 0);

/* ---------- piezas comunes ---------- */

function cabecera(icono, titulo, subtitulo, clase = '') {
  return `<header class="titulo-pagina ${clase}">
    <span class="icono-grande" aria-hidden="true">${icono}</span>
    <div><h1>${esc(titulo)}</h1>${subtitulo ? `<p>${esc(subtitulo)}</p>` : ''}</div>
  </header>`;
}

function bannerEjemplo(est) {
  if (est.vista.ejemplo !== true) return '';
  return `<p class="banner">👀 Estás viendo <strong>datos de ejemplo</strong>. Cuando tengas los tuyos, pégalos en <a href="#/datos">⚙️ Datos</a>.</p>`;
}

function bannerCarga(est) {
  if (est.carga !== 'error') return '';
  if (est.origen === 'ninguno') {
    return `<p class="banner error">No se han podido cargar los datos (${esc(est.errorCarga)}). Puedes pegarlos en <a href="#/datos">⚙️ Datos</a>.</p>`;
  }
  if (est.origen === 'web') {
    return '<p class="banner">📴 Sin conexión: estás viendo la última copia guardada.</p>';
  }
  return '';
}

function htmlTarea(t, s, hoy, conSeccion = false) {
  const meta = [];
  if (conSeccion) {
    meta.push(`<span class="etiqueta ${s}">${SECCIONES[s].icono} ${SECCIONES[s].nombre}</span>`);
  }
  if (t.fecha) {
    const atrasada = !t.hecho && diasHasta(t.fecha, hoy) < 0;
    meta.push(`<span class="fecha${atrasada ? ' atrasada' : ''}">📅 ${esc(textoFecha(t.fecha, hoy))}</span>`);
  }
  if (t.asignatura) meta.push(`<span>${esc(t.asignatura)}</span>`);
  if (t.tipo) meta.push(`<span class="tipo tipo-${esc(t.tipo)}">${esc(NOMBRE_TIPO[t.tipo] || capital(t.tipo))}</span>`);
  if (t.prioridad === 'alta' && !t.hecho) meta.push('<span class="alta">❗ Prioridad alta</span>');
  const accion = t.hecho ? 'Marcar como pendiente' : 'Marcar como hecha';
  return `<li class="tarea prioridad-${t.prioridad}${t.hecho ? ' hecha' : ''}">
    <button type="button" class="check" data-accion="alternar" data-id="${esc(t.id)}" aria-pressed="${t.hecho}" aria-label="${accion}: ${esc(t.titulo)}" title="${accion}"></button>
    <div class="tarea-texto">
      <span class="tarea-titulo">${esc(t.titulo)}</span>
      ${meta.length ? `<span class="tarea-meta">${meta.join('')}</span>` : ''}
      ${t.notas ? `<span class="tarea-notas">${esc(t.notas)}</span>` : ''}
    </div>
    <button type="button" class="borrar" data-accion="borrar" data-id="${esc(t.id)}" aria-label="Borrar: ${esc(t.titulo)}" title="Borrar">×</button>
  </li>`;
}

function listaTareas(tareas, s, hoy, conSeccion = false) {
  return `<ul class="lista">${tareas.map((t) => htmlTarea(t, conSeccion ? t.seccion : s, hoy, conSeccion)).join('')}</ul>`;
}

function formAnadir(s, est, ui) {
  const abierto = ui.abiertos[`anadir-${s}`] ? ' open' : '';
  let extra = '';
  if (s === 'instituto') {
    const asignaturas = [...new Set(est.vista.instituto.tareas.map((t) => t.asignatura).filter(Boolean))].sort((a, b) =>
      a.localeCompare(b, 'es'),
    );
    extra = `<div class="fila">
      <label>Asignatura<input name="asignatura" maxlength="60" autocomplete="off" list="lista-asignaturas"></label>
      <label>Tipo<select name="tipo">
        <option value="deberes">Deberes</option><option value="examen">Examen</option><option value="trabajo">Trabajo</option>
      </select></label>
    </div>
    <datalist id="lista-asignaturas">${asignaturas.map((a) => `<option value="${esc(a)}"></option>`).join('')}</datalist>`;
  }
  return `<details class="anadir" data-plegable="anadir-${s}"${abierto}>
    <summary>＋ Añadir tarea</summary>
    <form class="formulario" data-form="anadir" data-seccion="${s}">
      <label>Tarea<input name="titulo" required maxlength="200" autocomplete="off" placeholder="¿Qué hay que hacer?"></label>
      ${extra}
      <div class="fila">
        <label>Fecha<input type="date" name="fecha"></label>
        <label>Prioridad<select name="prioridad">
          <option value="alta">Alta</option><option value="media" selected>Media</option><option value="baja">Baja</option>
        </select></label>
      </div>
      <label>Notas<input name="notas" maxlength="300" autocomplete="off" placeholder="Opcional"></label>
      <button type="submit" class="boton primario">Añadir</button>
    </form>
  </details>`;
}

/* ---------- hall (inicio) ---------- */

function tarjetaSeccion(est, s, hoy) {
  const r = resumenSeccion(est.vista[s].tareas, hoy);
  const info = SECCIONES[s];
  const extra = [];
  if (r.atrasadas) extra.push(`<span class="atrasada">${plural(r.atrasadas, 'atrasada', 'atrasadas')}</span>`);
  if (r.paraHoy) extra.push(`<span>${r.paraHoy} para hoy</span>`);
  if (s === 'judo') {
    const hoyIdx = (new Date().getDay() + 6) % 7;
    const clasesHoy = est.vista.judo.clases
      .filter((c) => indiceDia(c.dia) === hoyIdx)
      .sort((a, b) => a.hora.localeCompare(b.hora));
    if (clasesHoy.length) extra.push(`<span>🥋 Clase hoy: ${esc(clasesHoy.map((c) => c.hora || c.grupo).join(', '))}</span>`);
  }
  const proxima = r.proxima
    ? `<span class="tarjeta-proxima">Próxima: ${esc(r.proxima.titulo)} <span class="suave">(${esc(textoFecha(r.proxima.fecha, hoy).toLowerCase())})</span></span>`
    : '';
  return `<a class="tarjeta-seccion ${s}" href="#/${s}">
    <span class="tarjeta-cab"><span class="tarjeta-icono" aria-hidden="true">${info.icono}</span><span class="tarjeta-nombre">${info.nombre}</span></span>
    <span class="tarjeta-dato"><strong class="numero">${r.pendientes}</strong> ${r.pendientes === 1 ? 'pendiente' : 'pendientes'}</span>
    ${extra.length ? `<span class="tarjeta-extra">${extra.join('')}</span>` : ''}
    ${proxima}
  </a>`;
}

function tarjetaGastos(est) {
  const r = resumenGastos(est.vista.gastos);
  let cuerpo;
  if (!r.hayDatos) {
    cuerpo = '<span class="tarjeta-extra"><span>Sin datos todavía</span></span>';
  } else if (r.objetivo > 0) {
    const pct = porcentaje(r.previsto, r.objetivo);
    cuerpo = `<span class="tarjeta-etiqueta">Ahorro previsto</span>
      <span class="tarjeta-dato"><strong class="numero">${euros(r.previsto)}</strong> de ${euros(r.objetivo)}</span>
      <span class="medidor" role="img" aria-label="Ahorro previsto: ${pct} % del objetivo"><span style="width:${pct}%"></span></span>
      <span class="tarjeta-extra">${
        r.faltan > 0 ? `<span class="atrasada">✂️ Recorta ${euros(r.faltan)}</span>` : '<span class="bien">✔ Objetivo cumplido</span>'
      }</span>`;
  } else {
    cuerpo = `<span class="tarjeta-etiqueta">Ahorro previsto</span>
      <span class="tarjeta-dato"><strong class="numero">${euros(r.previsto)}</strong></span>
      <span class="tarjeta-extra"><span>Sin objetivo de ahorro</span></span>`;
  }
  return `<a class="tarjeta-seccion gastos" href="#/gastos">
    <span class="tarjeta-cab"><span class="tarjeta-icono" aria-hidden="true">${SECCIONES.gastos.icono}</span><span class="tarjeta-nombre">Gastos</span></span>
    ${cuerpo}
  </a>`;
}

export function vistaHall(est) {
  const hoy = hoyISO();
  const ahora = new Date();
  const h = ahora.getHours();
  const saludo = h < 6 ? 'Buenas noches' : h < 14 ? 'Buenos días' : h < 21 ? 'Buenas tardes' : 'Buenas noches';
  const fechaLarga = capital(ahora.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }));
  let estadoDatos;
  if (est.origen === 'ninguno') {
    estadoDatos = est.carga === 'cargando' ? 'Cargando datos…' : 'Todavía no hay datos';
  } else {
    estadoDatos = `Datos actualizados ${textoActualizado(est.vista.actualizado)}`;
  }
  const paraHoy = tareasParaHoy(est.vista, hoy);
  return `
    <section class="saludo">
      <h1>${saludo} 👋</h1>
      <p class="fecha-larga">${esc(fechaLarga)}</p>
      <p class="estado-datos">${esc(estadoDatos)}</p>
    </section>
    ${bannerEjemplo(est)}
    ${bannerCarga(est)}
    ${est.vista.mensaje_del_dia ? `<p class="mensaje-dia">💬 ${esc(est.vista.mensaje_del_dia)}</p>` : ''}
    <nav class="tarjetas" aria-label="Apartados">
      ${SECCIONES_TAREAS.map((s) => tarjetaSeccion(est, s, hoy)).join('')}
      ${tarjetaGastos(est)}
    </nav>
    <section class="grupo">
      <h2>Para hoy <span class="contador">${paraHoy.length}</span></h2>
      ${paraHoy.length ? listaTareas(paraHoy, '', hoy, true) : '<p class="vacio">Nada pendiente para hoy 🎉</p>'}
    </section>`;
}

/* ---------- apartados de tareas: instituto, personal, judo ---------- */

function htmlClases(clases) {
  const hoyIdx = (new Date().getDay() + 6) % 7;
  if (!clases.length) return '<p class="vacio">Aún no hay clases en el horario.</p>';
  const ordenadas = [...clases].sort((a, b) => {
    const ia = indiceDia(a.dia);
    const ib = indiceDia(b.dia);
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.hora.localeCompare(b.hora);
  });
  return `<ul class="clases">${ordenadas
    .map((c) => {
      const esHoy = indiceDia(c.dia) === hoyIdx;
      const grupo = [c.grupo, c.lugar].filter(Boolean).join(' · ');
      return `<li class="clase${esHoy ? ' hoy' : ''}">
        <span class="clase-dia">${esc(capital(c.dia) || '—')}</span>
        <span class="clase-hora">${esc(c.hora || '—')}</span>
        <span class="clase-grupo">${esc(grupo)}</span>
        ${esHoy ? '<span class="pastilla">Hoy</span>' : ''}
      </li>`;
    })
    .join('')}</ul>`;
}

export function vistaSeccion(est, s, ui) {
  const hoy = hoyISO();
  const info = SECCIONES[s];
  const tareas = est.vista[s].tareas;
  const g = agruparTareas(tareas, hoy);
  const pendientes = tareas.length - g.hechas.length;
  let html = cabecera(info.icono, info.nombre, `${info.lema} · ${plural(pendientes, 'pendiente', 'pendientes')}`, s);
  html += bannerEjemplo(est);
  if (s === 'judo') {
    html += `<section class="grupo"><h2>Horario de clases</h2>${htmlClases(est.vista.judo.clases)}</section>`;
    html += '<h2 class="titulo-bloque">Tareas</h2>';
  }
  html += formAnadir(s, est, ui);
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
    html += `<section class="grupo grupo-${clave}">
      <h2>${titulo} <span class="contador">${g[clave].length}</span></h2>
      ${listaTareas(g[clave], s, hoy)}
    </section>`;
  }
  if (!hayPendientes) {
    html += `<p class="vacio">${g.hechas.length ? '¡Todo hecho! 🎉' : 'No hay tareas todavía.'}</p>`;
  }
  if (g.hechas.length) {
    const abierto = ui.abiertos[`hechas-${s}`] ? ' open' : '';
    html += `<details class="grupo plegable" data-plegable="hechas-${s}"${abierto}>
      <summary>Hechas <span class="contador">${g.hechas.length}</span></summary>
      ${listaTareas(g.hechas, s, hoy)}
    </details>`;
  }
  return html;
}

/* ---------- gastos ---------- */

function htmlCategoria(c) {
  const pct = c.presupuesto > 0 ? porcentaje(c.gastado, c.presupuesto) : c.gastado > 0 ? 100 : 0;
  let estado = 'estado-normal';
  let nota = `Quedan ${euros(c.presupuesto - c.gastado)}`;
  if (c.gastado > c.presupuesto) {
    estado = 'estado-pasado';
    nota = `⛔ Te has pasado ${euros(c.gastado - c.presupuesto)}`;
  } else if (c.presupuesto > 0 && c.gastado === c.presupuesto) {
    estado = 'estado-cerca';
    nota = '⚠️ Presupuesto agotado';
  } else if (c.presupuesto > 0 && c.gastado / c.presupuesto >= 0.85) {
    estado = 'estado-cerca';
    nota = `⚠️ Cerca del límite · quedan ${euros(c.presupuesto - c.gastado)}`;
  }
  return `<li class="categoria ${estado}">
    <div class="categoria-cab"><span class="categoria-nombre">${esc(c.nombre)}</span><span>${euros(c.gastado)} de ${euros(c.presupuesto)}</span></div>
    <span class="medidor" role="img" aria-label="${esc(c.nombre)}: gastado ${pct} % del presupuesto" title="${esc(c.nombre)}: ${euros(c.gastado)} de ${euros(c.presupuesto)} (${pct} %)"><span style="width:${pct}%"></span></span>
    <span class="categoria-nota">${nota}</span>
  </li>`;
}

export function vistaGastos(est) {
  const g = est.vista.gastos;
  const r = resumenGastos(g);
  const mes = g.mes ? capital(textoMes(g.mes)) : 'Este mes';
  let html = cabecera(SECCIONES.gastos.icono, 'Gastos', mes, 'gastos');
  html += bannerEjemplo(est);
  if (!r.hayDatos) {
    return `${html}<p class="vacio">Aún no hay datos de gastos. La IA los pondrá en el apartado "gastos" de los datos.</p>`;
  }
  html += `<div class="cifras">
    <div class="cifra"><span>Ingresos</span><strong>${euros(r.ingresos)}</strong></div>
    <div class="cifra"><span>Gastado</span><strong>${euros(r.gastado)}</strong></div>
    <div class="cifra"><span>Presupuesto</span><strong>${euros(r.presupuesto)}</strong></div>
  </div>`;

  const explicacion = r.calculadoPorIA
    ? 'Calculado por la IA.'
    : 'Ingresos menos lo presupuestado (o lo gastado, si ya te has pasado).';
  if (r.objetivo > 0) {
    const pct = porcentaje(r.previsto, r.objetivo);
    const cumple = r.faltan <= 0;
    html += `<section class="objetivo ${cumple ? 'cumple' : 'falta'}">
      <h2>Objetivo de ahorro: ${euros(r.objetivo)}</h2>
      <span class="medidor grande" role="img" aria-label="Ahorro previsto: ${pct} % del objetivo" title="Ahorro previsto: ${euros(r.previsto)} de ${euros(r.objetivo)} (${pct} %)"><span style="width:${pct}%"></span></span>
      <p class="objetivo-cifra">Ahorro previsto: <strong>${euros(r.previsto)}</strong></p>
      <p class="objetivo-estado">${
        cumple ? `✔ Llegas al objetivo y te sobran ${euros(-r.faltan)}.` : `✂️ Te faltan <strong>${euros(r.faltan)}</strong> para el objetivo.`
      }</p>
      ${
        !cumple && r.recortes > 0
          ? `<p>Con los recortes sugeridos llegarías a <strong>${euros(r.conRecortes)}</strong>${r.conRecortes >= r.objetivo ? '&nbsp;✔' : ''}.</p>`
          : ''
      }
      <p class="suave pequeno">${esc(explicacion)}</p>
    </section>`;
  } else {
    html += `<section class="objetivo">
      <h2>Ahorro previsto: ${euros(r.previsto)}</h2>
      <p class="suave pequeno">No hay objetivo de ahorro definido. ${esc(explicacion)}</p>
    </section>`;
  }

  if (g.recortes.length) {
    html += `<section class="grupo">
      <h2>Recortes sugeridos por la IA <span class="contador">${euros(r.recortes)}</span></h2>
      <ul class="lista">${g.recortes
        .map(
          (x) => `<li class="recorte">
            <div class="recorte-cab"><strong>${esc(x.categoria || 'General')}</strong><span class="recorte-cantidad">−${euros(x.cantidad)}</span></div>
            ${x.consejo ? `<p>${esc(x.consejo)}</p>` : ''}
          </li>`,
        )
        .join('')}</ul>
    </section>`;
  }

  if (g.categorias.length) {
    html += `<section class="grupo">
      <h2>Por categoría</h2>
      <ul class="lista">${g.categorias.map(htmlCategoria).join('')}</ul>
    </section>`;
  }

  if (g.resumen) {
    html += `<section class="grupo"><h2>Resumen de la IA</h2><p class="resumen">${esc(g.resumen)}</p></section>`;
  }
  return html;
}

/* ---------- panel de datos ---------- */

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

  return `${cabecera('⚙️', 'Datos', 'Actualiza tus datos y pásaselos a la IA')}
    <section class="panel">
      <h2>Estado</h2>
      <dl class="estado">
        <dt>Mostrando</dt><dd>${esc(origen)}</dd>
        <dt>Actualizados</dt><dd>${esc(textoActualizado(est.vista.actualizado))}</dd>
        <dt>Cambios en este dispositivo</dt><dd>${plural(c.hechos, 'marcada', 'marcadas')} · ${plural(c.anadidas, 'añadida', 'añadidas')} · ${plural(c.borradas, 'borrada', 'borradas')}</dd>
        <dt>Archivo de la web</dt><dd>${esc(web)}</dd>
      </dl>
      ${est.errorGuardado ? '<p class="mensaje error">No se pueden guardar cambios en este dispositivo (¿navegación privada o memoria llena?).</p>' : ''}
    </section>

    <section class="panel">
      <h2>1. Pegar datos nuevos</h2>
      <p>Pega aquí el texto (JSON) que te dé la IA y pulsa <strong>Importar</strong>.</p>
      <textarea id="texto-importar" rows="7" spellcheck="false" autocapitalize="off" autocomplete="off" aria-label="Datos para importar" placeholder='{ "actualizado": "…", "instituto": { … } }'>${esc(ui.textoImportar)}</textarea>
      ${mensajeImportar(ui.mensajeImportar)}
      <div class="botones">
        <button type="button" class="boton primario" data-accion="importar">Importar</button>
        <label class="boton">Elegir archivo…<input type="file" id="archivo-importar" class="oculto-visual" accept=".json,application/json,text/plain"></label>
      </div>
    </section>

    <section class="panel">
      <h2>2. Pasar tus datos a la IA</h2>
      <p>Si has marcado, añadido o borrado tareas, copia tus datos y pégaselos a la IA para que los tenga en cuenta.</p>
      <div class="botones">
        <button type="button" class="boton primario" data-accion="copiar">Copiar datos</button>
        <button type="button" class="boton" data-accion="descargar">Descargar datos.json</button>
      </div>
      <details class="plegable" data-plegable="ver-json"${ui.abiertos['ver-json'] ? ' open' : ''}>
        <summary>Ver los datos</summary>
        <textarea id="texto-exportar" rows="10" readonly spellcheck="false" aria-label="Datos actuales">${esc(extra.exportado)}</textarea>
      </details>
    </section>

    <section class="panel">
      <h2>Datos de la web</h2>
      <p>Cada vez que se abre, la web lee también <code>${esc(est.url || 'datos.json')}</code> y se queda con los datos más recientes.</p>
      <div class="botones"><button type="button" class="boton" data-accion="recargar">Recargar ahora</button></div>
      <details class="plegable" data-plegable="url"${ui.abiertos.url ? ' open' : ''}>
        <summary>Cambiar la dirección de los datos (avanzado)</summary>
        <label>Dirección (déjala vacía para usar datos.json)
          <input id="url-datos" type="text" inputmode="url" autocomplete="off" spellcheck="false" value="${esc(est.url)}" placeholder="https://…">
        </label>
        <div class="botones"><button type="button" class="boton" data-accion="guardar-url">Guardar dirección</button></div>
      </details>
    </section>

    <section class="panel">
      <h2>Restablecer</h2>
      <div class="botones">
        ${est.importado ? '<button type="button" class="boton" data-accion="olvidar-importado">Olvidar los datos pegados</button>' : ''}
        <button type="button" class="boton peligro" data-accion="borrar-cambios">Borrar cambios de este dispositivo</button>
      </div>
    </section>`;
}
