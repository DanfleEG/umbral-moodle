(() => {
  'use strict';
  const U = globalThis.Umbral ??= {};
  const estados = new WeakMap();
  const inicio = '/my/';
  const ingreso = '/login/index.php';
  const cursoUrl = id => '/course/view.php?id=' + encodeURIComponent(id);
  const tareaUrl = id => '/mod/assign/view.php?id=' + encodeURIComponent(id);
  const formato = new Intl.DateTimeFormat('es-PE', {
    timeZone: 'America/Lima', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
    hourCycle: 'h23'
  });

  function nodo(etiqueta, clase, ...hijos) {
    const elemento = document.createElement(etiqueta);
    if (clase) elemento.className = clase;
    for (const hijo of hijos.flat(Infinity)) {
      if (hijo == null) continue;
      if (typeof hijo === 'string') {
        const texto = document.createTextNode('');
        texto.textContent = hijo;
        elemento.append(texto);
      } else elemento.append(hijo);
    }
    return elemento;
  }

  const icono = nombre => U.iconos.interfaz(nombre);
  const glifo = etiqueta => U.iconos.archivo(etiqueta || 'ARCHIVO');
  const titulo = texto => nodo('h2', 'title', texto);
  const fechaValida = fecha => Number.isFinite(fecha) && fecha > 0 && Number.isFinite(new Date(fecha * 1000).getTime());
  const normal = texto => (texto || '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
  const tipo = elemento => elemento.etiqueta || 'ARCHIVO';

  function fechaTexto(fecha) {
    if (!fechaValida(fecha)) return 'Sin fecha';
    const instante = new Date(fecha * 1000);
    const texto = nodo('time', '', formato.format(instante));
    texto.dateTime = instante.toISOString();
    return texto;
  }

  function enlace(url, clase, ...hijos) {
    const a = nodo('a', clase, hijos);
    a.setAttribute('href', url);
    return a;
  }

  function boton(clase, texto, accion) {
    const b = nodo('button', clase, texto);
    b.type = 'button';
    b.addEventListener('click', accion);
    return b;
  }

  function urlSegura(url) {
    if (!url) return null;
    try {
      const destino = new URL(url, document.baseURI);
      return ['https:', 'http:'].includes(destino.protocol) ? url : null;
    } catch {
      return null;
    }
  }

  function esRutaAula(url) {
    const destino = new URL(url, document.baseURI);
    if (destino.origin !== location.origin) return false;
    if (destino.pathname === '/my/' || destino.pathname === '/') return true;
    return ['/course/view.php', '/mod/assign/view.php'].includes(destino.pathname) &&
      /^\d+$/.test(destino.searchParams.get('id') || '') && !destino.searchParams.has('action');
  }

  function abrirArchivo(archivo, texto) {
    const url = urlSegura(archivo.url);
    if (!url) return null;
    const a = enlace(url, 'download flex', icono(texto === 'Descargar' ? 'download' : 'arrow'), nodo('span', '', texto));
    a.setAttribute('aria-label', texto + ' ' + archivo.nombre);
    if (!(archivo.tipo === 'assign' && esRutaAula(url))) {
      a.target = '_blank';
      a.rel = 'noopener';
    }
    return a;
  }

  function contenidoLimpio(html) {
    const plantilla = nodo('template');
    plantilla.innerHTML = U.leer.limpiar(html || '');
    return plantilla.content;
  }

  function soloTexto(html) {
    if (!html) return '';
    if (!U.leer?.limpiar) return html;
    const limpio = contenidoLimpio(html);
    limpio.querySelectorAll('br').forEach(br => br.replaceWith('\n'));
    limpio.querySelectorAll('p,div,li,tr,h3,h4,h5').forEach(bloque => bloque.append('\n'));
    return limpio.textContent.trim();
  }

  function instrucciones(html) {
    const contenido = nodo('div', 'instrucciones');
    if (!U.leer?.limpiar) {
      contenido.textContent = html || 'Sin instrucciones.';
      return contenido;
    }
    contenido.append(contenidoLimpio(html));
    contenido.querySelectorAll('a[href]').forEach(a => {
      const url = urlSegura(a.getAttribute('href'));
      if (!url) a.removeAttribute('href');
      else if (!esRutaAula(url)) {
        a.target = '_blank';
        a.rel = 'noopener';
      }
    });
    if (!contenido.childNodes.length) contenido.textContent = 'Sin instrucciones.';
    return contenido;
  }

  // Marca lo que rodea a un nodo, hasta <body>, para ocultarlo con CSS sin mover nada.
  function aislar(centro) {
    const { body } = centro.ownerDocument;
    for (let n = centro; n !== body; n = n.parentElement) {
      if (n !== centro) n.setAttribute('data-umbral-paso', '');
      for (const h of n.parentElement.children) if (h !== n && !h.matches('script,style,link,[role=alert],[role=dialog]')) h.setAttribute('data-umbral-oculto', '');
    }
  }

  // Módulos con programa propio (consultas de notas, vídeos…): la página original en un marco que solo deja ver ese trozo.
  // Así corren tal como los hizo el profesor y no se mezclan con Umbral.
  function original(cursoId, selector, html) {
    const marco = nodo('iframe', 'marco-original');
    marco.title = 'Contenido interactivo del curso';
    marco.loading = 'lazy';
    marco.src = cursoUrl(cursoId);
    const aviso = nodo('p', 'muted', 'Cargando contenido interactivo…');
    aviso.setAttribute('role', 'status');
    const caja = nodo('div', 'interactivo', aviso, marco);
    marco.addEventListener('load', () => {
      const doc = marco.contentDocument, centro = doc?.querySelector(selector);
      if (!centro) {
        caja.replaceChildren(instrucciones(html), nodo('p', 'aviso', 'Esta parte solo funciona en la página del aula.'),
          boton('download', 'Ver original', () => U.original?.()));
        return;
      }
      const estilo = doc.createElement('style');
      estilo.textContent = `[data-umbral-oculto]{display:none!important}
        [data-umbral-paso]{display:block!important;float:none!important;position:static!important;width:auto!important;max-width:none!important;min-height:0!important;margin:0!important;padding:0!important;border:0!important;background:none!important;box-shadow:none!important}
        html,body{margin:0!important;padding:0!important;min-width:0!important;min-height:0!important;height:auto!important;background:#fff!important}
        [data-umbral-centro]{display:flow-root!important;margin:0!important;padding:16px!important;overflow-x:auto}`;
      const base = doc.createElement('base');
      base.target = '_top'; // sus enlaces abren la página entera, no dentro del marco
      doc.head.append(estilo, base);
      centro.setAttribute('data-umbral-centro', '');
      aislar(centro);
      const medir = () => { marco.style.height = Math.ceil(centro.getBoundingClientRect().height) + 'px'; };
      new ResizeObserver(medir).observe(centro);
      medir();
      aviso.remove();
    });
    return caja;
  }

  // Las páginas personales del menú de Moodle 3.3. Salir usa el enlace de la propia página, que lleva la clave de la sesión;
  // sin ella, Moodle pide confirmar.
  function cuenta(raiz) {
    const salir = document.querySelector('a[href*="/login/logout.php"]')?.href ?? '/login/logout.php';
    const menu = nodo('details', 'cuenta', nodo('summary', '', 'Mi cuenta', icono('down')),
      nodo('ul', '', [['Perfil', '/user/profile.php'], ['Calificaciones', '/grade/report/overview/index.php'], ['Mensajes', '/message/index.php'],
        ['Calendario', '/calendar/view.php?view=month'], ['Archivos privados', '/user/files.php'], ['Preferencias', '/user/preferences.php'],
        ['Cerrar sesión', salir]].map(([texto, url]) => nodo('li', '', enlace(url, '', texto)))));
    menu.addEventListener('keydown', e => {
      if (e.key !== 'Escape' || !menu.open) return;
      menu.open = false;
      menu.firstChild.focus();
    });
    // composedPath: fuera del shadow DOM, el destino del clic siempre parece <umbral-app>.
    raiz.ownerDocument.addEventListener('click', e => { if (!e.composedPath().includes(menu)) menu.open = false; });
    return menu;
  }

  function montar(raiz, publica) {
    const marca = enlace(inicio, 'marca brand', icono('marca'), 'Umbral');
    const irInicio = enlace(inicio, '', 'Inicio');
    const nav = nodo('nav', 'navegacion', irInicio,
      enlace(inicio + '#cursos', '', 'Mis cursos'), enlace(inicio + '#entregas', '', 'Entregas'));
    nav.setAttribute('aria-label', 'Principal');
    const tema = nodo('select', 'tema', nodo('option', '', 'Tron'), nodo('option', '', 'Cyberpunk'));
    tema.options[0].value = 'tron';
    tema.options[1].value = 'ciudad';
    tema.setAttribute('aria-label', 'Tema visual');
    tema.addEventListener('change', () => U.cambiarTema?.(tema.value));
    const original = boton('original', 'Ver original', () => U.original?.());
    const barra = nodo('header', 'barra', marca, publica ? null : nav,
      nodo('div', 'preferencias flex', tema, original, publica ? enlace(ingreso, 'entrar', 'Entrar') : cuenta(raiz)));
    const main = nodo('main', 'contenido');
    main.tabIndex = -1;
    const salto = boton('skip', 'Saltar al contenido', () => main.focus());
    barra.prepend(salto);
    raiz.append(barra, main);
    const estado = { main, tema, irInicio, cielo: null, parar: null };
    estados.set(raiz, estado);
    U.estelas?.montar(main);
    return estado;
  }

  function temaActual(raiz) {
    return raiz.host.dataset.tema ?? U.tema?.() ?? 'tron';
  }

  function pararFondo(estado) {
    estado.parar?.();
    estado.parar = null;
  }

  function fondo(raiz) {
    const estado = estados.get(raiz);
    if (!estado) return;
    const tema = temaActual(raiz);
    estado.tema.value = tema;
    if (tema !== 'tron') pararFondo(estado);
    else if (!estado.parar && estado.cielo && U.motos) estado.parar = U.motos.montar(estado.cielo);
  }

  function cielo(...hijos) {
    return nodo('div', 'cielo sky', nodo('div', 'wrap hero', hijos), nodo('div', 'tear'));
  }

  function etiqueta(texto, clase = '') {
    return nodo('span', 'flag mono ' + clase, texto);
  }

  function demora(limite) {
    const minutos = Math.max(0, Math.ceil((limite - Date.now() / 1000) / 60));
    const dias = Math.floor(minutos / 1440);
    const horas = Math.floor(minutos / 60);
    return dias > 0 ? dias + ' d ' + horas % 24 + ' h' :
      [horas ? horas + ' h' : '', minutos % 60 + ' min'].filter(Boolean).join(' ');
  }

  function portada(proxima) {
    if (!proxima) return cielo(nodo('div', 'portada panel dispone',
      etiqueta('Entregas'), nodo('h1', 'headline', 'Sin entregas pendientes'),
      enlace(inicio + '#cursos', 'btn flex', 'Mis cursos', icono('next'))));
    return cielo(nodo('div', 'portada panel exige',
      nodo('div', 'lead flex', etiqueta('Próxima entrega', 'pendiente'),
        enlace(cursoUrl(proxima.cursoId), 'flex', proxima.curso, icono('arrow'))),
      nodo('h1', 'headline', proxima.nombre),
      nodo('div', 'count flex', icono('clock'),
        nodo('div', '', nodo('span', 'mono', 'Faltan'), nodo('strong', '', demora(proxima.limite))),
        nodo('div', '', nodo('span', 'mono', 'Fecha límite'), fechaTexto(proxima.limite))),
      enlace(tareaUrl(proxima.cmid), 'btn primary flex', 'Ver tarea', icono('next'))));
  }

  function subidas(lista, parcial) {
    const subir = nodo('section', 'wrap subidas recent');
    const pagina = nodo('div', 'latest');
    pagina.setAttribute('aria-live', 'polite');
    let desde = 0;
    const anterior = boton('', icono('previous'), () => mostrar(desde - 3));
    const siguiente = boton('', icono('right'), () => mostrar(desde + 3));
    anterior.setAttribute('aria-label', 'Subidas más recientes');
    siguiente.setAttribute('aria-label', 'Subidas anteriores');
    function mostrar(posicion) {
      desde = posicion;
      pagina.replaceChildren(...lista.slice(desde, desde + 3).map(archivo => nodo('article', 'panel dispone upload',
        nodo('div', 'meta mono', fechaTexto(archivo.fecha), nodo('b', '', tipo(archivo))),
        nodo('div', 'fileline flex', glifo(tipo(archivo)), nodo('div', '',
          nodo('h3', '', archivo.nombre), enlace(cursoUrl(archivo.cursoId), 'course-link', archivo.curso, icono('arrow')))),
        abrirArchivo(archivo, 'Abrir'))));
      anterior.disabled = desde === 0;
      siguiente.disabled = desde + 3 >= lista.length;
    }
    subir.append(nodo('div', 'bar flex', titulo('Subido o actualizado'),
      lista.length > 3 ? nodo('div', 'pager flex', anterior, siguiente) : null));
    if (lista.length) {
      subir.append(pagina);
      mostrar(0);
    } else subir.append(nodo('p', 'vacio', parcial ? 'Buscando lo último…' : 'Sin subidas recientes.'));
    return subir;
  }

  function modalidad(curso) {
    const nombre = { T: 'Teoría', P: 'Práctica' }[curso.modalidad] || 'Curso';
    return curso.aula ? nombre + ' ' + curso.aula : nombre;
  }

  function filaCurso(grupo, entregas, ultimaPorCurso) {
    const cursos = grupo.cursos;
    const subido = curso => ultimaPorCurso.get(curso.id) ?? 0;
    const primero = cursos.reduce((elegido, curso) => subido(curso) > subido(elegido) ? curso : elegido);
    const proxima = entregas.find(entrega => cursos.some(curso => curso.id === entrega.cursoId));
    const conError = cursos.filter(curso => curso.error);
    const modalidades = cursos.length === 1 && !primero.modalidad ? primero.corto :
      cursos.map(modalidad).join(' / ');
    return nodo('article', 'course grid panel dispone',
      nodo('div', '', enlace(cursoUrl(primero.id), 'curso-enlace', nodo('h3', '', grupo.nombre)),
        modalidades ? nodo('span', 'muted', modalidades) : null,
        grupo.error || conError.length ? nodo('p', 'aviso',
          conError.length && conError.length < cursos.length ?
            'Sin actualizar: ' + conError.map(modalidad).join(' / ') + '.' : 'No se pudo actualizar el curso.') : null),
      nodo('div', '', nodo('small', '', 'Última actividad'),
        fechaValida(grupo.ultimo) ? fechaTexto(grupo.ultimo) : 'Sin actividad'),
      nodo('div', '', nodo('small', '', 'Próxima entrega'),
        proxima ? enlace(tareaUrl(proxima.cmid), '', fechaTexto(proxima.limite)) : '—'),
      nodo('span', 'flecha-curso', icono('arrow')));
  }

  function seccionInicio(datos, futuras) {
    const ultimas = new Map();
    for (const subida of datos.subidas) {
      if (fechaValida(subida.fecha)) ultimas.set(subida.cursoId, Math.max(subida.fecha, ultimas.get(subida.cursoId) || 0));
    }
    const cursos = nodo('section', 'cursos', titulo('Mis cursos'),
      nodo('div', 'grid headings mono', nodo('span', '', 'Curso'), nodo('span', '', 'Última actividad'),
        nodo('span', '', 'Próxima entrega')));
    cursos.id = 'cursos';
    cursos.tabIndex = -1;
    const activos = datos.grupos.filter(grupo => grupo.activo);
    const anteriores = datos.grupos.filter(grupo => !grupo.activo);
    cursos.append(...activos.map(grupo => filaCurso(grupo, futuras, ultimas)));
    if (datos.parcial) {
      const avance = nodo('p', 'resumen', `Leyendo tus cursos: ${datos.parcial.leidos} de ${datos.parcial.total}`);
      avance.setAttribute('role', 'status');
      cursos.append(avance);
    } else if (!activos.length) cursos.append(nodo('p', 'vacio', 'Sin cursos con actividad reciente.'));
    if (anteriores.length) cursos.append(nodo('details', '',
      nodo('summary', 'flex', icono('archive'), 'Sin actividad reciente', icono('down')),
      anteriores.map(grupo => filaCurso(grupo, futuras, ultimas))));

    const lista = [...datos.entregas].sort((a, b) => Number(a.vencida) - Number(b.vencida) || a.limite - b.limite);
    const entregas = nodo('section', 'entregas', titulo('Entregas'),
      lista.length ? nodo('div', 'tasks panel dispone', lista.map(entrega =>
        enlace(tareaUrl(entrega.cmid), 'assignment flex panel exige' + (entrega.vencida ? ' vencida' : ''),
          nodo('div', '', nodo('b', 'mono', entrega.vencida ? 'Venció' : 'Pendiente', ' · ', fechaTexto(entrega.limite)),
            nodo('h3', '', entrega.nombre), nodo('span', '', entrega.curso)), icono(entrega.vencida ? 'clock' : 'right')))) :
        nodo('p', 'vacio', 'Sin entregas en el calendario.'));
    entregas.id = 'entregas';
    entregas.tabIndex = -1;
    return nodo('div', 'zona-cursos', nodo('div', 'wrap columns', cursos, entregas));
  }

  function pintarInicio(datos) {
    const futuras = datos.entregas.filter(item => !item.vencida && fechaValida(item.limite))
      .sort((a, b) => a.limite - b.limite);
    const recientes = [...datos.subidas].sort((a, b) => b.fecha - a.fecha);
    return { proxima: futuras[0], resto: [subidas(recientes, datos.parcial), seccionInicio(datos, futuras)] };
  }

  function carpeta(elemento, subida) {
    const detalle = nodo('details', 'carpeta');
    const lista = nodo('div', 'carpeta-dentro');
    lista.setAttribute('aria-live', 'polite');
    detalle.append(nodo('summary', 'flex', glifo(tipo(elemento)),
      nodo('span', '', elemento.nombre), subida, icono('down')), lista);
    let cargando = false;
    let resuelta = false;
    detalle.addEventListener('toggle', async () => {
      if (!detalle.open || cargando || resuelta) return;
      cargando = true;
      lista.textContent = 'Cargando carpeta…';
      try {
        const archivos = await U.datos.carpeta(elemento.cmid);
        lista.replaceChildren(archivos.length ? nodo('ul', '', archivos.map(archivo => nodo('li', 'flex',
          glifo(tipo(archivo)), nodo('span', '', archivo.nombre), abrirArchivo(archivo, 'Descargar')))) :
          nodo('p', '', 'La carpeta está vacía.'));
        resuelta = true;
      } catch {
        lista.replaceChildren(nodo('p', 'aviso', 'No se pudo cargar la carpeta.'),
          nodo('p', '', 'Ciérrala y vuelve a abrirla para reintentar.'),
          abrirArchivo(elemento, 'Abrir en Moodle'));
      } finally {
        cargando = false;
      }
    });
    return detalle;
  }

  function filaArchivo(elemento, fechas, cursoId) {
    if (elemento.interactivo && elemento.cmid != null) {
      return nodo('li', 'archivo texto-profesor', original(cursoId, `#module-${elemento.cmid} .contentwithoutlink`, elemento.html));
    }
    if (elemento.tipo === 'label') {
      return nodo('li', 'archivo texto-profesor', instrucciones(elemento.html || elemento.nombre)); // con sus enlaces
    }
    const fecha = fechas?.[elemento.cmid];
    const subida = fechaValida(fecha) ? nodo('div', 'actualizado muted', fechaTexto(fecha)) : null;
    if (elemento.tipo === 'folder' && elemento.cmid != null) {
      return nodo('li', 'archivo archivo-carpeta', carpeta(elemento, subida));
    }
    const accion = elemento.tipo === 'resource' ? 'Descargar' : elemento.tipo === 'assign' ? 'Ver tarea' : 'Abrir';
    return nodo('li', 'archivo',
      nodo('div', 'fileline flex', glifo(tipo(elemento)), nodo('span', '', elemento.nombre)),
      subida, abrirArchivo(elemento, accion));
  }

  // Se crea todo una vez y el buscador oculta lo que no coincide: así no se recargan los módulos ni se cierran las carpetas.
  function listar(secciones, fechas, cursoId) {
    return secciones.map(seccion => {
      const filas = seccion.elementos.map(elemento => ({
        fila: filaArchivo(elemento, fechas, cursoId), tipo: tipo(elemento),
        nombre: normal(elemento.tipo === 'label' ? soloTexto(elemento.html) || elemento.nombre : elemento.nombre)
      }));
      const resumen = seccion.interactivo ? original(cursoId, `#${seccion.id} > .content > .summary`, seccion.resumen) :
        seccion.resumen ? instrucciones(seccion.resumen) : null;
      return { filas, parte: nodo('section', 'seccion', nodo('h3', 'week', seccion.nombre),
        resumen ? nodo('div', 'resumen', resumen) : null,
        filas.length ? nodo('ul', 'lista-archivos', filas.map(({ fila }) => fila)) : null) };
    });
  }

  function filtrar(lista, campo, selector, vacio, anuncio) {
    const consulta = normal(campo.value.trim());
    const filtrando = Boolean(consulta || selector.value);
    let total = 0;
    for (const { filas, parte } of lista) {
      let visibles = 0;
      for (const { fila, tipo, nombre } of filas) {
        fila.hidden = Boolean(selector.value && tipo !== selector.value) || !nombre.includes(consulta);
        if (!fila.hidden) visibles++;
      }
      parte.hidden = filtrando && !visibles;
      total += visibles;
    }
    vacio.hidden = !filtrando || total > 0;
    anuncio.textContent = total + (total === 1 ? ' elemento' : ' elementos');
  }

  function pintarCurso({ curso, grupo, secciones, fechas, entregas = [] }) {
    const otros = grupo?.cursos || [];
    const panel = nodo('section', 'wrap materiales files');
    if (otros.length > 1) {
      const pestanas = nodo('nav', 'pestanas flex', otros.map(item => {
        const a = enlace(cursoUrl(item.id), 'btn', modalidad(item));
        if (item.id === curso.id) a.setAttribute('aria-current', 'page');
        return a;
      }));
      pestanas.setAttribute('aria-label', 'Modalidad del curso');
      panel.append(pestanas);
    }
    const elementos = secciones.flatMap(seccion => seccion.elementos);
    const tipos = [...new Set(elementos.map(tipo))].sort((a, b) => a.localeCompare(b, 'es'));
    const campo = nodo('input', 'buscador');
    campo.type = 'search';
    campo.placeholder = 'Buscar materiales';
    campo.setAttribute('aria-label', 'Buscar materiales');
    const selector = nodo('select', '', nodo('option', '', 'Todos los tipos'), tipos.map(etiqueta => nodo('option', '', etiqueta)));
    selector.options[0].value = '';
    selector.setAttribute('aria-label', 'Filtrar por tipo');
    const lista = listar(secciones, fechas, curso.id);
    const vacio = nodo('p', 'vacio', 'No se encontraron materiales.');
    const resultados = nodo('div', 'resultados', lista.map(({ parte }) => parte), vacio);
    const anuncio = nodo('p', 'sr');
    anuncio.setAttribute('role', 'status');
    const herramientas = nodo('div', 'tools flex', nodo('label', 'search flex', icono('search'), campo), selector);
    herramientas.setAttribute('role', 'search');
    herramientas.setAttribute('aria-label', 'Materiales del curso');
    panel.append(nodo('div', 'bar flex', titulo('Materiales'), elementos.length ? herramientas : null));
    if (curso.error) panel.append(nodo('p', 'aviso', 'No se pudo actualizar el curso.'));
    const tieneMateriales = elementos.some(elemento => !['forum', 'label', 'assign', 'quiz'].includes(elemento.tipo));
    if (!tieneMateriales) panel.append(nodo('p', 'vacio', 'Sin materiales todavía'));
    // Solo las que aún no vencen; el resto está en su sección.
    if (entregas.length) panel.prepend(nodo('div', 'accesos-tareas', entregas.map(entrega =>
      enlace(tareaUrl(entrega.cmid), 'ribbon panel exige flex', icono('calendar'),
        nodo('span', 'mono', fechaTexto(entrega.limite)), nodo('strong', '', entrega.nombre), icono('next')))));
    panel.append(resultados, anuncio);
    const buscar = () => filtrar(lista, campo, selector, vacio, anuncio);
    campo.addEventListener('input', buscar);
    selector.addEventListener('change', buscar);
    buscar();

    return [cielo(enlace(inicio, 'back flex', icono('back'), 'Mis cursos'), nodo('h1', 'headline', curso.nombre),
      nodo('p', 'tag mono', [curso.codigo, modalidad(curso)].filter(Boolean).join(' / '))), panel];
  }

  function adjuntos(nombre, archivos) {
    if (!archivos?.length) return null;
    return nodo('div', 'adjuntos', nodo('h3', '', nombre), nodo('ul', '', archivos.map(archivo =>
      nodo('li', 'flex', glifo(tipo(archivo)), nodo('span', '', archivo.nombre), abrirArchivo(archivo, 'Descargar')))));
  }

  function pintarTarea(tarea) {
    const camino = tarea.curso ? enlace(cursoUrl(tarea.curso.id), 'back flex', icono('back'), tarea.curso.nombre) :
      enlace(inicio, 'back flex', icono('back'), 'Inicio');
    const datos = [
      ['Fecha límite', tarea.limite || 'Sin fecha límite'],
      ['Tiempo restante', tarea.restante],
      ['Estado', tarea.estado || (tarea.entregada ? 'Entregado' : 'Pendiente')],
      ['Calificación', tarea.calificacion],
      ['Comentario', tarea.comentario]
    ].filter(([, valor]) => valor != null && valor !== '');
    const estado = nodo('aside', 'status panel ' + (tarea.entregada ? 'dispone' : 'exige'),
      nodo('h2', 'flex', icono(tarea.entregada ? 'check' : 'calendar'), 'Entrega'),
      nodo('dl', '', datos.map(([nombre, valor]) => nodo('div', '', nodo('dt', 'mono', nombre), nodo('dd', '', valor)))),
      adjuntos('Archivos entregados', tarea.entregados),
      tarea.puedeEntregar ? enlace(tareaUrl(tarea.cmid) + '&action=editsubmission',
        'entregar btn primary flex', icono('upload'), tarea.entregada ? 'Cambiar entrega en Moodle' : 'Entregar en Moodle') : null);
    return [cielo(camino, nodo('h1', 'headline', tarea.nombre), nodo('p', 'tag mono ' + (tarea.entregada ? 'dispone' : 'exige'), 'Tarea')),
      nodo('div', 'wrap columns task-layout tarea', nodo('section', 'content panel dispone',
        titulo('Instrucciones'), instrucciones(tarea.instrucciones), adjuntos('Archivos adjuntos', tarea.adjuntos)), estado)];
  }

  function pintarPagina({ titulo, tipo, curso, publica, acceso, portada }) {
    if (acceso) return [cielo(nodo('div', 'portada', etiqueta('Aula virtual UNALM'), nodo('h1', 'headline', 'Entra a tu aula'),
      nodo('p', '', 'Usa tu cuenta de siempre. Tu contraseña va directo al aula: Umbral no la lee ni la guarda.')))];
    if (publica && portada) return [cielo(nodo('div', 'portada', etiqueta('Universidad Nacional Agraria La Molina'), nodo('h1', 'headline', 'Aula virtual'),
      enlace(ingreso, 'btn primary flex', 'Entrar', icono('next'))))];
    return [cielo(curso ? enlace(cursoUrl(curso.id), 'back flex', icono('back'), curso.nombre) : enlace(inicio, 'back flex', icono('back'), 'Inicio'),
      nodo('h1', 'headline' + (titulo.length > 45 ? ' largo' : ''), titulo), tipo ? nodo('p', 'tag mono', tipo) : null)];
  }

  function pintar(raiz, ruta, datos) {
    const estado = estados.get(raiz) || montar(raiz, datos?.publica);
    const { main, irInicio } = estado;
    const esInicio = ruta.nombre === 'inicio';
    const nuevo = esInicio && datos ? pintarInicio(datos) : null;
    const clave = nuevo && JSON.stringify(nuevo.proxima ?? null);
    if (nuevo && estado.clave === clave) {
      // Misma portada: se cambia solo lo de abajo, para no reiniciar el fondo ni quitarle el foco a quien ya está usando la página.
      const [portadaActual, ...resto] = main.children;
      if (datos.parcial && resto.some(parte => parte.contains(raiz.activeElement))) return;
      resto.forEach(parte => parte.remove());
      portadaActual.after(...nuevo.resto);
      return;
    }
    estado.clave = clave;
    pararFondo(estado);
    const grande = esInicio || datos?.acceso || (datos?.publica && datos.portada);
    main.classList.toggle('inner', !grande);
    main.classList.toggle('acceso', !!datos?.acceso);
    main.classList.toggle('marco', ruta.nombre === 'pagina');
    main.classList.toggle('is-task', ruta.nombre === 'tarea');
    if (esInicio) irInicio.setAttribute('aria-current', 'page');
    else irInicio.removeAttribute('aria-current');
    if (datos == null) main.replaceChildren(cielo(nodo('p', 'cargando', esInicio ? 'Leyendo tus cursos… La primera vez puede tardar medio minuto.' : 'Cargando…')));
    else if (esInicio) main.replaceChildren(portada(nuevo.proxima), ...nuevo.resto);
    else if (ruta.nombre === 'curso') main.replaceChildren(...pintarCurso(datos));
    else if (ruta.nombre === 'pagina') main.replaceChildren(...pintarPagina(datos));
    else main.replaceChildren(...pintarTarea(datos));
    main.setAttribute('aria-busy', String(datos == null));
    estado.cielo = main.firstElementChild;
    fondo(raiz);
    if (esInicio && datos && ['#cursos', '#entregas'].includes(location.hash)) {
      const destino = main.querySelector(location.hash);
      destino.focus({ preventScroll: true });
      destino.scrollIntoView();
    }
  }

  U.pantallas = { pintar, fondo, aislar };
})();
