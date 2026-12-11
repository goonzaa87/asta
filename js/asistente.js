// Panel del asistente: una "videollamada" con Asta animado y un chat para hablar con él.
// Asta entiende tus datos (cerebro.js) y lo que no sabe se lo pasa a Claude: copia tu pregunta
// con tus datos y abre claude.ai en otra pestaña. No se envía nada a ningún sitio sin que tú lo pegues.

import { htmlAsta, htmlAstaMini, ponerEstado, iniciarAsta, refrescarParpados } from './asta.js';
import { pensar, saludoInicial, textoAnadida, textoMarcada, textoParaClaude } from './cerebro.js';
import { icono } from './iconos.js';
import { esc } from './vistas.js';

const URL_CLAUDE = 'https://claude.ai/new';
const SUGERENCIAS = ['¿Qué tengo hoy?', '¿Y mañana?', '¿Cuándo es mi próximo examen?', '¿Cuándo tengo judo?', '¿Cómo voy de gastos?', '¿Por dónde empiezo?'];
const sinMovimiento = window.matchMedia('(prefers-reduced-motion: reduce)');
const escritorio = window.matchMedia('(min-width: 900px)');
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));

const PORTATIL = `<svg class="portatil" viewBox="0 0 300 124" aria-hidden="true" focusable="false">
  <defs>
    <linearGradient id="portatil-tapa" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a4d57"/><stop offset="1" stop-color="#1d1f25"/></linearGradient>
    <radialGradient id="portatil-logo"><stop offset="0" stop-color="#fff"/><stop offset=".45" stop-color="var(--asta-logo, #ff5a6b)"/><stop offset="1" stop-color="var(--asta-logo, #ff5a6b)" stop-opacity="0"/></radialGradient>
  </defs>
  <rect x="22" y="2" width="256" height="104" rx="11" fill="url(#portatil-tapa)" stroke="rgba(255,255,255,.22)" stroke-width="1.5"/>
  <rect x="30" y="8" width="240" height="2" rx="1" fill="rgba(255,255,255,.18)"/>
  <circle class="portatil-halo" cx="150" cy="54" r="26" fill="url(#portatil-logo)"/>
  <path class="portatil-estrella" d="m150 40 4.1 9.1 9.9 1.1-7.4 6.7 2.1 9.8-8.7-5-8.7 5 2.1-9.8-7.4-6.7 9.9-1.1z" fill="#fff"/>
  <path d="M2 106h296l-12 14a6 6 0 0 1-4.6 2.2H18.6A6 6 0 0 1 14 120z" fill="#2b2d35"/>
  <path d="M122 106h56l-3 4h-50z" fill="#15161b"/>
</svg>`;

function plantilla() {
  const chispas = Array.from({ length: 12 }, (_, i) => `<i style="--n:${i}"></i>`).join('');
  return `<div class="asta-panel">
    <header class="asta-escenario">
      <div class="asta-escena" aria-hidden="true">
        <div class="asta-aura"></div>
        <div class="asta-chispas">${chispas}</div>
        <div class="asta-cuerpo"><div class="asta-movimiento">${htmlAsta('asta-grande')}</div></div>
        <div class="asta-luz-pantalla"></div>
        <div class="asta-codigo"><span>&lt;/&gt;</span><span>{ }</span><span>✓</span><span>01</span></div>
        <div class="asta-portatil">${PORTATIL}</div>
        <div class="asta-bocadillo"><i></i><i></i><i></i></div>
        <div class="asta-signo">?</div>
        <div class="asta-destellos"><i></i><i></i><i></i></div>
      </div>
      <div class="asta-barra">
        <div class="asta-nombre">
          <h2 id="asistente-titulo">Asta</h2>
          <span class="asta-estado"><i></i><span class="asta-estado-texto"></span></span>
        </div>
        <button type="button" class="asta-cerrar" data-asta="cerrar" aria-label="Cerrar el asistente" title="Cerrar">${icono('cerrar')}</button>
      </div>
    </header>
    <div class="asta-chat" role="log" aria-live="polite" aria-label="Conversación con Asta"></div>
    <div class="asta-pie">
      <div class="asta-sugerencias" role="group" aria-label="Ideas para preguntar">
        ${SUGERENCIAS.map((s) => `<button type="button" class="asta-sugerencia" data-asta="sugerencia">${esc(s)}</button>`).join('')}
      </div>
      <form class="asta-form" autocomplete="off">
        <input id="asta-campo" name="pregunta" type="text" maxlength="300" enterkeyhint="send" autocomplete="off" placeholder="Escríbele a Asta…" aria-label="Escríbele a Asta">
        <button type="submit" class="asta-enviar" aria-label="Enviar" title="Enviar">${icono('enviar')}</button>
      </form>
      <a class="asta-claude" href="${URL_CLAUDE}" target="_blank" rel="noopener noreferrer" data-asta="claude">${icono('chispa')}<span>¿Algo más difícil? <strong>Pregúntaselo a Claude</strong></span>${icono('flecha')}</a>
    </div>
  </div>`;
}

/* ---------- mensajes ---------- */

function htmlLista(items) {
  return `<ul class="asta-lista">${items
    .map((it) => {
      const marca = it.id
        ? `<button type="button" class="check" data-asta="alternar" data-id="${esc(it.id)}" aria-pressed="${it.hecho}" aria-label="${it.hecho ? 'Marcar como pendiente' : 'Marcar como hecha'}: ${esc(it.titulo)}">${icono('check')}</button>`
        : `<span class="asta-item-icono">${icono(it.seccion || 'chispa')}</span>`;
      return `<li class="asta-item ${esc(it.seccion || '')}${it.hecho ? ' hecha' : ''}">
        ${marca}
        <span class="asta-item-texto"><strong>${it.alta && !it.hecho ? '<span class="prioridad" aria-hidden="true">!!!</span>' : ''}${esc(it.titulo)}</strong>${it.detalle ? `<span>${esc(it.detalle)}</span>` : ''}</span>
      </li>`;
    })
    .join('')}</ul>`;
}

function htmlBotones(botones) {
  return `<div class="asta-botones">${botones
    .map((b) => {
      if (b.accion === 'claude') {
        return `<a class="asta-boton claude" href="${URL_CLAUDE}" target="_blank" rel="noopener noreferrer" data-asta="claude">${icono('chispa')}${esc(b.texto)}</a>`;
      }
      return `<button type="button" class="asta-boton" data-asta="${esc(b.accion)}"${b.id ? ` data-id="${esc(b.id)}"` : ''}${b.ruta ? ` data-ruta="${esc(b.ruta)}"` : ''}>${esc(b.texto)}</button>`;
    })
    .join('')}</div>`;
}

export function crearAsistente({ almacen, alAbrirRuta }) {
  const dialogo = document.getElementById('asistente');
  const burbuja = document.getElementById('boton-asta');
  dialogo.innerHTML = plantilla();
  if (burbuja) burbuja.insertAdjacentHTML('afterbegin', htmlAstaMini());
  iniciarAsta();
  refrescarParpados();

  const chat = dialogo.querySelector('.asta-chat');
  const escena = dialogo.querySelector('.asta-escena');
  const form = dialogo.querySelector('.asta-form');
  const campo = dialogo.querySelector('#asta-campo');
  let ocupado = false;
  let saludado = false;
  let ultimaPregunta = '';
  let vuelta = 0; // para no volver a "reposo" si ya ha empezado otra respuesta

  const bajar = () => {
    chat.scrollTop = chat.scrollHeight;
  };

  function mensajeYo(texto) {
    chat.insertAdjacentHTML('beforeend', `<div class="asta-msg yo"><p class="asta-burbuja">${esc(texto)}</p></div>`);
    bajar();
  }

  /** Escribe el texto poco a poco, como si Asta lo estuviera tecleando. */
  function teclear(el, texto) {
    return new Promise((listo) => {
      if (sinMovimiento.matches || document.visibilityState !== 'visible') {
        el.textContent = texto;
        listo();
        return;
      }
      const total = Math.min(1500, Math.max(280, texto.length * 20));
      const inicio = performance.now();
      const paso = (t) => {
        const n = Math.min(texto.length, Math.ceil(((t - inicio) / total) * texto.length));
        el.textContent = texto.slice(0, n);
        bajar();
        if (n < texto.length) requestAnimationFrame(paso);
        else listo();
      };
      requestAnimationFrame(paso);
    });
  }

  /** Asta dice una respuesta (texto, listas y botones). */
  async function decir(resp) {
    const mio = ++vuelta;
    ponerEstado(resp.estado === 'contento' || resp.estado === 'dudando' ? resp.estado : 'hablando');
    const msg = document.createElement('div');
    msg.className = 'asta-msg asta';
    msg.innerHTML = `<span class="asta-msg-cara" aria-hidden="true">${htmlAstaMini()}</span><div class="asta-burbuja"></div>`;
    chat.append(msg);
    refrescarParpados();
    const caja = msg.querySelector('.asta-burbuja');
    for (const b of resp.bloques) {
      if (b.t === 'texto') {
        const p = document.createElement('p');
        p.innerHTML = `<span class="oculto-visual">${esc(b.v)}</span><span aria-hidden="true"></span>`;
        caja.append(p);
        await teclear(p.lastElementChild, b.v);
      } else {
        caja.insertAdjacentHTML('beforeend', b.t === 'lista' ? htmlLista(b.items) : htmlBotones(b.v));
        caja.lastElementChild.classList.add('asta-aparece');
        bajar();
        if (!sinMovimiento.matches) await dormir(120);
      }
    }
    bajar();
    await dormir(resp.estado === 'hablando' ? 500 : 1500);
    if (mio === vuelta && !ocupado) ponerEstado('reposo');
  }

  function textoError(texto) {
    return { tipo: 'respuesta', bloques: [{ t: 'texto', v: texto }], estado: 'dudando' };
  }

  /** Hace lo que el cerebro ha decidido (apuntar o marcar) y devuelve lo que Asta tiene que decir. */
  function hacer(plan) {
    if (plan.tipo === 'anadir') {
      const r = almacen.anadir(plan.seccion, plan.campos);
      return r.ok ? textoAnadida(r.tarea, plan.seccion) : textoError(`No he podido apuntarla: ${r.error}`);
    }
    if (plan.tipo === 'marcar') {
      const hecha = almacen.alternar(plan.id);
      if (hecha === null) return textoError('No encuentro esa tarea. ¿La han borrado?');
      if (!hecha) {
        almacen.alternar(plan.id);
        return textoError(`«${plan.titulo}» ya estaba hecha.`);
      }
      return textoMarcada({ id: plan.id, titulo: plan.titulo });
    }
    return plan;
  }

  async function preguntar(texto) {
    const t = String(texto || '').trim();
    if (!t || ocupado) return;
    ocupado = true;
    vuelta += 1;
    form.classList.add('ocupado');
    ultimaPregunta = t;
    mensajeYo(t);
    ponerEstado('pensando');
    await dormir(sinMovimiento.matches ? 250 : 850 + Math.random() * 650);
    let resp;
    try {
      resp = hacer(pensar(t, almacen.estado().vista));
    } catch (e) {
      console.error('Asta no ha podido pensar la respuesta:', e);
      resp = textoError('Uy, me he liado. ¿Me lo dices de otra forma?');
    }
    ocupado = false;
    form.classList.remove('ocupado');
    await decir(resp);
  }

  /* ---------- Claude ---------- */

  /** Copia en el portapapeles sin esperar (así el enlace a Claude se abre en el mismo toque). */
  function copiarYa(texto) {
    const ta = document.createElement('textarea');
    ta.value = texto;
    ta.setAttribute('readonly', '');
    ta.setAttribute('aria-hidden', 'true');
    ta.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;pointer-events:none;';
    dialogo.append(ta); // dentro del diálogo: lo de fuera no se puede seleccionar mientras está abierto
    ta.focus({ preventScroll: true });
    ta.select();
    ta.setSelectionRange(0, texto.length);
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    ta.remove();
    if (!ok && navigator.clipboard) {
      navigator.clipboard.writeText(texto).catch(() => {});
      ok = true;
    }
    return ok;
  }

  function preguntarAClaude() {
    const escrito = campo.value.trim();
    const pregunta = escrito || ultimaPregunta;
    const texto = textoParaClaude(pregunta, almacen.exportarTexto());
    const ok = copiarYa(texto);
    if (escrito) {
      campo.value = '';
      mensajeYo(escrito);
      ultimaPregunta = escrito;
    }
    const bloques = ok
      ? [
          { t: 'texto', v: '¡Hecho! Te he copiado la pregunta junto con tus datos y te abro Claude en otra pestaña.' },
          { t: 'texto', v: 'Allí solo tienes que pegarlo (mantén pulsado y «Pegar», o Ctrl+V) y enviarlo.' },
        ]
      : [{ t: 'texto', v: 'No he podido copiarlo yo solo. Copia tus datos desde «Datos → Copiar datos» y pégaselos a Claude con tu pregunta.' }];
    decir({ tipo: 'respuesta', bloques, estado: ok ? 'contento' : 'dudando' });
  }

  /* ---------- abrir y cerrar ---------- */

  let gestos = 0;
  function programarGesto() {
    clearTimeout(gestos);
    gestos = setTimeout(() => {
      if (dialogo.open && document.documentElement.dataset.asta === 'reposo' && !sinMovimiento.matches) {
        const g = ['salto', 'ladeo', 'mirada', 'brillo'][Math.floor(Math.random() * 4)];
        escena.dataset.gesto = g;
        setTimeout(() => {
          if (escena.dataset.gesto === g) delete escena.dataset.gesto;
        }, 1500);
      }
      if (dialogo.open) programarGesto();
    }, 6000 + Math.random() * 6000);
  }

  function abrir() {
    if (!dialogo.open) {
      dialogo.showModal();
      document.documentElement.classList.add('asistente-abierto');
    }
    if (escritorio.matches) campo.focus({ preventScroll: true });
    programarGesto();
    if (!saludado) {
      saludado = true;
      ocupado = true;
      ponerEstado('pensando');
      dormir(sinMovimiento.matches ? 0 : 700).then(() => {
        ocupado = false;
        decir(saludoInicial(almacen.estado().vista));
      });
    } else {
      bajar();
    }
  }

  function cerrar() {
    if (dialogo.open) dialogo.close();
  }

  dialogo.addEventListener('close', () => {
    document.documentElement.classList.remove('asistente-abierto');
    clearTimeout(gestos);
    delete escena.dataset.gesto;
    if (!ocupado) ponerEstado('reposo');
  });

  // Tocar fuera del panel lo cierra.
  dialogo.addEventListener('click', (e) => {
    if (e.target !== dialogo) return;
    const r = dialogo.getBoundingClientRect();
    const dentro = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    if (!dentro) cerrar();
  });

  dialogo.addEventListener('click', (e) => {
    const el = e.target.closest('[data-asta]');
    if (!el || !dialogo.contains(el)) return;
    const { asta: accion, id } = el.dataset;
    switch (accion) {
      case 'cerrar':
        cerrar();
        break;
      case 'sugerencia':
        preguntar(el.textContent);
        break;
      case 'claude':
        // El enlace se abre solo (es un enlace normal); aquí solo se copia el texto.
        preguntarAClaude();
        break;
      case 'alternar': {
        const hecha = almacen.alternar(id);
        if (hecha === null) break;
        el.setAttribute('aria-pressed', String(hecha));
        el.setAttribute('aria-label', `${hecha ? 'Marcar como pendiente' : 'Marcar como hecha'}: ${el.closest('.asta-item').querySelector('strong').textContent}`);
        el.closest('.asta-item').classList.toggle('hecha', hecha);
        if (hecha && !ocupado) {
          const mio = ++vuelta;
          ponerEstado('contento');
          setTimeout(() => {
            if (mio === vuelta && !ocupado) ponerEstado('reposo');
          }, 1400);
        }
        break;
      }
      case 'deshacer-anadir': {
        el.disabled = true;
        const t = almacen.borrar(id);
        decir({ tipo: 'respuesta', bloques: [{ t: 'texto', v: t ? `Vale, he quitado «${t.titulo}».` : 'Esa tarea ya no estaba.' }], estado: 'hablando' });
        break;
      }
      case 'deshacer-marcar': {
        el.disabled = true;
        const hecha = almacen.alternar(id);
        decir({
          tipo: 'respuesta',
          bloques: [{ t: 'texto', v: hecha === false ? 'Hecho: vuelve a estar pendiente.' : 'No he encontrado esa tarea.' }],
          estado: 'hablando',
        });
        break;
      }
      case 'ir':
        cerrar();
        alAbrirRuta(el.dataset.ruta || '');
        break;
      default:
        break;
    }
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const t = campo.value;
    if (!t.trim() || ocupado) return;
    campo.value = '';
    preguntar(t);
  });

  // Cualquier botón con data-abrir-asistente abre el panel (la burbuja del móvil y la barra lateral).
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-abrir-asistente]')) abrir();
  });

  return { abrir, cerrar, preguntar };
}
