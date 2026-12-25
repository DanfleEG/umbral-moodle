(() => {
  const U = globalThis.Umbral ??= {};
  const texto = nodo => nodo?.textContent.replace(/\s+/g, ' ').trim() ?? '';
  const numero = valor => /^\d+$/.test(valor ?? '') && Number.isSafeInteger(+valor) && +valor > 0 ? +valor : null;
  const enlace = (nodo, atributo = 'href') => {
    try {
      const valor = nodo?.getAttribute(atributo)?.trim();
      if (!valor) return null;
      const url = new URL(valor, location.href);
      return /^https?:$/.test(url.protocol) && !url.username && !url.password ? url : null;
    } catch {
      return null;
    }
  };
  const enlaces = (nodo, selector = 'a[href]') => [...(nodo?.querySelectorAll(selector) ?? [])];
  const enlaceDeCurso = doc => enlaces(doc, '.breadcrumb a[href]').find(a => enlace(a)?.pathname === '/course/view.php');

  function sesion(doc) {
    if (doc.body?.classList.contains('notloggedin')) return null;
    const menu = enlaces(doc);
    const perfil = menu.find(a => enlace(a)?.pathname === '/user/profile.php' && enlace(a).searchParams.has('id')); // hay otro sin id
    const salir = menu.find(a => enlace(a)?.pathname === '/login/logout.php');
    const usuario = numero(enlace(perfil)?.searchParams.get('id'));
    const sesskey = enlace(salir)?.searchParams.get('sesskey');
    return usuario && sesskey ? { usuario, sesskey } : null;
  }

  function cursos(doc) {
    const lista = new Map();
    for (const a of enlaces(doc, '#region-main a[href]')) {
      const url = enlace(a);
      if (url?.pathname !== '/course/view.php' || url.hash) continue;
      const id = numero(url.searchParams.get('id'));
      const nombre = texto(a);
      if (id && nombre && !lista.has(id)) lista.set(id, { id, nombre });
    }
    return [...lista.values()];
  }

  const corto = doc => texto(enlaceDeCurso(doc));
  function codigo(sigla) {
    const partes = /^([A-Z]+\d+)-(T|P)-(\d+)$/i.exec(sigla.trim());
    return partes
      ? { codigo: partes[1].toUpperCase(), modalidad: partes[2].toUpperCase(), aula: partes[3] }
      : { codigo: null, modalidad: null, aula: null };
  }

  const permitidas = new Set('p br ul ol li strong b em i u a h3 h4 h5 table thead tbody tr th td img span div'.split(' '));
  const descartar = new Set('script style iframe object embed template svg math noscript textarea'.split(' '));
  function https(valor) {
    try { return new URL(valor).protocol === 'https:'; } catch { return false; }
  }

  function limpiar(html) {
    // La plantilla mantiene inertes las imágenes y los marcos mientras se analiza el HTML.
    const entrada = html.replace(/<\/template(?=[\s/>])/gi, '&lt;/template');
    const doc = new DOMParser().parseFromString('<!doctype html><template>' + entrada + '</template>', 'text/html');
    const origen = doc.querySelector('template').content;
    const salida = doc.createElement('template');
    const inerte = salida.content.ownerDocument;

    function copiar(padre, hijos) {
      for (const hijo of hijos) {
        if (hijo.nodeType === 3) { padre.append(hijo.data); continue; }
        if (hijo.nodeType !== 1 || descartar.has(hijo.localName)) continue;
        const nombre = hijo.localName;
        if (!permitidas.has(nombre)) { copiar(padre, hijo.childNodes); continue; }
        const atributo = nombre === 'a' ? 'href' : nombre === 'img' ? 'src' : null;
        const valor = atributo && hijo.getAttribute(atributo);
        const seguro = valor && https(valor);
        if (nombre === 'img' && !seguro) continue;
        const limpio = inerte.createElement(nombre);
        if (seguro) limpio.setAttribute(atributo, valor);
        copiar(limpio, hijo.childNodes);
        padre.append(limpio);
      }
    }
    copiar(salida.content, origen.childNodes);
    return salida.innerHTML;
  }

  const extensiones = new Set('PDF DOC DOCX XLS XLSX PPT PPTX IPYNB CSV TXT HTML HTM ZIP RAR 7Z GZ TAR ODT ODS ODP EPUB JPG JPEG PNG GIF SVG WEBP MP3 MP4 MPEG WAV R RMD PY JSON XML MD'.split(' '));
  const tipos = { folder: 'CARPETA', url: 'ENLACE', page: 'PÁGINA', assign: 'TAREA', quiz: 'CUESTIONARIO', forum: 'FORO' };
  const iconos = { pdf: 'PDF', document: 'DOC', spreadsheet: 'HOJA', powerpoint: 'PPT', text: 'TEXTO', html: 'WEB', mpeg: 'VIDEO', archive: 'ZIP' };
  function etiqueta(tipo, icono, nombre) {
    if (Object.hasOwn(tipos, tipo)) return tipos[tipo];
    if (tipo !== 'resource') return tipo.toUpperCase();
    const extension = nombre.match(/\.([a-z\d]+)\s*$/i)?.[1].toUpperCase();
    if (extensiones.has(extension)) return extension;
    const clave = icono.split('/').at(-1).replace(/-\d+.*$/, '');
    return Object.hasOwn(iconos, clave) ? iconos[clave] : 'ARCHIVO';
  }

  // Con programa, campos o vídeos incrustados, el HTML limpio no basta: hay que mostrar el original.
  const esInteractivo = nodo => !!nodo?.querySelector('script,iframe,form,input:not([type=hidden]),select,textarea,button,video,audio,object,embed,canvas,[onclick]');

  function elemento(li) {
    const tipo = [...li.classList].find(clase => clase.startsWith('modtype_'))?.slice(8) ??
      [...li.classList].find(clase => clase !== 'activity' && clase !== 'dimmed') ?? 'actividad';
    const instancia = li.querySelector('.activityinstance');
    const a = instancia?.querySelector('a[href]') ?? null;
    const url = enlace(a);
    const icono = instancia?.querySelector('img')?.getAttribute('src') ?? '';
    const rotulo = li.querySelector('.instancename')?.cloneNode(true);
    rotulo?.querySelectorAll('.accesshide').forEach(nodo => nodo.remove());
    const nombre = tipo === 'label' ? '' : texto(rotulo ?? a);
    const contenido = tipo === 'label' ? li.querySelector('.contentwithoutlink') : null;
    const html = tipo === 'label' ? limpiar(contenido?.innerHTML ?? '') : null;
    return {
      cmid: numero(li.id.match(/^module-(\d+)$/)?.[1]) ?? numero(url?.searchParams.get('id')),
      tipo, nombre, url: url ? a.getAttribute('href') : null,
      etiqueta: etiqueta(tipo, icono, nombre), html, ...(esInteractivo(contenido) && { interactivo: true })
    };
  }

  function secciones(doc) {
    return [...doc.querySelectorAll('li.section[id^="section-"]')].flatMap(li => {
      const elementos = [...li.querySelectorAll('li.activity')].map(elemento);
      const original = li.querySelector(':scope > .content > .summary');
      const resumen = limpiar(original?.innerHTML ?? '').trim(), interactivo = esInteractivo(original);
      if (!elementos.length && !interactivo && !/<img\b/i.test(resumen) &&
          !resumen.replace(/<[^>]*>|&nbsp;|&#160;/gi, '').trim()) return [];
      const nombre = texto(li.querySelector(':scope > .sectionname, :scope > .content > .sectionname')) ||
        li.getAttribute('aria-label') || '';
      return [{ id: li.id, nombre, resumen, elementos, ...(interactivo && { interactivo }) }];
    });
  }

  function archivo(a) {
    const nombre = texto(a.querySelector('.fp-filename') ?? a);
    const img = a.querySelector('img') ?? (a.previousElementSibling?.matches('img') ? a.previousElementSibling : null);
    return { nombre, url: a.getAttribute('href'), etiqueta: etiqueta('resource', img?.getAttribute('src') ?? '', nombre) };
  }

  function pluginfiles(nodo) {
    return enlaces(nodo).filter(a => /^\/pluginfile\.php(?:\/|$)/.test(enlace(a)?.pathname ?? ''));
  }

  function carpeta(doc) {
    return enlaces(doc, '.foldertree a[href], .filemanager a[href]').filter(a => enlace(a) && (
      a.querySelector('.fp-filename') || /^\/pluginfile\.php(?:\/|$)/.test(enlace(a).pathname)
    )).map(archivo);
  }

  function fila(nodo, rotulo) {
    return [...(nodo?.querySelectorAll('tr') ?? [])].find(tr => texto(tr.cells[0]) === rotulo)?.cells[1];
  }
  const valorFila = (nodo, rotulo) => texto(fila(nodo, rotulo)) || null;

  function tarea(doc) {
    const estadoTabla = doc.querySelector('.submissionstatustable');
    const feedback = doc.querySelector('.feedback');
    const intro = doc.querySelector('#intro')?.cloneNode(true);
    const enlacesAdjuntos = pluginfiles(intro);
    const adjuntos = enlacesAdjuntos.map(archivo);
    for (const a of enlacesAdjuntos) {
      const arbol = a.closest('[id^="assign_files_tree"]');
      if (arbol) arbol.remove();
      else a.remove();
    }
    const curso = enlaceDeCurso(doc);
    const formulario = doc.querySelector('.submissionaction form');
    const canonico = enlace(doc.querySelector('link[rel="canonical"]'));
    const cmidEnlace = enlaces(doc, '.breadcrumb a[href], .submissionstatustable a[href]')
      .map(a => enlace(a)).find(url => url?.pathname === '/mod/assign/view.php' &&
        !url.searchParams.has('nonjscomment') && numero(url.searchParams.get('id')));
    const estado = valorFila(estadoTabla, 'Estado de la entrega') ?? '';
    return {
      cmid: numero(formulario?.querySelector('input[name="id"]')?.value) ??
        (canonico?.pathname === '/mod/assign/view.php' ? numero(canonico.searchParams.get('id')) : null) ??
        numero(cmidEnlace?.searchParams.get('id')),
      nombre: texto(doc.querySelector('#region-main h2, [role="main"] h2')),
      instrucciones: limpiar(intro?.innerHTML ?? '').trim(),
      adjuntos, estado, entregada: estado === 'Enviado para calificar',
      limite: valorFila(estadoTabla, 'Fecha de entrega'),
      restante: valorFila(estadoTabla, 'Tiempo restante'),
      calificacion: valorFila(feedback, 'Calificación'),
      comentario: valorFila(feedback, 'Comentarios de retroalimentación'),
      entregados: pluginfiles(fila(estadoTabla, 'Archivos enviados')).map(archivo),
      puedeEntregar: Boolean(formulario),
      curso: { id: numero(enlace(curso)?.searchParams.get('id')), nombre: texto(doc.querySelector('h1')) || texto(curso) }
    };
  }

  const ACTIVIDADES = { forum: 'Foro', url: 'Enlace', page: 'Página', folder: 'Carpeta', quiz: 'Cuestionario', resource: 'Archivo', assign: 'Tarea',
    attendance: 'Asistencia', choice: 'Consulta', feedback: 'Encuesta', glossary: 'Glosario', wiki: 'Wiki', book: 'Libro', workshop: 'Taller' };
  // Título, curso y tipo de una página que Umbral no redibuja.
  function pagina(doc) {
    const encabezado = doc.querySelector('#region-main h2:not(.accesshide)');
    const curso = enlaceDeCurso(doc), id = numero(enlace(curso)?.searchParams.get('id'));
    const h1 = texto(doc.querySelector('h1'));
    const modulo = doc.body.className.match(/(?:^|\s)path-mod-([a-z]+)/)?.[1];
    return {
      encabezado, titulo: texto(encabezado) || texto(doc.querySelector('.breadcrumb li:last-child')) || h1 || doc.title,
      tipo: ACTIVIDADES[modulo] ?? null, curso: id ? { id, nombre: h1 || texto(curso) } : null
    };
  }

  U.leer = { pagina, sesion, cursos, corto, codigo, secciones, tarea, carpeta, limpiar, etiqueta };
})();
