// Sincronización entre dispositivos a través de un repositorio PRIVADO de GitHub.
//
// - En el código no hay ninguna clave: cada dispositivo guarda su propio token (que solo
//   puede tocar ese repositorio privado) en su almacenamiento local, y nunca se envía a otro sitio
//   que no sea api.github.com.
// - En el repositorio se guarda un único archivo (asta-sync.json) con los cambios de las tareas
//   (marcadas, añadidas, borradas y pospuestas), los gastos e ingresos apuntados y los últimos datos pegados.
// - Si dos dispositivos cambian cosas a la vez, se combinan tarea por tarea: gana el cambio más reciente.

import { SECCIONES_TAREAS, cambiosVacios, normalizarCambios, idsConCambios, validar, ahoraISO } from './datos.js';

export const CLAVE_SYNC = 'asta.sync';
const ARCHIVO = 'asta-sync.json';
const API = 'https://api.github.com';
const CADA = 30 * 1000; // cada cuánto se miran cambios de otros dispositivos con la web abierta
const ESPERA_SUBIDA = 1200; // se espera un poco tras un cambio por si haces varios seguidos
const REINTENTO = 8000; // si falla por la conexión o por choques con otros dispositivos, se reintenta solo
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));

/* ---------- combinar (funciones puras, se pueden probar sin navegador) ---------- */

/** JSON con las claves ordenadas, para comparar dos objetos sin que importe el orden. */
export function estable(v) {
  if (Array.isArray(v)) return `[${v.map(estable).join(',')}]`;
  if (v && typeof v === 'object') {
    return `{${Object.keys(v)
      .filter((k) => v[k] !== undefined)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${estable(v[k])}`)
      .join(',')}}`;
  }
  return JSON.stringify(v ?? null);
}

/**
 * Lo que hay guardado de una tarea o un movimiento: h = hecha o no, a = tarea añadida, m = movimiento
 * apuntado (gasto, ingreso o ahorro del viaje), b = borrado. Lo pospuesto va aparte (ver fusionarCambios).
 */
function estadoDe(c, id) {
  const e = {};
  if (Object.prototype.hasOwnProperty.call(c.hechos, id)) e.h = c.hechos[id];
  for (const s of SECCIONES_TAREAS) {
    const t = c.anadidas[s].find((x) => x.id === id);
    if (t) {
      e.a = { s, t };
      break;
    }
  }
  const m = (c.movimientos || []).find((x) => x.id === id);
  if (m) e.m = m;
  if (c.borradas.includes(id)) e.b = true;
  return e;
}

const vacio = (e) => Object.keys(e).length === 0;

/** Combina los cambios de dos dispositivos, tarea por tarea. Siempre da el mismo resultado sea cual sea el orden. */
export function fusionarCambios(a, b) {
  const ids = new Set([
    ...idsConCambios(a),
    ...idsConCambios(b),
    ...Object.keys(a.tiempos),
    ...Object.keys(b.tiempos),
    ...Object.keys(a.tiemposHacer),
    ...Object.keys(b.tiemposHacer),
  ]);
  const r = cambiosVacios();
  for (const id of ids) {
    const ta = a.tiempos[id] || 0;
    const tb = b.tiempos[id] || 0;
    const ea = estadoDe(a, id);
    const eb = estadoDe(b, id);
    let gana;
    if (ta !== tb) gana = ta > tb ? ea : eb;
    // Empate (misma hora): se prefiere lo que tiene datos y, si no, siempre el mismo de los dos.
    else if (vacio(ea) !== vacio(eb)) gana = vacio(ea) ? eb : ea;
    else gana = estable(ea) >= estable(eb) ? ea : eb;
    const t = Math.max(ta, tb);
    if (t) r.tiempos[id] = t;
    if (gana.h !== undefined) r.hechos[id] = gana.h;
    if (gana.a) r.anadidas[gana.a.s].push(gana.a.t);
    if (gana.m) r.movimientos.push(gana.m);
    if (gana.b) r.borradas.push(id);
    // Lo pospuesto (fecha de hacer) se decide aparte, con su propia hora: posponer en un dispositivo
    // no deshace lo que se marcó o borró en otro, y deshacer lo pospuesto también llega a los demás.
    const pa = Object.prototype.hasOwnProperty.call(a.hacer, id) ? a.hacer[id] : null;
    const pb = Object.prototype.hasOwnProperty.call(b.hacer, id) ? b.hacer[id] : null;
    const qa = a.tiemposHacer[id] || 0;
    const qb = b.tiemposHacer[id] || 0;
    let p;
    if (qa !== qb) p = qa > qb ? pa : pb;
    else if (!pa !== !pb) p = pa || pb;
    else p = estable(pa) >= estable(pb) ? pa : pb;
    if (p) r.hacer[id] = p;
    if (Math.max(qa, qb)) r.tiemposHacer[id] = Math.max(qa, qb);
  }
  const porId = (x, y) => (x.id < y.id ? -1 : x.id > y.id ? 1 : 0);
  for (const s of SECCIONES_TAREAS) r.anadidas[s].sort(porId);
  r.movimientos.sort(porId);
  r.borradas.sort();
  return r;
}

/** Comprueba lo que viene del archivo de sincronización. */
export function normalizarDoc(obj) {
  const o = obj && typeof obj === 'object' ? obj : {};
  let importado = null;
  if (o.importado && typeof o.importado === 'object' && o.importado.datos) {
    const r = validar(o.importado.datos);
    if (r.ok) importado = { datos: r.datos, cuando: typeof o.importado.cuando === 'string' ? o.importado.cuando : '' };
  }
  const t = Number(o.importadoT);
  return { cambios: normalizarCambios(o.cambios), importado, importadoT: Number.isFinite(t) && t > 0 ? t : 0 };
}

/** Combina lo de este dispositivo con lo que hay en GitHub. */
export function fusionarDocs(local, remoto) {
  const l = normalizarDoc(local);
  if (!remoto) return { ...l, cambios: fusionarCambios(l.cambios, cambiosVacios()) };
  const r = normalizarDoc(remoto);
  let imp;
  if (l.importadoT !== r.importadoT) imp = l.importadoT > r.importadoT ? l : r;
  else if (!l.importado !== !r.importado) imp = l.importado ? l : r;
  else imp = estable(l.importado) >= estable(r.importado) ? l : r;
  return {
    cambios: fusionarCambios(l.cambios, r.cambios),
    importado: imp.importado,
    importadoT: Math.max(l.importadoT, r.importadoT),
  };
}

/** Lo que importa para saber si hay que subir algo (sin la fecha de guardado). */
export const huella = (doc) => estable({ cambios: doc.cambios, importado: doc.importado, importadoT: doc.importadoT });

/* ---------- GitHub ---------- */

function aBase64(texto) {
  const bytes = new TextEncoder().encode(texto);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

function deBase64(b64) {
  const bin = atob(String(b64).replace(/\s/g, ''));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

class ErrorSync extends Error {
  constructor(mensaje, estado = 0) {
    super(mensaje);
    this.estado = estado;
  }
}

function mensajeError(estado) {
  if (estado === 401) return 'El token no es válido o ha caducado. Crea uno nuevo y vuelve a activar la sincronización.';
  if (estado === 403) return 'El token no tiene permiso para escribir en el repositorio (hace falta «Contents: Read and write»), o GitHub ha limitado las peticiones un rato.';
  if (estado === 404) return 'No encuentro el repositorio, o el token no tiene acceso a él. Revisa el nombre (usuario/repositorio).';
  return `GitHub ha respondido con el código ${estado}.`;
}

async function peticion(cfg, metodo, ruta, cuerpo) {
  let resp;
  try {
    resp = await fetch(`${API}/repos/${cfg.repo}${ruta}`, {
      method: metodo,
      cache: 'no-store',
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${cfg.token}`,
        ...(cuerpo ? { 'Content-Type': 'application/json' } : {}),
      },
      body: cuerpo ? JSON.stringify(cuerpo) : undefined,
    });
  } catch {
    throw new ErrorSync('Sin conexión: se sincronizará cuando vuelva internet.');
  }
  return resp;
}

/** Lee el archivo de GitHub. Devuelve { doc, sha } o { doc: null, sha: null } si aún no existe. */
async function leerRemoto(cfg) {
  const resp = await peticion(cfg, 'GET', `/contents/${ARCHIVO}?t=${Date.now()}`);
  if (resp.status === 404) {
    // ¿No existe el archivo o no existe el repositorio?
    const repo = await peticion(cfg, 'GET', '');
    if (!repo.ok) throw new ErrorSync(mensajeError(repo.status), repo.status);
    return { doc: null, sha: null };
  }
  if (!resp.ok) throw new ErrorSync(mensajeError(resp.status), resp.status);
  const json = await resp.json();
  let doc = null;
  try {
    doc = JSON.parse(deBase64(json.content || ''));
  } catch {
    doc = null; // archivo estropeado: se reescribe con lo de este dispositivo
  }
  return { doc, sha: json.sha || null };
}

/** Sube el archivo. Devuelve el sha nuevo, o null si otro dispositivo lo ha cambiado entretanto. */
async function escribirRemoto(cfg, doc, sha) {
  const contenido = JSON.stringify({ app: 'asta', version: 1, guardado: ahoraISO(), ...doc }, null, 1);
  const resp = await peticion(cfg, 'PUT', `/contents/${ARCHIVO}`, {
    message: 'Asta: sincronizar cambios',
    content: aBase64(contenido),
    ...(sha ? { sha } : {}),
  });
  if (resp.status === 409 || resp.status === 422) return null;
  if (!resp.ok) throw new ErrorSync(mensajeError(resp.status), resp.status);
  const json = await resp.json();
  return (json.content && json.content.sha) || 'ok';
}

/* ---------- el motor ---------- */

function leerConfig() {
  try {
    const c = JSON.parse(localStorage.getItem(CLAVE_SYNC) || 'null');
    if (c && typeof c.token === 'string' && typeof c.repo === 'string' && c.token && c.repo) return { token: c.token, repo: c.repo };
  } catch {
    /* nada guardado */
  }
  return null;
}

const RE_REPO = /^[A-Za-z0-9-]{1,39}\/[A-Za-z0-9._-]{1,100}$/;

/** Repositorio que se propone por defecto: usuario.github.io → usuario/asta-datos. */
export function repoPorDefecto() {
  const m = /^([a-z0-9-]+)\.github\.io$/i.exec(location.hostname);
  return m ? `${m[1]}/asta-datos` : '';
}

/**
 * @param almacen el almacén de datos (instantanea() y adoptar())
 * @param alCambiarEstado se llama cuando cambia el estado de la sincronización (para repintar)
 */
export function crearSync({ almacen, alCambiarEstado = () => {} }) {
  let cfg = leerConfig();
  const est = {
    activa: !!cfg,
    repo: cfg ? cfg.repo : '',
    estado: cfg ? 'pendiente' : 'apagada', // apagada, pendiente, sincronizando, ok, error
    error: '',
    ultima: '',
  };
  let enMarcha = false;
  let ultimoCodigo = 0; // código de GitHub del último error (401, 403, 404…)
  let otraVez = false;
  let temporizador = 0;
  let reloj = 0;

  function ponerEstado(cambios) {
    Object.assign(est, cambios);
    alCambiarEstado();
  }

  /** @param forzar sube aunque no haya cambios (al activar, para comprobar que el token puede escribir) */
  async function sincronizar(forzar = false) {
    if (!cfg) return false;
    if (enMarcha) {
      otraVez = true;
      return false;
    }
    enMarcha = true;
    ponerEstado({ estado: 'sincronizando' });
    try {
      for (let intento = 0; intento < 4; intento += 1) {
        const { doc: remoto, sha } = await leerRemoto(cfg);
        const combinado = fusionarDocs(almacen.instantanea(), remoto);
        // Si GitHub ya tiene exactamente esto, no se sube nada.
        const hayQueSubir = forzar === true || !remoto || huella(normalizarDoc(remoto)) !== huella(combinado);
        if (hayQueSubir) {
          const nuevo = await escribirRemoto(cfg, combinado, sha);
          if (!nuevo) {
            // Otro dispositivo ha escrito a la vez: se espera un poco y se vuelve a leer y combinar.
            await dormir(250 * (intento + 1) + Math.random() * 250);
            continue;
          }
        }
        // Se vuelve a combinar con lo de ahora por si has cambiado algo mientras se esperaba a GitHub
        // (eso se subirá en la siguiente vuelta, que ya está programada).
        almacen.adoptar(fusionarDocs(almacen.instantanea(), combinado));
        ultimoCodigo = 0;
        ponerEstado({ estado: 'ok', error: '', ultima: ahoraISO() });
        return true;
      }
      throw new ErrorSync('Había demasiados cambios a la vez. Se reintentará en un momento.');
    } catch (e) {
      console.error('Sincronización:', e);
      ultimoCodigo = e.estado || 0;
      ponerEstado({ estado: 'error', error: e instanceof ErrorSync ? e.message : 'Error inesperado al sincronizar.' });
      // Los fallos de conexión o de choques se reintentan solos; los del token o el repositorio, no.
      if (![401, 403, 404].includes(e.estado)) programar(REINTENTO);
      return false;
    } finally {
      enMarcha = false;
      if (otraVez) {
        otraVez = false;
        programar(300);
      }
    }
  }

  /** Sincroniza dentro de un momento (se llama tras cada cambio en este dispositivo). */
  function programar(ms = ESPERA_SUBIDA) {
    if (!cfg) return;
    clearTimeout(temporizador);
    temporizador = setTimeout(sincronizar, ms);
  }

  function arrancarReloj() {
    clearInterval(reloj);
    if (!cfg) return;
    reloj = setInterval(() => {
      if (document.visibilityState === 'visible' && navigator.onLine !== false) sincronizar();
    }, CADA);
  }

  /** Comprueba el token y el repositorio, lo guarda en este dispositivo y sincroniza. */
  async function activar(token, repo) {
    const t = String(token || '').trim();
    const r = String(repo || '')
      .trim()
      .replace(/^https?:\/\/github\.com\//i, '')
      .replace(/\.git$/i, '')
      .replace(/\/+$/, '');
    if (!RE_REPO.test(r)) return { ok: false, error: 'Escribe el repositorio así: usuario/nombre (por ejemplo goonzaa87/asta-datos).' };
    if (!/^(github_pat_|ghp_)[A-Za-z0-9_]{20,}$/.test(t)) {
      return { ok: false, error: 'Eso no parece un token de GitHub: debe empezar por «github_pat_».' };
    }
    const prueba = { token: t, repo: r };
    const resp = await peticion(prueba, 'GET', '').catch((e) => e);
    if (resp instanceof Error) return { ok: false, error: resp.message };
    if (!resp.ok) return { ok: false, error: mensajeError(resp.status) };
    const info = await resp.json().catch(() => ({}));
    if (info.private === false) {
      return { ok: false, error: 'Ese repositorio es público: cualquiera vería tus datos. Usa un repositorio privado.' };
    }
    if (info.permissions && info.permissions.push === false) {
      return { ok: false, error: 'El token puede leer el repositorio pero no escribir. Dale el permiso «Contents: Read and write».' };
    }
    cfg = prueba;
    try {
      localStorage.setItem(CLAVE_SYNC, JSON.stringify(cfg));
    } catch {
      return { ok: false, error: 'No se puede guardar en este dispositivo (¿navegación privada?).' };
    }
    ponerEstado({ activa: true, repo: r, estado: 'pendiente', error: '' });
    arrancarReloj();
    while (enMarcha) await dormir(100); // si aún acababa una vuelta de antes de desactivar, se espera a que termine
    const ok = await sincronizar(true);
    if (ok) return { ok: true };
    const error = est.error;
    // Si el token o el repositorio no sirven (por ejemplo, el token no puede escribir), no se deja activada.
    if ([401, 403, 404].includes(ultimoCodigo)) desactivar();
    return { ok: false, error };
  }

  /** Deja de sincronizar en este dispositivo (los datos de aquí y de GitHub se quedan como están). */
  function desactivar() {
    cfg = null;
    clearTimeout(temporizador);
    clearInterval(reloj);
    try {
      localStorage.removeItem(CLAVE_SYNC);
    } catch {
      /* nada */
    }
    ponerEstado({ activa: false, repo: '', estado: 'apagada', error: '', ultima: '' });
  }

  function iniciar() {
    if (!cfg) return;
    arrancarReloj();
    sincronizar();
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') programar(200);
  });
  window.addEventListener('online', () => programar(200));

  return { estado: () => est, iniciar, sincronizar, programar, activar, desactivar };
}
