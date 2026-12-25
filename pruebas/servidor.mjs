// Aula falsa en localhost con las páginas de ejemplo. También sirve la extensión en /__ext/ y las pruebas en /__pruebas/.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, normalize, extname } from 'node:path';

const AQUI = import.meta.dirname, RAIZ = process.env.UMBRAL_RAIZ || join(AQUI, '..');
const CURSOS = { 1: 'curso-t', 2: 'curso-p', 3: 'curso-vacio' };
const TAREAS = { 9: 'tarea-pendiente', 10: 'tarea-calificada' };
const MARCO = { '/mod/forum/view.php': 'foro', '/mod/forum/discuss.php': 'debate', '/mod/url/view.php': 'enlace', '/mod/quiz/view.php': 'cuestionario', '/mod/quiz/attempt.php': 'cuestionario' };
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json', '.woff2': 'font/woff2', '.png': 'image/png' };

// Las fechas de los .json giran alrededor de BASE; se mueven a hoy para que «reciente» y «vencida» no cambien con el tiempo.
// INICIO es fijo: si avanzara entre dos lecturas, los datos parecerían haber cambiado.
const BASE = 1766000000, INICIO = Math.floor(Date.now() / 1000), json = async n => (await readFile(join(RAIZ, 'pruebas/paginas', n), 'utf8')).replace(/\b1[67]\d{8}\b/g, t => +t - BASE + INICIO);

export async function abrir() {
  const pedidos = [];           // rutas en orden, para igual() y startsWith()
  let caducada = false, roto = 0, activos = 0, maximo = 0, url;
  const pag = async n => (await readFile(join(RAIZ, 'pruebas/paginas', n + '.html'), 'utf8')).replaceAll('https://aula.lamolina.edu.pe', url);

  const srv = http.createServer(async (req, res) => {
    const u = new URL(req.url, url), id = u.searchParams.get('id');
    const enviar = (cuerpo, tipo = 'text/html', estado = 200) => { res.writeHead(estado, { 'content-type': tipo + '; charset=utf-8', 'cache-control': 'no-store' }); res.end(cuerpo); };
    try {
      if (u.pathname === '/__control') {
        const que = u.searchParams.get('que');
        if (que === 'caducar') caducada = true;
        if (que === 'romper') roto = +id;
        if (que === 'reiniciar') { caducada = false; roto = 0; pedidos.length = 0; maximo = 0; }
        return enviar(JSON.stringify({ pedidos, maximo }), 'application/json');
      }
      const fijo = u.pathname.match(/^\/__(ext|pruebas)\/(.+)$/);
      if (fijo) {
        const base = join(RAIZ, fijo[1] === 'ext' ? 'extension' : 'pruebas'), f = normalize(join(base, decodeURIComponent(fijo[2])));
        if (!f.startsWith(base)) return enviar('', 'text/plain', 403);
        const datos = await readFile(f);
        res.writeHead(200, { 'content-type': TIPOS[extname(f)] || 'application/octet-stream' });
        return res.end(datos);
      }
      if (u.pathname === '/__vacia') return enviar('<!doctype html><html lang="es"><meta charset="utf-8"><body></body></html>');
      if (u.pathname === '/favicon.ico') return enviar('', 'image/png', 204);

      pedidos.push(req.url); activos++; maximo = Math.max(maximo, activos);
      let cuerpo = ''; for await (const c of req) cuerpo += c;
      await new Promise(r => setTimeout(r, 30));  // para que se note cuántas van a la vez
      activos--;

      if (u.pathname === '/login/index.php') return enviar(await pag('ingreso'));
      if (u.pathname === '/lib/ajax/service.php') {
        const lote = JSON.parse(cuerpo);
        if (caducada) return enviar(JSON.stringify([{ error: true, exception: { errorcode: 'servicerequireslogin', message: 'Sesión caducada' } }]), 'application/json');
        const llamar = async ({ methodname, args }) => {
          if (roto && args.courseid === roto) return { error: true, exception: { errorcode: 'nopermissions', message: 'Curso roto a propósito' } };
          if (methodname === 'core_course_get_updates_since')
            return { error: false, data: JSON.parse(await json('cambios.json'))[args.courseid] ?? { instances: [], warnings: [] } };
          if (methodname === 'core_calendar_get_action_events_by_timesort')
            return { error: false, data: JSON.parse((await json('eventos.json')).replaceAll('https://aula.lamolina.edu.pe', url)) };
          return { error: true, exception: { errorcode: 'servicenotavailable', message: methodname } };
        }, salida = [];
        for (const pedida of lote) { salida.push(await llamar(pedida)); if (salida.at(-1).error) break; } // como Moodle: se detiene en el primer fallo
        return enviar(JSON.stringify(salida), 'application/json');
      }
      if (caducada && u.pathname === '/') return enviar(await pag('portada-publica'));
      if (caducada) { res.writeHead(303, { location: '/login/index.php' }); return res.end(); }
      if (u.pathname === '/') return enviar(await pag('portada'));
      if (u.pathname === '/my/') return enviar(await pag('panel'));
      if (u.pathname === '/course/view.php' && CURSOS[id]) return enviar(await pag(CURSOS[id]));
      if (u.pathname === '/mod/assign/view.php' && u.searchParams.get('action') === 'editsubmission') return enviar(await pag('entrega'));
      if (u.pathname === '/mod/assign/view.php' && TAREAS[id]) return enviar(await pag(TAREAS[id]));
      if (MARCO[u.pathname]) return enviar(await pag(MARCO[u.pathname]));
      if (u.pathname === '/mod/folder/view.php') return enviar(await pag('carpeta'));
      enviar('<!doctype html><title>Otra página</title><body class="path-mod"><div id="region-main">Página original</div></body>');
    } catch (e) { enviar(String(e), 'text/plain', 404); }
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  url = `http://127.0.0.1:${srv.address().port}`;
  return { url, pedidos, caducar: () => { caducada = true; }, reanudar: () => { caducada = false; }, cerrar: () => { srv.closeAllConnections(); srv.close(); } };
}
