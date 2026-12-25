// Decide si actuar, tapa la página original, lleva las rutas y devuelve el original si algo falla.
(() => {
  const U = globalThis.Umbral ??= {};
  const TEMAS = ['tron', 'ciudad'];
  const ORIGINAL = 'umbral-original';      // sessionStorage: dirección que se pidió ver sin Umbral
  const cargada = location.href;           // la página que hay debajo; pushState no la cambia
  const html = document.documentElement;
  let app, raiz, volver, tema = 'tron', turno = 0, pintada = false, marco = false, publica = false;

  U.ruta = (direccion) => {
    const u = new URL(direccion, location.origin), id = Number(u.searchParams.get('id'));
    if (u.origin !== location.origin) return null;
    // forEach y no keys(): Firefox no deja recorrer ese iterador desde una extensión.
    const solo = (...claves) => { let bien = true; u.searchParams.forEach((_, k) => { bien &&= claves.includes(k); }); return bien; };
    if (/^\/(index\.php)?$/.test(u.pathname) && solo('redirect')) return { nombre: 'inicio' };
    if (/^\/my\/(index\.php)?$/.test(u.pathname) && solo('myoverviewtab')) return { nombre: 'inicio' };
    if (u.pathname === '/course/view.php' && id && solo('id', 'section')) return { nombre: 'curso', id };
    if (u.pathname === '/mod/assign/view.php' && id && solo('id', 'forceview')) return { nombre: 'tarea', id };
    return null;
  };
  // Las demás páginas del aula se quedan donde están y Umbral les pone cabecera y estilo.
  // Fuera: cerrar sesión, cambio de contraseña, administración, archivos sueltos y el intento de un cuestionario, donde un tropiezo cuesta nota.
  const enmarcable = (direccion) => !/^\/(login\/(?!(index|forgot_password)\.php|$)|admin|lib|pluginfile\.php|draftfile\.php|mod\/quiz\/(attempt|summary|startattempt|processattempt)\.php)/.test(new URL(direccion).pathname);
  const DISENOS = ['incourse', 'standard', 'report', 'course', 'coursecategory', 'frontpage', 'mypublic', 'mydashboard', 'base', 'admin'].map((d) => 'pagelayout-' + d);
  U.tema = () => tema;
  U.cambiarTema = (t) => {
    if (!TEMAS.includes(t)) return;
    tema = t; app.dataset.tema = html.dataset.umbralTema = t;
    chrome.storage.local.set({ tema: t });
    U.musica?.tema(t); U.pantallas.fondo?.(raiz);
  };
  U.ir = (url) => { history.pushState(null, '', url); scrollTo(0, 0); return mostrar(); };
  U.original = () => {
    // Tras navegar sin recargar, debajo queda otra página: hay que cargar la que toca.
    if (location.href.split('#')[0] !== cargada.split('#')[0]) { sessionStorage[ORIGINAL] = location.href; location.reload(); return; }
    turno++;
    html.classList.remove('umbral', 'umbral-marco', 'umbral-espera');
    if (!volver) {
      volver = document.createElement('umbral-volver');
      const r = volver.attachShadow({ mode: 'open' });
      r.innerHTML = `<style>button{position:fixed;z-index:99999;left:16px;bottom:16px;padding:12px 18px;border:1px solid #5fe3dc;background:#031113;color:#eafffd;font:600 15px system-ui;cursor:pointer}
        button:focus-visible{outline:3px solid #ffa04d;outline-offset:2px}</style><button type="button">Volver a Umbral</button>`;
      r.querySelector('button').onclick = () => { sessionStorage.removeItem(ORIGINAL); empezar(); };
    }
    html.append(volver);
  };

  function falla(error) {
    if (error instanceof (U.datos?.SesionCaducada ?? class {})) { location.assign('/login/index.php'); return; }
    console.error('Umbral: se muestra el aula original.', error);
    U.original();
  }

  async function mostrar() {
    const mio = ++turno, ruta = U.ruta(location.href);
    if (!ruta) { location.reload(); return; }
    const pintar = (datos) => { if (mio === turno) { U.pantallas.pintar(raiz, ruta, datos); pintada = true; } };
    // El primer inicio lee todos los cursos y puede tardar; un curso o una tarea son una sola página.
    const limite = setTimeout(() => { if (mio === turno) falla(new Error('el aula tarda demasiado')); }, ruta.nombre === 'inicio' ? 60000 : pintada ? 12000 : 4000);
    try {
      U.pantallas.pintar(raiz, ruta, null);
      pintar(await (ruta.nombre === 'inicio' ? U.datos.inicio((d) => { clearTimeout(limite); try { pintar(d); } catch (e) { falla(e); } }) : U.datos[ruta.nombre](ruta.id)));
    } catch (e) { if (mio === turno) falla(e); } finally { clearTimeout(limite); }
  }

  function alPulsar(e) {
    const a = e.composedPath().find((n) => n.localName === 'a' && n.hasAttribute('href'));
    if (!a || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || a.target === '_blank' || a.getAttribute('href').startsWith('#')) return;
    // Desde una página enmarcada se carga de verdad: debajo está su contenido.
    if (!marco && U.ruta(a.href)) { e.preventDefault(); U.ir(a.href); }
  }

  async function montar() {
    // @font-face no se carga dentro del shadow DOM: va en el documento.
    const f = (familia, archivo, peso) => `@font-face{font-family:"${familia}";src:url("${chrome.runtime.getURL(`fuentes/${archivo}.woff2`)}");font-weight:${peso};font-display:swap}`;
    const estilo = document.createElement('style');
    estilo.textContent = [f('Chakra', 'chakra-400', 400), f('Chakra', 'chakra-600', 600), f('Chakra', 'chakra-700', 700), f('Rajdhani', 'rajdhani-500', 500),
      f('Rajdhani', 'rajdhani-600', 600), f('Rajdhani', 'rajdhani-700', 700), f('Orbitron', 'orbitron', '400 900'), f('Oxanium', 'oxanium', '200 800'), f('Share', 'sharetechmono', 400)].join('');
    app = document.createElement('umbral-app');
    app.style.display = 'block'; app.lang = 'es';
    raiz = app.attachShadow({ mode: 'open' });
    app.dataset.tema = html.dataset.umbralTema = tema;
    const hojas = ['base', ...TEMAS].map((n) => {
      const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = chrome.runtime.getURL(`temas/${n}.css`);
      return [l, new Promise((r) => { l.onload = l.onerror = r; })];
    });
    raiz.append(...hojas.map(([l]) => l));
    raiz.addEventListener('click', alPulsar);
    html.append(estilo, app);
    await Promise.all(hojas.map(([, p]) => p));
    addEventListener('popstate', () => { if (!marco && html.classList.contains('umbral')) mostrar(); });
    U.musica?.montar(raiz, tema);
  }

  // Oculta lo que rodea a #region-main sin mover nada: formularios, editores y diálogos siguen siendo los de Moodle.
  async function enmarcar() {
    const centro = document.querySelector('#region-main'), { id } = document.body;
    const datos = { ...U.leer.pagina(document), publica, acceso: id === 'page-login-index', portada: id === 'page-site-index' };
    U.pantallas.aislar(centro);
    html.classList.toggle('umbral-acceso', datos.acceso);
    if (datos.encabezado && !datos.portada) datos.encabezado.dataset.umbralOculto = ''; // ya va de título en la portada
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = chrome.runtime.getURL('temas/pagina.css');
    const lista = new Promise((ok, mal) => { l.onload = ok; l.onerror = () => mal(new Error('no se cargó el estilo')); });
    document.head.append(l); await lista;
    html.insertBefore(app, document.body);
    U.pantallas.pintar(raiz, { nombre: 'pagina' }, datos);
  }

  async function empezar() {
    try {
      html.classList.add('umbral'); volver?.remove();
      if (marco) html.classList.add('umbral-marco');
      const nueva = !app;
      if (nueva) await montar();
      if (!marco) await mostrar(); else if (nueva) await enmarcar();
    } catch (e) { falla(e); }
  }

  (async () => {
    let cubierta = U.ruta(cargada);
    const pedida = sessionStorage[ORIGINAL] === cargada;
    if (!pedida) sessionStorage.removeItem(ORIGINAL);
    const oculto = document.createElement('style');
    oculto.textContent = 'html.umbral{background:#020a0c!important}html.umbral:not(.umbral-marco)>body{display:none!important}html.umbral-espera>body{opacity:0!important}html.umbral-espera{background:#020a0c!important}html:not(.umbral)>umbral-app{display:none!important}';
    html.append(oculto);
    if (!pedida) {
      if (cubierta) html.classList.add('umbral');
      else if (enmarcable(cargada)) { html.classList.add('umbral-espera'); setTimeout(() => html.classList.remove('umbral-espera'), 4000); } // sin destello del original
    }
    const guardado = chrome.storage.local.get('tema');
    if (document.readyState === 'loading') await new Promise((r) => document.addEventListener('DOMContentLoaded', r, { once: true }));
    const clases = document.body.classList;
    publica = clases.contains('notloggedin');
    if (publica) { cubierta = null; await U.datos?.borrar(); } // sin sesión no hay cursos que redibujar: la portada y el acceso van con marco
    marco = !cubierta && enmarcable(cargada) && !!document.querySelector('#region-main') && [...DISENOS, 'pagelayout-login'].some((d) => clases.contains(d));
    if (!(cubierta || marco) || clases.contains('editing') || !(publica || U.leer?.sesion(document))) { html.classList.remove('umbral', 'umbral-espera'); return; }
    ({ tema = 'tron' } = await guardado);
    if (pedida) U.original(); else await empezar();
    html.classList.remove('umbral-espera');
  })().catch(falla);
})();
