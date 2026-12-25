// node pruebas/correr.mjs [nombre]   Sale con código 1 si algo falla.
// pruebas/<nombre>.js corre dentro del navegador; pruebas/<nombre>.mjs, en node y maneja pestañas (pestana()).
import { spawn } from 'node:child_process';
import { mkdtemp, rm, access, readdir, readFile } from 'node:fs/promises';
import { isDeepStrictEqual, inspect } from 'node:util';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { abrir } from './servidor.mjs';

const RAIZ = process.env.UMBRAL_RAIZ || join(import.meta.dirname, '..');
const NAVEGADOR = process.env.UMBRAL_NAVEGADOR || join(homedir(), '.cache/ms-playwright/chromium_headless_shell-1260/chrome-headless-shell-linux64/chrome-headless-shell');
export const ORDEN = ['nucleo/leer.js', 'nucleo/datos.js', 'vista/iconos.js', 'vista/estelas.js', 'vista/motos.js', 'vista/musica.js', 'vista/pantallas.js', 'nucleo/arranque.js'];
const existe = f => access(join(RAIZ, f)).then(() => true, () => false);

const perfil = await mkdtemp(join(tmpdir(), 'umbral-'));
// --no-sandbox: Ubuntu no deja aislar este navegador; aquí solo abre páginas propias en localhost
const nav = spawn(NAVEGADOR, ['--no-sandbox', '--remote-debugging-port=0', `--user-data-dir=${perfil}`, '--no-first-run', '--hide-scrollbars', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const wsUrl = await new Promise((ok, mal) => {
  let t = ''; nav.stderr.on('data', d => { t += d; const m = t.match(/ws:\/\/\S+/); if (m) ok(m[0]); });
  nav.on('exit', () => mal(new Error('El navegador no abrió:\n' + t))); nav.on('error', mal);
});
const ws = new WebSocket(wsUrl); await new Promise(r => ws.addEventListener('open', r));
let n = 0; const espera = new Map(), oyentes = new Set();
ws.addEventListener('message', ({ data }) => {
  const m = JSON.parse(data);
  if (m.id) { const p = espera.get(m.id); espera.delete(m.id); m.error ? p.mal(new Error(m.error.message)) : p.ok(m.result); }
  else for (const f of oyentes) f(m);
});
const cdp = (method, params = {}, sessionId) => new Promise((ok, mal) => { espera.set(++n, { ok, mal }); ws.send(JSON.stringify({ id: n, method, params, sessionId })); });

// Pestaña con: ir(url), evaluar(expresión), antes(código), medida(ancho, alto), captura(), errores
export async function pestana({ ancho = 1440, alto = 900 } = {}) {
  const { targetId } = await cdp('Target.createTarget', { url: 'about:blank' });
  const { sessionId: s } = await cdp('Target.attachToTarget', { targetId, flatten: true });
  const errores = [];
  oyentes.add(m => { if (m.sessionId === s && m.method === 'Runtime.exceptionThrown') errores.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); });
  await Promise.all([cdp('Page.enable', {}, s), cdp('Runtime.enable', {}, s)]);
  const p = {
    errores, cdp: (m, a) => cdp(m, a, s),
    medida: (w, h) => cdp('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false }, s),
    antes: source => cdp('Page.addScriptToEvaluateOnNewDocument', { source }, s),
    async ir(url) {
      const listo = new Promise(r => { const f = m => { if (m.sessionId === s && m.method === 'Page.loadEventFired') { oyentes.delete(f); r(); } }; oyentes.add(f); });
      await cdp('Page.navigate', { url }, s); await listo;
    },
    async evaluar(expression) {
      const r = await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, s);
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
      return r.result.value;
    },
    captura: async () => Buffer.from((await cdp('Page.captureScreenshot', { format: 'png' }, s)).data, 'base64'),
    cerrar: () => cdp('Target.closeTarget', { targetId }),
  };
  await p.medida(ancho, alto);
  return p;
}
// chrome.* mínimo, porque las pruebas corren sin instalar la extensión
export const CHROME_FALSO = `(() => { const m = JSON.parse(sessionStorage.__chrome || '{}'), g = () => { sessionStorage.__chrome = JSON.stringify(m); };
  globalThis.chrome = { runtime: { id: 'pruebas', getURL: p => location.origin + '/__ext/' + p.replace(/^\\//, '') },
    storage: { onChanged: { addListener() {} }, local: {
      async get(k) { if (k == null) return structuredClone(m); if (typeof k === 'string') k = [k];
        if (Array.isArray(k)) return structuredClone(Object.fromEntries(k.filter(x => x in m).map(x => [x, m[x]])));
        return structuredClone(Object.fromEntries(Object.keys(k).map(x => [x, x in m ? m[x] : k[x]]))); },
      async set(o) { Object.assign(m, JSON.parse(JSON.stringify(o))); g(); },
      async remove(k) { for (const x of [].concat(k)) delete m[x]; g(); }, async clear() { for (const x in m) delete m[x]; g(); } } } }; })();`;

setTimeout(() => { console.log('Se acabó el tiempo (90 s)'); nav.kill(); process.exit(1); }, 90_000).unref();
let fallos = 0, total = 0;
const anota = (nombre, error) => { total++; if (error) { fallos++; console.log(`  FALLA ${nombre}\n        ${String(error).split('\n').slice(0, 6).join('\n        ')}`); } else console.log(`  ok    ${nombre}`); };

async function enNavegador(nombre) {
  const srv = await abrir(), p = await pestana();
  await p.antes(CHROME_FALSO);
  await p.ir(srv.url + '/__vacia');
  await p.evaluar(await readFile(join(import.meta.dirname, 'ayuda.js'), 'utf8'));
  for (const f of ORDEN) if (f !== 'nucleo/arranque.js' && await existe('extension/' + f)) await p.evaluar(`cargar('/__ext/${f}')`);
  await p.evaluar(`cargar('/__pruebas/${nombre}.js')`);
  for (const r of await p.evaluar('ejecutar()')) anota(r.nombre, r.error);
  for (const e of p.errores) anota('sin errores sueltos', e);
  await p.cerrar(); srv.cerrar();
}
async function enNode(nombre) {
  const srv = await abrir(), lista = [];
  const igual = (a, b) => { if (!isDeepStrictEqual(a, b)) throw new Error(`se obtuvo ${inspect(a, { depth: 6 })}\nse esperaba ${inspect(b, { depth: 6 })}`); };
  const { default: f } = await import(join(RAIZ, 'pruebas', nombre + '.mjs'));
  await f({ prueba: (t, fn) => lista.push([t, fn]), igual, pestana, srv, CHROME_FALSO, ORDEN, existe, RAIZ });
  for (const [t, fn] of lista) { try { await fn(); anota(t); } catch (e) { anota(t, e.stack || e); } }
  srv.cerrar();
}

try {
  const aparte = new Set(['correr.mjs', 'servidor.mjs', 'ayuda.js']);
  const hay = (await readdir(join(RAIZ, 'pruebas'))).filter(f => /\.m?js$/.test(f) && !aparte.has(f));
  const pedida = process.argv[2], cuales = pedida ? hay.filter(f => f.replace(/\.m?js$/, '') === pedida) : hay;
  if (!cuales.length) anota(pedida || 'pruebas', 'no hay ningún archivo de pruebas con ese nombre');
  for (const f of cuales) {
    console.log(f);
    try { await (f.endsWith('.mjs') ? enNode : enNavegador)(f.replace(/\.m?js$/, '')); } catch (e) { anota(f, e.stack || e); }
  }
} finally {
  const fin = new Promise(r => nav.on('exit', r)); ws.close(); nav.kill(); await fin;
  await rm(perfil, { recursive: true, force: true, maxRetries: 3 });
}
console.log(`${total - fallos} de ${total} bien`);
process.exit(fallos ? 1 : 0);
