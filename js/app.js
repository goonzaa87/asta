// Arranque de Asta: navegación entre pantallas y respuesta a los botones.

import { crearAlmacen, hoyISO } from './datos.js';
import {
  vistaHall,
  vistaSeccion,
  vistaGastos,
  vistaDatos,
  vistaLateral,
  vistaPestanas,
  SECCIONES,
  esc,
  euros,
  textoActualizado,
  fechaCorta,
} from './vistas.js';
import { crearAsistente } from './asistente.js';
import { crearSync, repoPorDefecto } from './sincronizar.js';
import { crearCaptura } from './captura.js';

const contenido = document.getElementById('contenido');
const lateral = document.getElementById('lateral');
const pestanas = document.getElementById('pestanas');
const aviso = document.getElementById('aviso');
const ZONAS = [contenido, lateral, pestanas];
const RUTAS = ['instituto', 'personal', 'judo', 'gastos', 'datos'];
const sinMovimiento = window.matchMedia('(prefers-reduced-motion: reduce)');

// Estado de la interfaz que no son datos (qué está desplegado, texto a medio pegar, semana del calendario…)
const ui = {
  abiertos: {},
  textoImportar: '',
  mensajeImportar: null,
  semana: 0,
  diaSel: null,
  enfocarAnadir: null,
  syncRepo: repoPorDefecto(),
  mensajeSync: null,
  activandoSync: false,
  pestanaGastos: 'dinero', // «dinero» o «viaje» dentro de Gastos
};

let sync = null;
let ultimoLateral = '';
// Cada cambio hecho en este dispositivo se sube (si la sincronización está activada).
const almacen = crearAlmacen(pintar, () => sync && sync.programar());
// El estado de la sincronización solo se ve en Datos y en la barra lateral.
sync = crearSync({
  almacen,
  alCambiarEstado: () => {
    if (ruta() === 'datos') {
      pintar();
      return;
    }
    const html = vistaLateral(almacen.estado(), ruta(), sync.estado());
    if (html !== ultimoLateral && !lateral.contains(document.activeElement)) {
      ultimoLateral = html;
      lateral.innerHTML = html;
    }
  },
});

function ruta() {
  let r = location.hash.replace(/^#\/?/, '');
  try {
    r = decodeURIComponent(r);
  } catch {
    r = '';
  }
  return RUTAS.includes(r) ? r : '';
}

/* ---------- mantener el foco al repintar ---------- */

function recordarFoco() {
  const el = document.activeElement;
  if (!el || el === document.body) return null;
  const zona = ZONAS.find((z) => z.contains(el));
  if (!zona) return null;
  const foco = { zona, id: el.id, accion: el.dataset.accion, dataId: el.dataset.id, href: el.getAttribute('href'), ini: null, fin: null };
  try {
    foco.ini = el.selectionStart;
    foco.fin = el.selectionEnd;
  } catch {
    /* este tipo de campo no tiene selección */
  }
  return foco;
}

function restaurarFoco(foco) {
  if (!foco) return;
  let el = null;
  if (foco.id) el = document.getElementById(foco.id);
  else if (foco.accion && foco.dataId !== undefined) {
    el = foco.zona.querySelector(`[data-accion="${foco.accion}"][data-id="${CSS.escape(foco.dataId)}"]`);
  } else if (foco.accion) el = foco.zona.querySelector(`[data-accion="${foco.accion}"]`);
  else if (foco.href) el = foco.zona.querySelector(`a[href="${CSS.escape(foco.href)}"]`);
  if (!el) return;
  // Si el elemento ha ido a parar a un desplegable cerrado (p. ej. «Repeticiones de los próximos días»),
  // el foco va a la cabecera de ese desplegable en vez de perderse.
  const cerrado = el.closest('details:not([open])');
  if (cerrado && cerrado.querySelector('summary')) el = cerrado.querySelector('summary');
  el.focus({ preventScroll: true });
  if (typeof foco.ini === 'number' && typeof el.setSelectionRange === 'function') {
    try {
      el.setSelectionRange(foco.ini, foco.fin);
    } catch {
      /* nada */
    }
  }
}

/* ---------- mantener lo que estás escribiendo al repintar ---------- */
// La pantalla se vuelve a dibujar cuando llegan cambios de otros dispositivos: lo escrito no se pierde.

function claveCampo(el) {
  if (el.id) return `#${el.id}`;
  if (el.form && el.name) return `${el.form.dataset.form || ''}:${el.form.dataset.seccion || ''}:${el.name}`;
  return '';
}

function recordarCampos() {
  const m = new Map();
  for (const el of contenido.querySelectorAll('input:not([type="file"]), select, textarea:not([readonly])')) {
    const k = claveCampo(el);
    if (k) m.set(k, el.value);
  }
  return m;
}

function restaurarCampos(m) {
  for (const el of contenido.querySelectorAll('input:not([type="file"]), select, textarea:not([readonly])')) {
    const k = claveCampo(el);
    if (k && m.has(k) && el.value !== m.get(k)) el.value = m.get(k);
  }
}

/* ---------- animaciones (solo al cambiar de pantalla) ---------- */

let finAnimacion = 0;
let temporizadorAnimacion = 0;

function empezarAnimacion() {
  if (sinMovimiento.matches) return;
  finAnimacion = performance.now() + 1000;
  clearTimeout(temporizadorAnimacion);
  temporizadorAnimacion = setTimeout(() => contenido.classList.remove('animar'), 1800);
}

/** Los números grandes suben desde 0 hasta su valor, como un contador. */
function contarNumeros() {
  const items = [...contenido.querySelectorAll('[data-contar]')]
    .map((el) => ({ el, fin: Number(el.dataset.contar), eur: el.dataset.formato === 'euros' }))
    .filter((x) => Number.isFinite(x.fin) && x.fin !== 0);
  if (!items.length) return;
  const inicio = performance.now();
  const duracion = 900;
  const paso = (t) => {
    const p = Math.min(1, (t - inicio) / duracion);
    const e = 1 - (1 - p) ** 3;
    for (const x of items) {
      if (!x.el.isConnected) continue;
      const v = p < 1 ? Math.round(x.fin * e) : x.fin;
      x.el.textContent = x.eur ? euros(v) : String(v);
    }
    if (p < 1) requestAnimationFrame(paso);
  };
  requestAnimationFrame(paso);
}

/* ---------- pintar ---------- */

let rutaPintada = null;

function pintar() {
  const r = ruta();
  const est = almacen.estado();
  const foco = recordarFoco();
  const campos = rutaPintada === r ? recordarCampos() : null;
  rutaPintada = r;
  if (r === '') contenido.innerHTML = vistaHall(est, ui);
  else if (r === 'gastos') contenido.innerHTML = vistaGastos(est, ui);
  else if (r === 'datos') {
    contenido.innerHTML = vistaDatos(est, ui, {
      cambios: almacen.contarCambios(),
      exportado: almacen.exportarTexto(),
      sync: sync ? sync.estado() : null,
    });
  } else contenido.innerHTML = vistaSeccion(est, r, ui);
  ultimoLateral = vistaLateral(est, r, sync ? sync.estado() : null);
  lateral.innerHTML = ultimoLateral;
  pestanas.innerHTML = vistaPestanas(est, r);
  if (campos) restaurarCampos(campos);
  restaurarFoco(foco);

  const animando = performance.now() < finAnimacion;
  contenido.classList.toggle('animar', animando);
  if (animando) contarNumeros();

  if (ui.enfocarAnadir && ui.enfocarAnadir === r) {
    ui.enfocarAnadir = null;
    const campo = contenido.querySelector('form[data-form="anadir"] input[name="titulo"]');
    if (campo) {
      campo.focus({ preventScroll: true });
      campo.closest('details').scrollIntoView({ block: 'center', behavior: sinMovimiento.matches ? 'auto' : 'smooth' });
    }
  }

  const nombre = r === '' ? '' : r === 'datos' ? 'Datos' : SECCIONES[r].nombre;
  document.title = nombre ? `${nombre} · Asta` : 'Asta';
}

/* ---------- avisos flotantes ---------- */

let temporizador = 0;
function ocultarAviso() {
  aviso.hidden = true;
  aviso.innerHTML = '';
}
function mostrarAviso(texto, textoAccion, accion) {
  clearTimeout(temporizador);
  aviso.innerHTML = `<span>${esc(texto)}</span>${textoAccion ? `<button type="button">${esc(textoAccion)}</button>` : ''}`;
  aviso.hidden = false;
  if (accion) {
    aviso.querySelector('button').addEventListener('click', () => {
      ocultarAviso();
      accion();
    });
  }
  temporizador = setTimeout(ocultarAviso, accion ? 6000 : 3500);
}

/* ---------- acciones ---------- */

function importar(texto) {
  const r = almacen.importarTexto(texto);
  if (r.ok) {
    ui.textoImportar = '';
    ui.mensajeImportar = r.usado
      ? { tipo: 'ok', texto: `✓ Datos importados (actualizados ${textoActualizado(r.datos.actualizado)}).`, avisos: r.avisos }
      : {
          tipo: 'advertencia',
          texto: 'Se han guardado, pero son más antiguos que los de la web, así que se siguen mostrando los de la web.',
          avisos: r.avisos,
        };
    mostrarAviso(r.usado ? 'Datos importados' : 'Datos guardados, pero son antiguos');
  } else {
    ui.mensajeImportar = { tipo: 'error', texto: r.error, avisos: [] };
  }
  pintar();
}

async function copiarTexto(texto) {
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = texto;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.append(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    ta.remove();
    return ok;
  }
}

function descargarArchivo(texto) {
  const blob = new Blob([texto], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'datos.json';
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/** Botones peligrosos: el primer toque pide confirmación y el segundo lo hace. */
function confirmarYHacer(boton, accion) {
  if (boton.dataset.confirmando === '1') {
    accion();
    return;
  }
  const original = boton.textContent;
  boton.dataset.confirmando = '1';
  boton.textContent = '¿Seguro? Pulsa otra vez';
  setTimeout(() => {
    if (boton.isConnected) {
      boton.dataset.confirmando = '';
      boton.textContent = original;
    }
  }, 4000);
}

document.addEventListener('click', async (e) => {
  const boton = e.target.closest('[data-accion]');
  if (!boton || !ZONAS.some((z) => z.contains(boton))) return;
  const { accion, id } = boton.dataset;
  switch (accion) {
    case 'alternar': {
      const hecha = almacen.alternar(id);
      if (hecha !== null) {
        mostrarAviso(hecha ? '✓ Tarea hecha' : 'Tarea pendiente otra vez', 'Deshacer', () => almacen.alternar(id));
      }
      break;
    }
    case 'borrar': {
      const t = almacen.borrar(id);
      if (t) mostrarAviso(`Borrada: ${t.titulo}`, 'Deshacer', () => almacen.deshacerBorrado());
      break;
    }
    case 'borrar-mov': {
      const m = almacen.borrarMovimiento(id);
      if (m) mostrarAviso(`Borrado: ${m.nombre}`, 'Deshacer', () => almacen.deshacerBorrado());
      break;
    }
    case 'pestana-gastos':
      if (id !== 'dinero' && id !== 'viaje') break;
      ui.pestanaGastos = id;
      pintar();
      if (boton.closest('.segmento')) {
        const activa = contenido.querySelector(`[data-accion="pestana-gastos"][data-id="${id}"]`);
        if (activa) activa.focus({ preventScroll: true });
      } else {
        // Desde la cifra «Viaje»: sube a las pestañas para ver el cambio.
        const seg = contenido.querySelector('.segmento');
        if (seg) seg.scrollIntoView({ block: 'nearest', behavior: sinMovimiento.matches ? 'auto' : 'smooth' });
      }
      break;
    case 'capturar':
      captura.abrir(boton.dataset.tipo);
      break;
    case 'borrar-triaje':
      // Desde «Atrasadas para revisar» se borra solo si lo confirmas (y aún se puede deshacer).
      confirmarYHacer(boton, () => {
        const t = almacen.borrar(id);
        if (t) mostrarAviso(`Borrada: ${t.titulo}`, 'Deshacer', () => almacen.deshacerBorrado());
      });
      break;
    case 'posponer': {
      // Cambia solo la fecha de hacer (nunca la fecha límite) y se puede deshacer.
      const r = almacen.posponer(id, boton.dataset.fecha);
      if (!r) break;
      const hoy = hoyISO();
      let texto = r.fecha === hoy ? `Para hoy: ${r.tarea.titulo}` : `Pospuesta al ${fechaCorta(r.fecha)}`;
      if (r.limite && r.fecha > r.limite) texto += ` · ojo, vence el ${fechaCorta(r.limite)}`;
      mostrarAviso(texto, 'Deshacer', () => {
        almacen.restaurarHacer(id, r.previo);
        mostrarAviso('Fecha de hacer como antes');
      });
      break;
    }
    case 'dia':
      ui.diaSel = id;
      pintar();
      break;
    case 'semana':
      ui.semana += Number(id) || 0;
      ui.diaSel = null;
      pintar();
      break;
    case 'ir-hoy': {
      const bloque = document.getElementById('para-hoy');
      if (bloque) {
        bloque.scrollIntoView({ block: 'start', behavior: sinMovimiento.matches ? 'auto' : 'smooth' });
        bloque.focus({ preventScroll: true });
      }
      break;
    }
    case 'anadir-rapido': {
      const s = boton.dataset.seccion;
      if (!SECCIONES[s] || s === 'gastos') break;
      ui.abiertos[`anadir-${s}`] = true;
      ui.enfocarAnadir = s;
      if (ruta() === s) pintar();
      else location.hash = `#/${s}`;
      break;
    }
    case 'importar': {
      const ta = document.getElementById('texto-importar');
      importar(ta ? ta.value : '');
      break;
    }
    case 'copiar': {
      const ok = await copiarTexto(almacen.exportarTexto());
      mostrarAviso(ok ? '✓ Datos copiados: pégaselos a la IA' : 'No se pudo copiar. Abre "Ver los datos" en Datos y cópialos a mano.');
      break;
    }
    case 'descargar':
      descargarArchivo(almacen.exportarTexto());
      break;
    case 'recargar':
      boton.disabled = true;
      await almacen.descargar();
      mostrarAviso(almacen.estado().carga === 'ok' ? '✓ Datos de la web recargados' : 'No se pudieron recargar los datos');
      break;
    case 'guardar-url': {
      const campo = document.getElementById('url-datos');
      const r = almacen.cambiarUrl(campo ? campo.value : '');
      if (!r.ok) {
        mostrarAviso(r.error);
        break;
      }
      await r.carga;
      mostrarAviso(almacen.estado().carga === 'ok' ? '✓ Dirección guardada y datos cargados' : 'Dirección guardada, pero no se pudieron cargar los datos');
      break;
    }
    case 'olvidar-importado':
      confirmarYHacer(boton, () => {
        ui.mensajeImportar = null;
        almacen.olvidarImportado();
        mostrarAviso('Datos pegados olvidados');
      });
      break;
    case 'borrar-cambios':
      confirmarYHacer(boton, () => {
        almacen.borrarCambios();
        mostrarAviso(sync.estado().activa ? 'Cambios borrados en todos los dispositivos' : 'Cambios de este dispositivo borrados');
      });
      break;
    case 'sync-ahora': {
      boton.disabled = true;
      const ok = await sync.sincronizar();
      mostrarAviso(ok ? '✓ Sincronizado' : sync.estado().error || 'No se pudo sincronizar');
      break;
    }
    case 'sync-desactivar':
      confirmarYHacer(boton, () => {
        sync.desactivar();
        ui.mensajeSync = null;
        mostrarAviso('Sincronización desactivada en este dispositivo');
      });
      break;
    default:
      break;
  }
});

contenido.addEventListener('submit', async (e) => {
  const formSync = e.target.closest('form[data-form="sync"]');
  if (formSync) {
    e.preventDefault();
    if (ui.activandoSync) return;
    const { repo, token } = Object.fromEntries(new FormData(formSync));
    ui.syncRepo = String(repo || '').trim();
    ui.activandoSync = true;
    ui.mensajeSync = null;
    pintar();
    const r = await sync.activar(token, repo);
    ui.activandoSync = false;
    if (r.ok) {
      ui.mensajeSync = null;
      mostrarAviso('✓ Sincronización activada');
    } else if (sync.estado().activa) {
      mostrarAviso('Activada, pero aún no se ha podido sincronizar');
    } else {
      ui.mensajeSync = { tipo: 'error', texto: r.error };
    }
    pintar();
    return;
  }
  const formViaje = e.target.closest('form[data-form="viaje"]');
  if (formViaje) {
    e.preventDefault();
    const { cantidad, fecha } = Object.fromEntries(new FormData(formViaje));
    formViaje.reset(); // antes de guardar, para que el importe no vuelva al repintar
    const r = almacen.anadirMovimiento({ tipo: 'viaje', nombre: 'Ahorro para el viaje', cantidad, fecha });
    if (r.ok) {
      mostrarAviso(`Apartado para el viaje: ${euros(r.movimiento.cantidad)}`, 'Deshacer', () => almacen.borrarMovimiento(r.movimiento.id));
    } else {
      formViaje.elements.cantidad.value = cantidad;
      formViaje.elements.fecha.value = fecha;
      mostrarAviso(r.error);
    }
    return;
  }
  const form = e.target.closest('form[data-form="anadir"]');
  if (!form) return;
  e.preventDefault();
  const campos = Object.fromEntries(new FormData(form));
  form.reset(); // para que el texto no vuelva al repintar
  const r = almacen.anadir(form.dataset.seccion, campos);
  if (r.ok) mostrarAviso(`Añadida: ${r.tarea.titulo}`);
  else mostrarAviso(r.error);
});

// Recuerda qué partes desplegables están abiertas para que no se cierren al repintar.
contenido.addEventListener(
  'toggle',
  (e) => {
    const el = e.target;
    if (el instanceof HTMLDetailsElement && el.dataset.plegable) ui.abiertos[el.dataset.plegable] = el.open;
  },
  true,
);

contenido.addEventListener('input', (e) => {
  if (e.target.id === 'texto-importar') ui.textoImportar = e.target.value;
});

contenido.addEventListener('change', async (e) => {
  if (e.target.id !== 'archivo-importar') return;
  const archivo = e.target.files && e.target.files[0];
  if (!archivo) return;
  try {
    importar(await archivo.text());
  } catch {
    ui.mensajeImportar = { tipo: 'error', texto: 'No se pudo leer el archivo.', avisos: [] };
    pintar();
  }
});

window.addEventListener('hashchange', () => {
  ocultarAviso();
  ui.mensajeImportar = null;
  ui.semana = 0;
  ui.diaSel = null;
  window.scrollTo(0, 0);
  empezarAnimacion();
  pintar();
});

// Al volver a la app tras un rato (por ejemplo, al día siguiente) se buscan datos nuevos.
// No se hace en cada cambio de app para no borrar lo que estés escribiendo.
let ultimaCarga = Date.now();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  if (Date.now() - ultimaCarga < 10 * 60 * 1000) return;
  ultimaCarga = Date.now();
  almacen.descargar();
});

// Si la app sigue abierta al cambiar de día, se repinta: «Hoy», el Top 3 y las fechas de los botones
// de posponer pasan al día nuevo (si no, «Hacer hoy» pondría la fecha de ayer).
let diaPintado = hoyISO();
setInterval(() => {
  if (hoyISO() === diaPintado) return;
  diaPintado = hoyISO();
  pintar();
}, 60 * 1000);

empezarAnimacion();
almacen.iniciar();
sync.iniciar();

// Captura rápida: botón fijo «+» para apuntar una tarea, un recordatorio, un gasto o un ingreso.
const captura = crearCaptura({ almacen, avisar: mostrarAviso });

crearAsistente({
  almacen,
  alAbrirRuta: (r) => {
    const destino = `#/${r}`;
    if (location.hash === destino || (r === '' && ruta() === '')) pintar();
    else location.hash = destino;
  },
});

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch((err) => {
      console.error('No se pudo activar el modo sin conexión:', err);
    });
  });
}
