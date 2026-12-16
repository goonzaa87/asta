// Captura rápida: un botón fijo (+) que abre un formulario corto para apuntar en segundos una tarea,
// un recordatorio, un gasto o un ingreso, con su fecha. Cada cosa va a su sitio:
//   - tarea y recordatorio → la lista de tareas del apartado elegido (Personal por defecto), con su fecha;
//   - gasto e ingreso → Gastos (movimientos), y el total se recalcula solo.
// Se guarda como el resto de cambios del dispositivo, así que también se sincroniza.

import { hoyISO, sumarDias, dineroTotal, SECCIONES_TAREAS } from './datos.js';
import { esc, euros, fechaCorta, SECCIONES } from './vistas.js';
import { icono } from './iconos.js';

const TIPOS = [
  { id: 'tarea', texto: 'Tarea', ic: 'check', pista: 'Ej.: Estudiar el tema 4' },
  { id: 'recordatorio', texto: 'Recordatorio', ic: 'campana', pista: 'Ej.: Llevar el kimono' },
  { id: 'gasto', texto: 'Gasto', ic: 'gastos', pista: 'Ej.: Café con Dani' },
  { id: 'ingreso', texto: 'Ingreso', ic: 'bandeja', pista: 'Ej.: Paga del cole' },
];
const CLAVE_TIPO = 'asta.capturaTipo'; // solo recuerda el último tipo usado en este dispositivo
const esDinero = (tipo) => tipo === 'gasto' || tipo === 'ingreso';

function ultimoTipo() {
  try {
    const t = localStorage.getItem(CLAVE_TIPO);
    return TIPOS.some((x) => x.id === t) ? t : 'tarea';
  } catch {
    return 'tarea';
  }
}

function plantilla(categorias, hoy, tipo) {
  const radios = TIPOS.map(
    (t) => `<label class="segmento-opcion">
      <input type="radio" name="tipo" value="${t.id}"${t.id === tipo ? ' checked' : ''}>
      <span>${icono(t.ic)}${t.texto}</span>
    </label>`,
  ).join('');
  const secciones = SECCIONES_TAREAS.map((s) => `<option value="${s}"${s === 'personal' ? ' selected' : ''}>${esc(SECCIONES[s].nombre)}</option>`).join('');
  const porDefecto = categorias.includes('Otros gastos') ? 'Otros gastos' : '';
  const cats = [...categorias.map((c) => `<option value="${esc(c)}"${c === porDefecto ? ' selected' : ''}>${esc(c)}</option>`), `<option value=""${porDefecto ? '' : ' selected'}>Sin categoría</option>`].join('');
  return `<form class="captura-panel" data-form="captura" data-tipo="${tipo}" novalidate>
    <div class="captura-cab">
      <h2 id="captura-titulo">${icono('chispa')}Apuntar rápido</h2>
      <button type="button" class="boton-icono" data-cerrar-captura aria-label="Cerrar" title="Cerrar">${icono('cerrar')}</button>
    </div>
    <fieldset class="segmento captura-tipos">
      <legend class="oculto-visual">¿Qué quieres apuntar?</legend>
      ${radios}
    </fieldset>
    <label><span class="captura-etiqueta" data-etiqueta-texto>¿Qué?</span><input name="texto" maxlength="200" autocomplete="off" enterkeyhint="done" placeholder=""></label>
    <label class="solo-dinero">Importe (€)<input name="cantidad" type="text" inputmode="decimal" autocomplete="off" enterkeyhint="done" placeholder="0,00"></label>
    <div class="captura-fecha">
      <label>Fecha<input name="fecha" type="date" value="${hoy}"></label>
      <div class="captura-dias" role="group" aria-label="Elegir día rápido">
        <button type="button" class="boton-mini" data-dia="${hoy}"><strong>Hoy</strong></button>
        <button type="button" class="boton-mini" data-dia="${sumarDias(hoy, 1)}"><strong>Mañana</strong></button>
      </div>
    </div>
    <div class="fila captura-extra">
      <label class="solo-tarea">Apartado<select name="seccion">${secciones}</select></label>
      <label class="solo-recordatorio">Hora <small>(opcional)</small><input name="hora" type="time"></label>
      <label class="solo-gasto">Categoría<select name="categoria">${cats}</select></label>
    </div>
    <p class="captura-error" role="alert" hidden></p>
    <div class="form-pie"><button type="submit" class="boton rojo">${icono('check')}Guardar</button></div>
  </form>`;
}

/**
 * @param almacen el almacén de datos (anadir, anadirMovimiento, borrar, borrarMovimiento)
 * @param avisar muestra el aviso flotante: (texto, textoAccion, accion)
 */
export function crearCaptura({ almacen, avisar }) {
  const dialogo = document.getElementById('captura');
  const boton = document.getElementById('boton-captura');
  if (!dialogo || !boton) return { abrir() {} };
  boton.innerHTML = `${icono('mas')}<span class="boton-captura-texto">Apuntar</span>`;

  const form = () => dialogo.querySelector('form');

  function ponerTipo(tipo) {
    const f = form();
    const t = TIPOS.find((x) => x.id === tipo) || TIPOS[0];
    f.dataset.tipo = t.id;
    f.elements.texto.placeholder = t.pista;
    dialogo.querySelector('[data-etiqueta-texto]').textContent = esDinero(t.id) ? 'Concepto' : t.id === 'recordatorio' ? '¿Qué hay que recordar?' : '¿Qué hay que hacer?';
    for (const r of f.querySelectorAll('input[name="tipo"]')) r.checked = r.value === t.id;
    error('');
  }

  function error(texto) {
    const p = dialogo.querySelector('.captura-error');
    if (!p) return;
    p.textContent = texto;
    p.hidden = !texto;
  }

  function abrir(tipo) {
    const hoy = hoyISO();
    const g = almacen.estado().vista.gastos;
    const categorias = [...new Set([...g.categorias.map((c) => c.nombre), ...(g.movimientos || []).map((m) => m.categoria).filter(Boolean)])];
    const t = TIPOS.some((x) => x.id === tipo) ? tipo : ultimoTipo();
    dialogo.innerHTML = plantilla(categorias, hoy, t);
    ponerTipo(t);
    if (!dialogo.open) dialogo.showModal();
    document.documentElement.classList.add('captura-abierta');
    form().elements.texto.focus();
  }

  function cerrar() {
    if (dialogo.open) dialogo.close();
  }

  function guardar() {
    const f = form();
    const tipo = f.dataset.tipo;
    const texto = f.elements.texto.value.trim();
    const fecha = f.elements.fecha.value || hoyISO();
    if (!texto) {
      error(esDinero(tipo) ? 'Escribe el concepto.' : 'Escribe qué quieres apuntar.');
      f.elements.texto.focus();
      return;
    }
    try {
      localStorage.setItem(CLAVE_TIPO, tipo);
    } catch {
      /* sin almacenamiento: no pasa nada */
    }
    if (esDinero(tipo)) {
      const r = almacen.anadirMovimiento({ tipo, nombre: texto, cantidad: f.elements.cantidad.value, fecha, categoria: f.elements.categoria.value });
      if (!r.ok) {
        error(r.error);
        f.elements.cantidad.focus();
        return;
      }
      cerrar();
      const t = dineroTotal(almacen.estado().vista.gastos);
      const signo = tipo === 'gasto' ? '−' : '+';
      const extra = t && fecha >= t.desde ? ` · Total: ${euros(t.total)}` : '';
      avisar(`${tipo === 'gasto' ? 'Gasto' : 'Ingreso'} apuntado: ${signo}${euros(r.movimiento.cantidad)}${extra}`, 'Deshacer', () => {
        almacen.borrarMovimiento(r.movimiento.id);
        avisar('Movimiento quitado');
      });
      return;
    }
    const seccion = SECCIONES_TAREAS.includes(f.elements.seccion.value) ? f.elements.seccion.value : 'personal';
    const campos = { titulo: texto, fecha, prioridad: 'media', notas: '' };
    if (tipo === 'recordatorio') {
      campos.recordatorio = true;
      if (f.elements.hora.value) campos.hora = f.elements.hora.value;
    }
    if (seccion === 'instituto') campos.tipo = 'deberes';
    const r = almacen.anadir(seccion, campos);
    if (!r.ok) {
      error(r.error);
      return;
    }
    cerrar();
    const cuando = fecha === hoyISO() ? 'hoy' : `el ${fechaCorta(fecha)}`;
    avisar(`${tipo === 'recordatorio' ? 'Recordatorio' : 'Tarea'} en ${SECCIONES[seccion].nombre}, para ${cuando}`, 'Deshacer', () => {
      almacen.borrar(r.tarea.id);
      avisar('Quitado');
    });
  }

  boton.addEventListener('click', () => abrir());
  dialogo.addEventListener('submit', (e) => {
    e.preventDefault();
    guardar();
  });
  dialogo.addEventListener('change', (e) => {
    if (e.target.name === 'tipo') {
      ponerTipo(e.target.value);
      const f = form();
      (esDinero(e.target.value) && f.elements.texto.value ? f.elements.cantidad : f.elements.texto).focus();
    }
  });
  dialogo.addEventListener('click', (e) => {
    if (e.target.closest('[data-cerrar-captura]')) {
      cerrar();
      return;
    }
    const dia = e.target.closest('[data-dia]');
    if (dia) {
      form().elements.fecha.value = dia.dataset.dia;
      return;
    }
    // Pulsar fuera del panel (en el fondo oscuro) lo cierra.
    if (e.target === dialogo) {
      const r = dialogo.getBoundingClientRect();
      const fuera = e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      if (fuera) cerrar();
    }
  });
  dialogo.addEventListener('close', () => {
    document.documentElement.classList.remove('captura-abierta');
    boton.focus({ preventScroll: true });
  });

  return { abrir, cerrar };
}
