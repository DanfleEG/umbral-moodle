import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

export default async ({ prueba, igual, pestana, srv, CHROME_FALSO, ORDEN, existe, RAIZ }) => {
  const guiones = [];
  for (const f of ORDEN) if (await existe('extension/' + f)) guiones.push([f, await readFile(join(RAIZ, 'extension', f), 'utf8')]);
  // Los guiones entran como lo haría Chrome en document_start; «extra» se cuela justo antes de arranque.js.
  async function abrir(ruta, extra = '') {
    const p = await pestana();
    const cuerpo = guiones.map(([f, c]) => (f === 'nucleo/arranque.js' ? extra + ';\n' : '') + c).join('\n;');
    await p.antes(`if (top === window && location.origin === '${srv.url}') { ${CHROME_FALSO}
      const ya = () => { ${cuerpo} };
      document.documentElement ? ya() : new MutationObserver((_, o) => { if (document.documentElement) { o.disconnect(); ya(); } }).observe(document, { childList: true }); }`);
    await p.ir(srv.url + ruta);
    p.visible = (s) => p.evaluar(`(e => !!e && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().height > 0)(document.querySelector('${s}'))`);
    p.hasta = async (expresion, ms = 6000) => { for (const fin = Date.now() + ms; Date.now() < fin;) { try { if (await p.evaluar(expresion)) return; } catch { /* la página está cambiando */ } await new Promise((r) => setTimeout(r, 50)); } throw new Error('no llegó a cumplirse: ' + expresion); };
    return p;
  }
  const R = `document.querySelector('umbral-app').shadowRoot`;
  const listo = `document.querySelector('umbral-app')?.shadowRoot.querySelector('.hero h1') && Umbral.listo !== false`;

  prueba('rutas', async () => {
    const p = await abrir('/login/index.php');
    const ruta = (r) => p.evaluar(`Umbral.ruta(${JSON.stringify(r)})`);
    igual(await ruta('/'), { nombre: 'inicio' }); igual(await ruta('/my/'), { nombre: 'inicio' });
    igual(await ruta('/course/view.php?id=5'), { nombre: 'curso', id: 5 });
    igual(await ruta('/mod/assign/view.php?id=9'), { nombre: 'tarea', id: 9 });
    igual(await ruta('/mod/assign/view.php?id=9&action=editsubmission'), null);
    igual(await ruta('/course/view.php?id=5&edit=on'), null);
    igual(await ruta('/mod/quiz/view.php?id=9'), null); igual(await ruta('/login/index.php'), null);
    igual(await ruta('https://ejemplo.org/my/'), null);
    igual(await p.visible('#region-main'), true);
    await p.cerrar();
  });
  prueba('tapa el original y lo devuelve con el botón', async () => {
    const p = await abrir('/course/view.php?id=1'); await p.hasta(listo);
    igual(await p.visible('umbral-app'), true); igual(await p.visible('#region-main'), false);
    await p.evaluar('Umbral.original()');
    igual(await p.visible('#region-main'), true); igual(await p.visible('umbral-app'), false);
    await p.evaluar(`document.querySelector('umbral-volver').shadowRoot.querySelector('button').click()`);
    await p.hasta(listo); igual(await p.visible('#region-main'), false); igual(p.errores, []);
    await p.cerrar();
  });
  prueba('si la lectura falla, queda el original', async () => {
    const p = await abrir('/my/', `Umbral.leer.cursos = () => { throw new Error('rota a propósito'); }`);
    await p.hasta(`!document.documentElement.classList.contains('umbral')`); igual(await p.visible('#region-main'), true);
    await p.cerrar();
  });
  prueba('si no responde, queda el original a los 4 s', async () => {
    const p = await abrir('/course/view.php?id=1', `Umbral.datos.curso = () => new Promise(() => {})`);
    await new Promise((r) => setTimeout(r, 4500)); igual(await p.visible('#region-main'), true);
    await p.cerrar();
  });
  prueba('no toca páginas ajenas', async () => {
    const p = await abrir('/mod/quiz/attempt.php?attempt=9'); await new Promise((r) => setTimeout(r, 200));
    igual(await p.evaluar(`!!document.querySelector('umbral-app')`), false); igual(await p.visible('#region-main'), true);
    await p.cerrar();
  });
  prueba('las demás páginas van con marco: contenido original, sin lo que lo rodea', async () => {
    const p = await abrir('/mod/forum/view.php?id=4'); await p.hasta(listo);
    igual(await p.evaluar(`${R}.querySelector('.hero h1').textContent`), 'Avisos');
    igual(await p.evaluar(`${R}.querySelector('.hero .back').pathname`), '/course/view.php');
    igual(await p.visible('#region-main .forumheaderlist'), true); igual(await p.visible('#page-header'), false); igual(await p.visible('#page-footer'), false);
    igual(await p.evaluar(`document.documentElement.classList.contains('umbral-espera')`), false);
    await p.evaluar(`location.hash = 'tema'`); await new Promise((r) => setTimeout(r, 200)); igual(await p.visible('#region-main'), true);
    await p.evaluar('Umbral.original()'); igual(await p.visible('#page-header'), true); igual(await p.visible('umbral-app'), false);
    await p.evaluar(`document.querySelector('umbral-volver').shadowRoot.querySelector('button').click()`);
    await p.hasta(`document.documentElement.classList.contains('umbral-marco')`); igual(await p.visible('#page-header'), false); igual(await p.visible('umbral-app'), true);
    await p.evaluar(`${R}.querySelector('.hero .back').click()`); await p.hasta(`location.pathname === '/course/view.php' && !!${R}.querySelector('.archivo')`);
    igual(p.errores, []); await p.cerrar();
  });
  prueba('el formulario de entrega sigue siendo el de Moodle', async () => {
    const p = await abrir('/mod/assign/view.php?id=9&action=editsubmission'); await p.hasta(listo);
    igual(await p.evaluar(`(() => { const f = document.querySelector('#mform1'); f.nota.value = 'hola'; return [f.isConnected, f.method, new FormData(f).get('nota'), f.submitbutton.getClientRects().length]; })()`), [true, 'post', 'hola', 1]);
    igual(p.errores, []); await p.cerrar();
  });
  prueba('de inicio a curso y a tarea: mismo reproductor, un lienzo, y atrás funciona', async () => {
    const p = await abrir('/my/'); await p.hasta(listo, 8000);
    await p.evaluar(`(window.marco = ${R}.querySelector('.rep iframe'), 0)`);
    const lienzos = () => p.evaluar(`${R}.querySelectorAll('canvas.motos').length`);
    igual(await lienzos(), 1);
    await p.evaluar(`${R}.querySelector('a[href*="/course/view.php?id="]').click()`);
    await p.hasta(`location.pathname === '/course/view.php' && !!${R}.querySelector('.archivo')`);
    igual(await lienzos(), 1);
    await p.evaluar(`Umbral.ir('/mod/assign/view.php?id=9')`); await p.hasta(`!!${R}.querySelector('.tarea .entregar')`);
    igual(await p.evaluar(`window.marco === ${R}.querySelector('.rep iframe') && window.marco.isConnected`), true);
    await p.evaluar(`Umbral.cambiarTema('ciudad')`); igual(await lienzos(), 0);
    await p.evaluar('history.back()'); await p.hasta(`!!${R}.querySelector('.archivo')`);
    igual(p.errores, []); await p.cerrar();
  });
  prueba('el módulo de notas del profesor funciona dentro del curso y resiste el buscador', async () => {
    const p = await abrir('/my/'); await p.hasta(listo, 8000);
    await p.evaluar(`(Umbral.ir('/course/view.php?id=2'), 0)`); // sin recargar: la página de debajo es otra
    const M = `[...${R}.querySelectorAll('.interactivo iframe')].find((m) => m.contentDocument?.querySelector('[data-umbral-centro] #codigoPC1'))`;
    await p.hasta(`!!${R}.querySelector('.interactivo iframe')`);
    await p.evaluar(`(${R}.querySelectorAll('.interactivo iframe').forEach((m) => { m.loading = 'eager'; }), 0)`);
    await p.hasta(`!!${M}`);
    igual(await p.evaluar(`(() => { const d = ${M}.contentDocument; d.querySelector('#codigoPC1').value = 'demo'; d.querySelector('#consultarPC1').click(); return d.querySelector('#mensajePC1').textContent; })()`), 'Nota de ejemplo: 15');
    await new Promise((r) => setTimeout(r, 200)); // el alto sigue al contenido
    igual(await p.evaluar(`(() => { const m = ${M}, d = m.contentDocument; return [getComputedStyle(d.querySelector('#page-header')).display, d.documentElement.scrollHeight <= m.clientHeight + 1, m.clientHeight > 100]; })()`), ['none', true, true]);
    await p.evaluar(`(() => { const c = ${R}.querySelector('.buscador'); for (const v of ['zzz', '']) { c.value = v; c.dispatchEvent(new Event('input')); } })()`);
    await new Promise((r) => setTimeout(r, 300));
    igual(await p.evaluar(`${M}?.contentDocument.querySelector('#mensajePC1').textContent`), 'Nota de ejemplo: 15');
    igual(p.errores, []); await p.cerrar();
  });
  prueba('la primera carga pinta por partes sin reiniciar el fondo', async () => {
    const p = await abrir('/my/', `{ const real = Umbral.datos.inicio; Umbral.datos.inicio = (f) => real((d) => { f(d);
      if (d.parcial) { const r = ${R}; (globalThis.vistas ??= []).push([d.parcial.leidos, r.querySelector('.cursos [role=status]')?.textContent, r.querySelector('canvas.motos')]); } }); }`);
    await p.hasta(`${listo} && !${R}.querySelector('.cursos [role=status]') && !!${R}.querySelector('.course')`, 8000);
    igual(await p.evaluar(`vistas.map((v) => [v[0], v[1]])`), [[1, 'Leyendo tus cursos: 1 de 3'], [2, 'Leyendo tus cursos: 2 de 3']]);
    igual(await p.evaluar(`vistas.every((v) => v[2] && v[2] === ${R}.querySelector('canvas.motos'))`), true);
    igual(p.errores, []); await p.cerrar();
  });
  prueba('Ctrl + clic no se intercepta', async () => {
    const p = await abrir('/my/'); await p.hasta(listo, 8000);
    igual(await p.evaluar(`(() => { const a = ${R}.querySelector('a[href*="/course/view.php"]'), e = new MouseEvent('click', { bubbles: true, composed: true, cancelable: true, ctrlKey: true });
      let frenado; addEventListener('click', (x) => { frenado = x.defaultPrevented; x.preventDefault(); }, { once: true }); a.dispatchEvent(e); return frenado; })()`), false);
    await p.cerrar();
  });
  prueba('Mi cuenta: abre, se cierra con Escape o un clic fuera, y cierra la sesión', async () => {
    const p = await abrir('/my/'); await p.hasta(listo, 8000);
    const M = `${R}.querySelector('.cuenta')`, abierto = () => p.evaluar(`${M}.open`), pulsar = () => p.evaluar(`${M}.querySelector('summary').click()`);
    await pulsar(); igual(await abierto(), true);
    await p.evaluar(`${M}.querySelector('a').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`); igual(await abierto(), false);
    await pulsar(); await p.evaluar(`${R}.querySelector('.hero').click()`); igual(await abierto(), false);
    igual(await p.evaluar(`[...${M}.querySelectorAll('a')].map((a) => a.textContent)`), ['Perfil', 'Calificaciones', 'Mensajes', 'Calendario', 'Archivos privados', 'Preferencias', 'Cerrar sesión']);
    await pulsar(); await p.evaluar(`${M}.querySelector('li:last-child a').click()`);
    await p.hasta(`location.pathname === '/login/logout.php' && !!new URLSearchParams(location.search).get('sesskey')`);
    igual(p.errores, []); await p.cerrar();
  });
  prueba('sin sesión: el acceso conserva el formulario de Moodle y la portada invita a entrar', async () => {
    const p = await abrir('/login/index.php');
    await p.evaluar(`chrome.storage.local.set({ 'datos:7': { viejo: 1 } })`); await p.ir(srv.url + '/login/index.php'); await p.hasta(listo);
    igual(await p.evaluar(`(() => { const f = document.querySelector('form#login'); f.username.value = 'demo'; f.password.value = 'x'; return [f.isConnected, f.method, new URL(f.action).pathname, new FormData(f).get('password'), f.logintoken.value, f.querySelector('#loginbtn').getClientRects().length]; })()`), [true, 'post', '/login/index.php', 'x', 'clavefalsa', 1]);
    igual(await p.evaluar(`chrome.storage.local.get('datos:7')`), {}); igual(await p.evaluar(`!!${R}.querySelector('.cuenta, .navegacion')`), false);
    await p.evaluar('Umbral.original()'); igual(await p.visible('umbral-app'), false); igual(await p.visible('#loginbtn'), true);
    srv.caducar(); await p.ir(srv.url + '/'); await p.hasta(listo);
    igual(await p.evaluar(`${R}.querySelector('.hero .btn').pathname`), '/login/index.php'); igual(await p.visible('.categoryname'), true); igual(await p.visible('#block-region-side-pre'), false);
    igual(p.errores, []); await p.cerrar(); srv.reanudar();
  });
  prueba('sesión caducada: va a la página de ingreso', async () => {
    const p = await abrir('/my/'); await p.hasta(listo, 8000);
    srv.caducar(); await p.evaluar(`(Umbral.ir('/course/view.php?id=3'), 0)`); await p.hasta(`location.pathname === '/login/index.php'`);
    await p.cerrar();
  });
};
