// Arranque de PlanGRV: navegación entre pantallas y respuesta a los botones.

import { crearAlmacen } from './datos.js';
import { vistaHall, vistaSeccion, vistaGastos, vistaDatos, SECCIONES, esc, textoActualizado } from './vistas.js';

const contenido = document.getElementById('contenido');
const aviso = document.getElementById('aviso');
const RUTAS = ['instituto', 'personal', 'judo', 'gastos', 'datos'];

// Estado de la interfaz que no son datos (qué está desplegado, texto a medio pegar…)
const ui = { abiertos: {}, textoImportar: '', mensajeImportar: null };

const almacen = crearAlmacen(pintar);

function ruta() {
  let r = location.hash.replace(/^#\/?/, '');
  try {
    r = decodeURIComponent(r);
  } catch {
    r = '';
  }
  return RUTAS.includes(r) ? r : '';
}

function recordarFoco() {
  const el = document.activeElement;
  if (!el || el === document.body || !contenido.contains(el)) return null;
  const foco = { id: el.id, accion: el.dataset.accion, dataId: el.dataset.id, ini: null, fin: null };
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
    el = contenido.querySelector(`[data-accion="${foco.accion}"][data-id="${CSS.escape(foco.dataId)}"]`);
  }
  if (!el) return;
  el.focus({ preventScroll: true });
  if (typeof foco.ini === 'number' && typeof el.setSelectionRange === 'function') {
    try {
      el.setSelectionRange(foco.ini, foco.fin);
    } catch {
      /* nada */
    }
  }
}

function pintar() {
  const r = ruta();
  const est = almacen.estado();
  const foco = recordarFoco();
  if (r === '') contenido.innerHTML = vistaHall(est);
  else if (r === 'gastos') contenido.innerHTML = vistaGastos(est);
  else if (r === 'datos') {
    contenido.innerHTML = vistaDatos(est, ui, { cambios: almacen.contarCambios(), exportado: almacen.exportarTexto() });
  } else contenido.innerHTML = vistaSeccion(est, r, ui);
  restaurarFoco(foco);

  for (const a of document.querySelectorAll('.navegacion a')) {
    if (a.dataset.ruta === r) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
  const ajustes = document.querySelector('.boton-ajustes');
  if (r === 'datos') ajustes.setAttribute('aria-current', 'page');
  else ajustes.removeAttribute('aria-current');

  const nombre = r === '' ? '' : r === 'datos' ? 'Datos' : SECCIONES[r].nombre;
  document.title = nombre ? `${nombre} · PlanGRV` : 'PlanGRV';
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
      ? { tipo: 'ok', texto: `✔ Datos importados (actualizados ${textoActualizado(r.datos.actualizado)}).`, avisos: r.avisos }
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

contenido.addEventListener('click', async (e) => {
  const boton = e.target.closest('[data-accion]');
  if (!boton || !contenido.contains(boton)) return;
  const { accion, id } = boton.dataset;
  switch (accion) {
    case 'alternar': {
      const hecha = almacen.alternar(id);
      if (hecha !== null) {
        mostrarAviso(hecha ? '✔ Tarea hecha' : 'Tarea pendiente otra vez', 'Deshacer', () => almacen.alternar(id));
      }
      break;
    }
    case 'borrar': {
      const t = almacen.borrar(id);
      if (t) mostrarAviso(`Borrada: ${t.titulo}`, 'Deshacer', () => almacen.deshacerBorrado());
      break;
    }
    case 'importar': {
      const ta = document.getElementById('texto-importar');
      importar(ta ? ta.value : '');
      break;
    }
    case 'copiar': {
      const ok = await copiarTexto(almacen.exportarTexto());
      mostrarAviso(ok ? '✔ Datos copiados: pégaselos a la IA' : 'No se pudo copiar. Abre "Ver los datos" y cópialos a mano.');
      break;
    }
    case 'descargar':
      descargarArchivo(almacen.exportarTexto());
      break;
    case 'recargar':
      boton.disabled = true;
      await almacen.descargar();
      mostrarAviso(almacen.estado().carga === 'ok' ? '✔ Datos de la web recargados' : 'No se pudieron recargar los datos');
      break;
    case 'guardar-url': {
      const campo = document.getElementById('url-datos');
      const r = almacen.cambiarUrl(campo ? campo.value : '');
      if (!r.ok) {
        mostrarAviso(r.error);
        break;
      }
      await r.carga;
      mostrarAviso(almacen.estado().carga === 'ok' ? '✔ Dirección guardada y datos cargados' : 'Dirección guardada, pero no se pudieron cargar los datos');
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
        mostrarAviso('Cambios de este dispositivo borrados');
      });
      break;
    default:
      break;
  }
});

contenido.addEventListener('submit', (e) => {
  const form = e.target.closest('form[data-form="anadir"]');
  if (!form) return;
  e.preventDefault();
  const campos = Object.fromEntries(new FormData(form));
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
  pintar();
  window.scrollTo(0, 0);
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

almacen.iniciar();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch((err) => {
      console.error('No se pudo activar el modo sin conexión:', err);
    });
  });
}
