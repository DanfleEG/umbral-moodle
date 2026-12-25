(() => {
  const U = globalThis.Umbral ??= {};
  const leer = U.leer;
  const dia = 86400;
  const ahora = () => Date.now() / 1000;
  const urlOriginal = new URL(location.href);
  let panelOriginal = /^\/my\/(index\.php)?$/.test(urlOriginal.pathname);
  let cursoOriginal = urlOriginal.pathname === '/course/view.php' ? Number(urlOriginal.searchParams.get('id')) : null;

  class SesionCaducada extends Error {
    constructor() {
      super('La sesión del aula ha caducado.');
      this.name = 'SesionCaducada';
    }
  }

  const pendientes = [];
  let activas = 0;
  function despachar() {
    while (activas < 3 && pendientes.length) {
      activas++;
      const { ejecutar, resolver, rechazar } = pendientes.shift();
      Promise.resolve().then(ejecutar).then(resolver, rechazar).finally(() => {
        activas--;
        despachar();
      });
    }
  }

  function peticion(ruta, opciones, leerRespuesta) {
    return new Promise((resolver, rechazar) => {
      pendientes.push({
        ejecutar: async () => {
          const respuesta = await fetch(ruta, { credentials: 'same-origin', ...opciones });
          if (respuesta.url && new URL(respuesta.url, location.href).pathname === '/login/index.php') {
            throw new SesionCaducada();
          }
          if (respuesta.status === 401) throw new SesionCaducada();
          if (!respuesta.ok) throw new Error('No se pudo leer el aula (' + respuesta.status + ').');
          return leerRespuesta(respuesta);
        },
        resolver, rechazar
      });
      despachar();
    });
  }

  function comprobarSesion(doc, esperada) {
    const sesion = leer.sesion(doc);
    if (!sesion || (esperada && esperada.usuario !== sesion.usuario)) throw new SesionCaducada();
    return sesion;
  }

  function pagina(ruta, esperada) {
    return peticion(ruta, {}, async respuesta => {
      const doc = new DOMParser().parseFromString(await respuesta.text(), 'text/html');
      return { doc, sesion: comprobarSesion(doc, esperada) };
    });
  }

  // Varias llamadas en una sola petición. Moodle se detiene en la primera que falla: las siguientes no vienen en la respuesta.
  function lote(sesion, llamadas) {
    return peticion('/lib/ajax/service.php?sesskey=' + encodeURIComponent(sesion.sesskey), {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(llamadas.map(([methodname, args], index) => ({ index, methodname, args })))
    }, async respuesta => {
      const resultados = await respuesta.json();
      if (Array.isArray(resultados)) return resultados;
      dato(resultados); // un error general llega suelto
      throw new Error('Respuesta incompleta del aula.');
    });
  }

  function dato(resultado) {
    if (resultado?.error) {
      const codigo = resultado.exception?.errorcode ?? resultado.errorcode;
      if (codigo === 'servicerequireslogin' || codigo === 'invalidsesskey') throw new SesionCaducada();
      throw new Error('No se pudo consultar un servicio del aula.');
    }
    if (!resultado?.data) throw new Error('Respuesta incompleta del aula.');
    return resultado.data;
  }

  const servicio = async (sesion, metodo, args) => dato((await lote(sesion, [[metodo, args]]))[0]);

  const rutaCurso = id => '/course/view.php?id=' + id;
  function idValido(id) {
    const numero = Number(id);
    if (!Number.isSafeInteger(numero) || numero < 1) throw new Error('Identificador del aula no válido.');
    return numero;
  }

  const clave = usuario => 'datos:' + usuario;
  const vacia = () => ({ cursos: {}, panel: null });
  const almacen = () => chrome.storage.local;
  let turnoEscritura = Promise.resolve();
  let versionCopia = 0;
  const refrescos = new Map();

  function escritura(fn) {
    // El candado del origen cubre la lectura y la escritura en pestañas distintas.
    // shortcut: Firefox (wrappedJSObject) no acepta aquí promesas de una extensión; sin candado, dos pestañas a la vez
    // pueden pisarse la copia de un curso, que se vuelve a leer en la siguiente visita. Revisarlo si se publica allí.
    if (navigator.locks && !globalThis.wrappedJSObject) return navigator.locks.request('umbral-copia-datos', fn);
    const siguiente = turnoEscritura.then(fn);
    turnoEscritura = siguiente.catch(() => {});
    return siguiente;
  }

  async function leidoComo(usuario) {
    const k = clave(usuario);
    return (await almacen().get(k))[k] ?? null;
  }

  const quitarClaves = texto => texto.replace(/([?&](?:amp;)?)sesskey=[^&#\s"'<>]*(&amp;|&)?/gi,
    (_, separador, siguiente) => siguiente ? separador : '');

  function guardarComo(usuario, cambios, panel = null, version = versionCopia) {
    return escritura(async () => {
      const valores = await almacen().get(null);
      const k = clave(usuario);
      const copia = valores[k] ?? vacia();
      for (const [id, registro] of Object.entries(cambios)) {
        const anterior = copia.cursos[id];
        if (!anterior || registro.leido > anterior.leido ||
          (registro.leido === anterior.leido && registro.revision >= anterior.revision)) copia.cursos[id] = registro;
      }
      if (panel && (!copia.panel || panel.revision >= copia.panel.revision)) copia.panel = panel;
      const limpia = JSON.parse(JSON.stringify(copia, (_, valor) => typeof valor === 'string' ? quitarClaves(valor) : valor));
      if (version === versionCopia) {
        await almacen().set({ [k]: limpia });
        const ajenas = Object.keys(valores).filter(otra => otra.startsWith('datos:') && otra !== k);
        if (ajenas.length) await almacen().remove(ajenas);
      }
      return limpia;
    });
  }

  function borrar() {
    versionCopia++;
    refrescos.clear();
    return escritura(async () => {
      const claves = Object.keys(await almacen().get(null)).filter(k => k.startsWith('datos:'));
      if (claves.length) await almacen().remove(claves);
    });
  }

  function agrupar(cursos, ultimos, momento) {
    const grupos = new Map();
    for (const curso of cursos) {
      const claveGrupo = curso.codigo ?? String(curso.id);
      if (!grupos.has(claveGrupo)) grupos.set(claveGrupo, { clave: claveGrupo, nombre: curso.nombre, cursos: [], ultimo: 0, activo: false });
      const grupo = grupos.get(claveGrupo);
      grupo.cursos.push(curso);
      grupo.ultimo = Math.max(grupo.ultimo, ultimos[curso.id] ?? 0);
    }
    for (const grupo of grupos.values()) {
      grupo.cursos.sort((a, b) => Number(b.modalidad === 'T') - Number(a.modalidad === 'T'));
      grupo.nombre = grupo.cursos[0].nombre;
      grupo.activo = grupo.ultimo > 0 && grupo.ultimo >= momento - 180 * dia;
    }
    return [...grupos.values()].sort((a, b) => b.ultimo - a.ultimo);
  }

  function cursoDe(doc, base) {
    const corto = leer.corto(doc);
    const nombre = doc.querySelector('h1')?.textContent.replace(/\s+/g, ' ').trim() || base.nombre || corto;
    return { id: base.id, nombre, corto, ...leer.codigo(corto) };
  }

  const fechasDe = (actualizaciones, anteriores) => {
    const fechas = { ...anteriores };
    for (const instancia of actualizaciones.instances ?? []) {
      if (instancia.contextlevel !== 'module') continue;
      for (const cambio of instancia.updates ?? []) {
        if (cambio.name === 'configuration' && cambio.timeupdated > 0) {
          fechas[instancia.id] = Math.max(Number(cambio.timeupdated), fechas[instancia.id] ?? 0);
        }
      }
    }
    return fechas;
  };

  function huboCambios(actualizaciones, anterior) {
    const desde = Math.floor(anterior.leido);
    return (actualizaciones.instances ?? []).some(instancia => (instancia.updates ?? []).some(cambio =>
      !cambio.timeupdated || Number(cambio.timeupdated) >= desde &&
      (cambio.name !== 'configuration' || instancia.contextlevel !== 'module' ||
        Number(cambio.timeupdated) > (anterior.fechas[instancia.id] ?? 0))
    ));
  }

  const pedirCambios = (id, anterior) => ['core_course_get_updates_since', { courseid: id, since: Math.floor(anterior?.leido ?? 0) }];

  // Un pedido por curso, resueltos con una sola petición. Si uno falla, los que quedaron sin respuesta se piden aparte.
  function cambiosJuntos(sesion, cursos, copia) {
    const pedidos = cursos.map(({ id }) => pedirCambios(id, copia?.cursos[id]));
    const juntos = lote(sesion, pedidos).catch(error => {
      if (error instanceof SesionCaducada) throw error;
      return [];
    });
    return pedidos.map(async (pedido, i) => {
      const resultado = (await juntos)[i];
      return resultado ? dato(resultado) : servicio(sesion, ...pedido);
    });
  }

  async function cambioCurso(sesion, base, anterior, doc = null, pedido = servicio(sesion, ...pedirCambios(base.id, anterior))) {
    const revision = ahora();
    // Sin copia hace falta la página pase lo que pase: se pide ya, sin esperar a los cambios.
    const adelantada = !doc && !anterior?.secciones ? pagina(rutaCurso(base.id), sesion) : null;
    adelantada?.catch(() => {}); // el fallo se atiende abajo, al esperarla
    let cambios;
    let error = false;
    try {
      cambios = await pedido;
    } catch (fallo) {
      if (fallo instanceof SesionCaducada) throw fallo;
      error = true;
    }

    try {
      if (adelantada) doc = (await adelantada).doc;
      else if (!doc && cambios && huboCambios(cambios, anterior)) {
        doc = (await pagina(rutaCurso(base.id), sesion)).doc;
      }
    } catch (fallo) {
      if (fallo instanceof SesionCaducada) throw fallo;
      error = true;
      cambios = null;
    }
    const curso = doc ? cursoDe(doc, base) : { ...(anterior?.curso ?? { ...base, corto: '', ...leer.codigo('') }) };
    if (error) curso.error = true;
    else delete curso.error;
    return {
      curso, revision,
      secciones: doc ? leer.secciones(doc) : anterior?.secciones ?? null,
      fechas: cambios ? fechasDe(cambios, anterior?.fechas) : anterior?.fechas ?? {},
      leido: cambios ? revision : anterior?.leido ?? 0
    };
  }

  const archivos = new Set(['resource', 'folder', 'url', 'page']);
  function vista(copia, momento) {
    const cursos = (copia.panel?.ids ?? []).map(id => copia.cursos[id]).filter(Boolean);
    const ultimos = Object.fromEntries(cursos.map(r => [r.curso.id, Math.max(0, ...Object.values(r.fechas))]));
    const grupos = agrupar(cursos.map(r => r.curso), ultimos, momento);
    const activos = new Set(grupos.filter(g => g.activo).flatMap(g => g.cursos.map(c => c.id)));
    const subidas = cursos.filter(r => activos.has(r.curso.id)).flatMap(({ curso, fechas, secciones }) =>
      (secciones ?? []).flatMap(s => s.elementos).flatMap(({ cmid, nombre, etiqueta, url, tipo }) => {
        const fecha = fechas[cmid];
        return fecha && url && archivos.has(tipo) ? [{ cmid, nombre, etiqueta, url, fecha, cursoId: curso.id, curso: curso.nombre }] : [];
      })
    ).sort((a, b) => b.fecha - a.fecha).slice(0, 12);
    const entregas = (copia.panel?.entregas ?? []).filter(e => e.limite >= momento - 30 * dia)
      .map(e => ({ ...e, vencida: e.limite < momento }))
      .sort((a, b) => Number(a.vencida) - Number(b.vencida) || a.limite - b.limite);
    return { grupos, entregas, subidas };
  }

  function entregasDe(eventos, cursos) {
    return eventos.flatMap(evento => {
      if (evento.modulename !== 'assign' || evento.eventtype !== 'due') return [];
      const { url } = evento;
      let direccion;
      try { if (url) direccion = new URL(url, location.href); } catch { return []; }
      if (direccion?.pathname !== '/mod/assign/view.php' || !/^https?:$/.test(direccion.protocol)) return [];
      const cmid = Number(direccion.searchParams.get('id'));
      const limite = Number(evento.timesort ?? evento.timestart);
      const cursoId = Number(evento.course?.id);
      if (!Number.isSafeInteger(cmid) || cmid < 1 || !cursoId || !Number.isFinite(limite) || limite <= 0) return [];
      const registro = cursos[cursoId];
      const tarea = registro?.secciones?.flatMap(s => s.elementos).find(e => e.cmid === cmid && e.tipo === 'assign');
      const nombre = tarea?.nombre || evento.activityname || (evento.name ?? '').replace(/ está en fecha de entrega$/i, '');
      const curso = registro?.curso.nombre ?? evento.course.fullname ?? '';
      return [{ cmid, nombre, limite, cursoId, curso, url }];
    });
  }

  async function actualizarInicio(sesion, copia, panel, alAvanzar) {
    const revision = ahora();
    const version = versionCopia;
    const abierta = panelOriginal && leer.sesion(document) ? document : null; // la página cargada ya es el panel
    panelOriginal = false;
    const doc = panel?.doc ?? abierta ?? (await pagina('/my/', sesion)).doc;
    const cursos = leer.cursos(doc);
    const calendario = servicio(sesion, 'core_calendar_get_action_events_by_timesort', {
      timesortfrom: Math.floor(revision - 30 * dia), limitnum: 20
    }).catch(error => {
      if (error instanceof SesionCaducada) throw error;
      return null;
    });
    const ids = cursos.map(c => c.id);
    const cambios = {};
    const entregasCon = eventos => eventos ? entregasDe(eventos.events ?? [], cambios) : copia?.panel?.entregas ?? [];
    // Los de identificador más alto son los más nuevos: van primero.
    const orden = [...cursos].sort((a, b) => b.id - a.id);
    const lecturas = [];
    for (let i = 0; i < orden.length; i += 5) {
      const grupo = orden.slice(i, i + 5);
      const pedidos = cambiosJuntos(sesion, grupo, copia);
      lecturas.push(...grupo.map(async (curso, j) => {
        const registro = await cambioCurso(sesion, curso, copia?.cursos[curso.id], null, pedidos[j]);
        cambios[curso.id] = registro;
        if (!alAvanzar) return;
        // Se guarda ya: si se cierra la página a medias, la próxima vez sigue desde aquí.
        guardarComo(sesion.usuario, { [curso.id]: registro }, null, version).catch(() => {});
        const eventos = await calendario; // sin él, la portada diría que no hay entregas
        const leidos = Object.keys(cambios).length;
        if (leidos < ids.length) alAvanzar({ cursos: { ...cambios }, panel: { ids, entregas: entregasCon(eventos) } }, { leidos, total: ids.length });
      }));
    }
    const [eventos] = await Promise.all([calendario, ...lecturas]);
    const entregas = entregasCon(eventos);
    return guardarComo(sesion.usuario, cambios, { ids, entregas, revision }, version);
  }

  async function inicio(alActualizar) {
    const actual = leer.sesion(document);
    const panel = actual ? null : await pagina('/my/');
    const sesion = actual ?? panel.sesion;
    const copia = await leidoComo(sesion.usuario);
    let refresco = refrescos.get(sesion.usuario);
    if (!refresco) {
      const alAvanzar = !copia?.panel && alActualizar ? (parte, parcial) => alActualizar({ ...vista(parte, ahora()), parcial }) : null;
      refresco = actualizarInicio(sesion, copia, panel, alAvanzar).finally(() => {
        if (refrescos.get(sesion.usuario) === refresco) refrescos.delete(sesion.usuario);
      });
      refrescos.set(sesion.usuario, refresco);
    }
    if (!copia?.panel) return vista(await refresco, ahora());
    const anterior = vista(copia, ahora());
    const actualizacion = refresco.then(nueva => {
      const datos = vista(nueva, ahora());
      if (JSON.stringify(anterior) !== JSON.stringify(datos)) alActualizar?.(datos);
      return datos;
    });
    // La copia ya resuelta no puede propagar el fallo al arranque.
    actualizacion.catch(error => {
      if (error instanceof SesionCaducada && document.documentElement.classList.contains('umbral')) {
        location.assign('/login/index.php');
      }
    });
    Object.defineProperty(anterior, 'actualizacion', { value: actualizacion });
    return anterior;
  }

  async function curso(id) {
    id = idValido(id);
    const version = versionCopia;
    let paginaCurso;
    if (id === cursoOriginal) {
      cursoOriginal = null;
      paginaCurso = { doc: document, sesion: comprobarSesion(document) };
    } else {
      paginaCurso = await pagina(rutaCurso(id), leer.sesion(document));
    }
    const { doc, sesion } = paginaCurso;
    const copia = await leidoComo(sesion.usuario);
    const registro = await cambioCurso(sesion, { id }, copia?.cursos[id], doc);
    const guardada = await guardarComo(sesion.usuario, { [id]: registro }, null, version);
    const ids = new Set(guardada.panel ? [...guardada.panel.ids, id] : Object.keys(guardada.cursos).map(Number));
    const hermanos = [...ids].map(i => guardada.cursos[i]).filter(Boolean);
    const ultimos = Object.fromEntries(hermanos.map(r => [r.curso.id, Math.max(0, ...Object.values(r.fechas))]));
    const grupo = agrupar(hermanos.map(r => r.curso), ultimos, ahora()).find(g => g.cursos.some(c => c.id === id));
    const entregas = vista(guardada, ahora()).entregas.filter(e => e.cursoId === id && !e.vencida);
    return { curso: registro.curso, grupo, secciones: registro.secciones, fechas: registro.fechas, entregas };
  }

  async function tarea(cmid) {
    cmid = idValido(cmid);
    const { doc } = await pagina('/mod/assign/view.php?id=' + cmid, leer.sesion(document));
    const datos = leer.tarea(doc);
    return { ...datos, cmid: datos.cmid ?? cmid };
  }

  async function carpeta(cmid) {
    const { doc } = await pagina('/mod/folder/view.php?id=' + idValido(cmid), leer.sesion(document));
    return leer.carpeta(doc);
  }

  U.datos = { inicio, curso, tarea, carpeta, agrupar, borrar, SesionCaducada, _copia: { guardarComo, leidoComo } };
})();
