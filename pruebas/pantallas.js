(() => {
  'use strict';
  const U = globalThis.Umbral ??= {};
  const ahora = Math.floor(Date.now() / 1000);
  const cursoT = { id: 5, nombre: 'Tecnología de datos', corto: 'XX1234-T-0101', codigo: 'XX1234', modalidad: 'T', aula: '0101' };
  const cursoP = { ...cursoT, id: 6, corto: 'XX1234-P-0102', modalidad: 'P', aula: '0102' };
  const grupo = { clave: 'XX1234', nombre: cursoT.nombre, cursos: [cursoT, cursoP], ultimo: ahora - 300, activo: true };
  const foro = { cmid: 11, tipo: 'forum', nombre: 'Avisos', url: '/mod/forum/view.php?id=11', etiqueta: 'FORO' };
  const pdf = { cmid: 12, tipo: 'resource', nombre: 'Sesión 2', url: '/mod/resource/view.php?id=12', etiqueta: 'PDF' };
  const desconocido = { cmid: 13, tipo: 'externo', nombre: 'Asistencia', url: null, etiqueta: 'ASISTENCIA' };
  const label = { cmid: 14, tipo: 'label', nombre: 'Texto del profesor', url: null, etiqueta: 'TEXTO', html: '<p>Revisen <strong>los datos</strong>.</p>' };
  const asignacion = { cmid: 9, tipo: 'assign', nombre: 'Trabajo de campo', url: '/mod/assign/view.php?id=9', etiqueta: 'TAREA' };
  const carpeta = { cmid: 15, tipo: 'folder', nombre: 'Datos de práctica', url: '/mod/folder/view.php?id=15', etiqueta: 'CARPETA' };
  const curso = (elementos, detalle = cursoT) => ({
    curso: detalle, grupo, fechas: { 12: ahora - 300 },
    secciones: [{ id: 'tema-1', nombre: 'Tema 1', resumen: '', elementos }]
  });
  const futuro = {
    cmid: 9, nombre: 'Trabajo de campo', limite: ahora + 3600, cursoId: 6, curso: cursoP.nombre,
    url: '/mod/assign/view.php?id=9', vencida: false
  };
  const vencida = { ...futuro, cmid: 10, nombre: 'Control anterior', limite: ahora - 3600, vencida: true };
  const subida = { cmid: 12, nombre: 'Sesión 2', etiqueta: 'PDF', url: '/mod/resource/view.php?id=12', fecha: ahora - 300, cursoId: 6, curso: cursoP.nombre };
  const datosInicio = (entregas = [], grupos = [grupo], subidas = []) => ({ grupos, entregas, subidas });
  const tarea = {
    cmid: 9, nombre: 'Trabajo de campo', instrucciones: '<p>Analiza <strong>las muestras</strong>.</p>',
    adjuntos: [], estado: 'Pendiente', entregada: false, limite: 'Viernes, 23:59', restante: '1 hora',
    calificacion: null, comentario: null, entregados: [], puedeEntregar: true, curso: cursoT
  };
  const ruta = nombre => ({ nombre });

  function host(doc = document) {
    const elemento = doc.createElement('umbral-app');
    elemento.dataset.tema = 'tron';
    doc.body.append(elemento);
    return elemento.attachShadow({ mode: 'open' });
  }

  function conRaiz(nombre, fn) {
    prueba(nombre, async () => {
      const raiz = host();
      try {
        await fn(raiz);
      } finally {
        raiz.host.dataset.tema = 'ciudad';
        U.pantallas.fondo(raiz);
        raiz.host.remove();
      }
    });
  }

  function texto(raiz, selector) {
    return raiz.querySelector(selector).textContent.trim();
  }

  conRaiz('Inicio sin entregas y calendario con vencidas', raiz => {
    U.pantallas.pintar(raiz, ruta('inicio'), datosInicio());
    igual(texto(raiz, '.hero h1'), 'Sin entregas pendientes');
    U.pantallas.pintar(raiz, ruta('inicio'), datosInicio([vencida]));
    igual(texto(raiz, '.hero h1'), 'Sin entregas pendientes');
    U.pantallas.pintar(raiz, ruta('inicio'), datosInicio([vencida, futuro]));
    igual(texto(raiz, '.hero h1'), futuro.nombre);
    igual(texto(raiz, '.entregas').includes('Venció'), true);
  });

  conRaiz('Cursos agrupados, aviso parcial y paginador de subidas', raiz => {
    const parcial = { ...grupo, activo: false, cursos: [{ ...cursoT, error: true }, cursoP] };
    const subidas = Array.from({ length: 4 }, (_, i) => ({ ...subida, nombre: 'Subida ' + i, fecha: subida.fecha - i }));
    U.pantallas.pintar(raiz, ruta('inicio'), datosInicio([], [parcial], subidas));
    igual(raiz.querySelector('.curso-enlace').getAttribute('href'), '/course/view.php?id=6');
    igual(texto(raiz, '.course .aviso').includes('Teoría 0101'), true);
    igual(raiz.querySelectorAll('.upload').length, 3);
    raiz.querySelector('[aria-label="Subidas anteriores"]').click();
    igual(raiz.querySelectorAll('.upload').length, 1);
    igual(texto(raiz, '.upload h3'), 'Subida 3');
  });

  conRaiz('Un curso con solo el foro informa que no tiene materiales', raiz => {
    U.pantallas.pintar(raiz, ruta('curso'), curso([foro]));
    igual(texto(raiz, '.materiales').includes('Sin materiales todavía'), true);
    igual(raiz.querySelectorAll('.archivo:not([hidden])').length, 1);
    igual(texto(raiz, '.archivo').includes('Avisos'), true);
  });

  conRaiz('El curso conserva todos los tipos y combina búsqueda y filtro', raiz => {
    const elementos = [foro, pdf, desconocido, label, asignacion, carpeta];
    U.pantallas.pintar(raiz, ruta('curso'), curso(elementos));
    igual(raiz.querySelectorAll('.archivo:not([hidden])').length, elementos.length);
    igual([...raiz.querySelectorAll('.pestanas a')].map(a => a.textContent), ['Teoría 0101', 'Práctica 0102']);
    igual(raiz.querySelector('.pestanas [aria-current]').getAttribute('href'), '/course/view.php?id=5');
    igual(texto(raiz, '.texto-profesor'), 'Revisen los datos.');
    igual(texto(raiz, '.texto-profesor strong'), 'los datos'); // conserva formato y enlaces
    igual(raiz.querySelector('[aria-label="Abrir Asistencia"]'), null);
    const enlace = raiz.querySelector('[aria-label="Descargar Sesión 2"]');
    igual([enlace.target, enlace.rel], ['_blank', 'noopener']);
    igual(raiz.querySelector('[aria-label="Ver tarea Trabajo de campo"]').target, '');
    const buscar = raiz.querySelector('.buscador');
    buscar.value = 'sesion 2';
    buscar.dispatchEvent(new Event('input'));
    igual(raiz.querySelectorAll('.archivo:not([hidden])').length, 1);
    const filtro = raiz.querySelector('.tools select');
    igual([...filtro.options].map(opcion => opcion.value).includes('XLSX'), false);
    filtro.value = 'FORO';
    filtro.dispatchEvent(new Event('change'));
    igual(raiz.querySelectorAll('.archivo:not([hidden])').length, 0);
  });

  conRaiz('Los nombres se muestran literalmente y las instrucciones se limpian', raiz => {
    const nombre = '<img src=x onerror=alert(1)>';
    U.pantallas.pintar(raiz, ruta('curso'), curso([pdf], { ...cursoT, nombre }));
    igual(raiz.querySelectorAll('.hero img').length, 0);
    igual(texto(raiz, '.hero h1'), nombre);
    U.pantallas.pintar(raiz, ruta('tarea'), {
      ...tarea, instrucciones: '<p onclick="alert(1)">Analiza <strong>las muestras</strong>.</p><script>alert(1)</script>'
    });
    igual(raiz.querySelector('.instrucciones strong').textContent, 'las muestras');
    igual(raiz.querySelector('.instrucciones script, .instrucciones [onclick]'), null);
    igual(raiz.querySelector('.tarea .entregar').getAttribute('href'), '/mod/assign/view.php?id=9&action=editsubmission');
  });

  conRaiz('La carpeta reintenta después de un fallo y lista los archivos en su lugar', async raiz => {
    const anterior = U.datos;
    const pedidos = [];
    U.datos = { ...anterior, async carpeta(cmid) {
      pedidos.push(cmid);
      if (pedidos.length === 1) throw Error('Fallo de prueba');
      return [{ nombre: 'Muestras.csv', etiqueta: 'CSV', url: '/pluginfile.php/15/muestras.csv' }];
    } };
    try {
      U.pantallas.pintar(raiz, ruta('curso'), curso([carpeta]));
      const detalle = raiz.querySelector('.carpeta');
      detalle.open = true;
      await esperar(50);
      igual(texto(raiz, '.carpeta-dentro').includes('No se pudo cargar'), true);
      detalle.open = false;
      await esperar(50);
      detalle.open = true;
      await esperar(50);
      igual(pedidos, [15, 15]);
      igual(raiz.querySelector('.carpeta-dentro a').target, '_blank');
      igual(texto(raiz, '.carpeta-dentro li').includes('Muestras.csv'), true);
    } finally {
      U.datos = anterior;
    }
  });

  conRaiz('La barra y otros nodos se conservan y el tema no borra el buscador', raiz => {
    const motos = U.motos;
    const reproductor = document.createElement('aside');
    const estilos = document.createElement('link');
    raiz.append(estilos, reproductor);
    let montajes = 0;
    let paradas = 0;
    U.motos = { montar(cielo) {
      igual(cielo.querySelector('.hero') !== null, true);
      montajes++;
      return () => { paradas++; };
    } };
    try {
      U.pantallas.pintar(raiz, ruta('inicio'), null);
      const barra = raiz.querySelector('.barra');
      const main = raiz.querySelector('main.contenido');
      igual(main.getAttribute('aria-busy'), 'true');
      U.pantallas.pintar(raiz, ruta('curso'), curso([pdf]));
      const campo = raiz.querySelector('.buscador');
      campo.value = 'sesión';
      raiz.host.dataset.tema = 'ciudad';
      U.pantallas.fondo(raiz);
      igual([montajes, paradas], [2, 2]);
      igual(raiz.querySelector('.buscador') === campo, true);
      igual(campo.value, 'sesión');
      igual(raiz.querySelector('.barra + main.contenido') === main, true);
      igual(raiz.querySelector('.barra') === barra, true);
      igual(reproductor.parentNode === raiz && estilos.parentNode === raiz, true);
    } finally {
      U.motos = motos;
    }
  });

  prueba('Tron a 390 px: las tres pantallas caben y el texto visible mide al menos 14 px', async () => {
    const marco = document.createElement('iframe');
    marco.title = 'Prueba de Umbral a 390 píxeles';
    marco.style.cssText = 'display:block;width:390px;height:760px;border:0';
    marco.srcdoc = '<!doctype html><meta charset="utf-8"><style>body{margin:0}</style>';
    const listo = new Promise(resolve => marco.addEventListener('load', resolve, { once: true }));
    document.body.append(marco);
    await listo;
    const doc = marco.contentDocument;
    const ventana = marco.contentWindow;
    const raiz = host(doc);
    try {
      await Promise.all(['base', 'tron'].map(nombre => new Promise((resolve, reject) => {
        const css = doc.createElement('link');
        css.rel = 'stylesheet';
        css.href = chrome.runtime.getURL('temas/' + nombre + '.css');
        css.onload = resolve;
        css.onerror = () => reject(Error('No carga ' + nombre + '.css'));
        raiz.append(css);
      })));
      for (const [nombre, datos] of [
        ['inicio', datosInicio([vencida, futuro], [grupo], [subida])],
        ['curso', curso([foro, pdf, desconocido, label, asignacion, carpeta])],
        ['tarea', tarea]
      ]) {
        U.pantallas.pintar(raiz, ruta(nombre), datos);
        igual(ventana.innerWidth, 390);
        igual(doc.documentElement.scrollWidth <= doc.documentElement.clientWidth, true);
        const textos = doc.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
        const chicos = [];
        for (let texto = textos.nextNode(); texto; texto = textos.nextNode()) {
          const padre = texto.parentElement;
          if (!texto.textContent.trim() || !padre || padre.closest('svg, .sr, option, template')) continue;
          const rango = doc.createRange();
          rango.selectNodeContents(texto);
          if (!rango.getClientRects().length || ventana.getComputedStyle(padre).visibility === 'hidden') continue;
          const size = parseFloat(ventana.getComputedStyle(padre).fontSize);
          if (size < 14) chicos.push([texto.textContent.trim(), size]);
        }
        igual(chicos, []);
      }
    } finally {
      raiz.host.dataset.tema = 'ciudad';
      U.pantallas.fondo(raiz);
      marco.remove();
    }
  });
})();
