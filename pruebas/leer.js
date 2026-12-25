(() => {
  const { leer } = globalThis.Umbral;
  const documento = html => new DOMParser().parseFromString(html, 'text/html');

  prueba('Sesión, cursos únicos y código de la ruta de navegación', async () => {
    igual(leer.sesion(await pagina('ingreso')), null);
    const panel = await pagina('panel');
    igual(leer.sesion(panel), { usuario: 7, sesskey: 'clavefalsa' });
    igual(leer.cursos(panel).sort((a, b) => a.id - b.id), [
      { id: 1, nombre: 'Estadística de Ejemplo' },
      { id: 2, nombre: 'Estadística de Ejemplo' },
      { id: 3, nombre: 'Taller de Ejemplo' }
    ]);
    igual(leer.corto(await pagina('curso-t')), 'XX1234-T-0101');
    igual(leer.codigo('XX1234-T-0101'), { codigo: 'XX1234', modalidad: 'T', aula: '0101' });
    igual(leer.codigo('YY0001'), { codigo: null, modalidad: null, aula: null });
  });

  prueba('Marca los textos con programa o campos, y solo esos', async () => {
    const elementos = leer.secciones(await pagina('curso-p')).flatMap(s => s.elementos);
    const con = elementos.filter(e => e.interactivo);
    igual(con.length > 0 && con.every(e => e.tipo === 'label'), true);
    igual(con.some(e => /<(script|input|button)/i.test(e.html)), false);
    const [seccion] = leer.secciones(documento('<li class="section" id="section-1"><div class="content"><div class="summary"><iframe src="https://ejemplo.org/"></iframe></div></div></li>'));
    igual(seccion.interactivo, true);
  });

  prueba('Las secciones conservan todas las actividades y omiten solo las vacías', async () => {
    const doc = await pagina('curso-t');
    const secciones = leer.secciones(doc);
    const elementos = secciones.flatMap(s => s.elementos);
    igual(elementos.length, doc.querySelectorAll('li.activity').length);
    igual(secciones[0].nombre, 'General');
    igual(secciones.some(s => s.nombre === 'Tema 2'), false);
    igual(secciones[1].nombre, 'Tema 3');
    igual(elementos.find(e => e.cmid === 102).nombre, 'Lectura 1');
    igual(elementos.filter(e => e.tipo === 'label').every(e => e.nombre === '' && typeof e.html === 'string'), true);
    igual(leer.secciones(await pagina('curso-vacio')).flatMap(s => s.elementos).some(e => e.tipo === 'forum'), true);
  });

  prueba('Un módulo restringido conserva su nombre y su tipo aunque no tenga enlace', () => {
    const doc = documento(`<ul><li id="section-1" class="section" aria-label="Lecturas"><ul>
      <li id="module-24" class="activity modtype_book"><div class="activityinstance">
      <span class="instancename">Capítulos<span class="accesshide"> Libro</span></span></div></li>
      </ul></li></ul>`);
    igual(leer.secciones(doc)[0].elementos[0], {
      cmid: 24, tipo: 'book', nombre: 'Capítulos', url: null, etiqueta: 'BOOK', html: null
    });
  });

  prueba('La extensión conocida del archivo prevalece sobre el icono', async () => {
    igual(leer.etiqueta('resource', 'pdf-24', 'Sesión 2'), 'PDF');
    igual(leer.etiqueta('resource', 'text-24', 'Caso 3.ipynb'), 'IPYNB');
    igual(leer.etiqueta('resource', 'text-24', 'Caso 3'), 'TEXTO');
    igual(leer.etiqueta('resource', 'unknown-24', 'Tema 2.1'), 'ARCHIVO');
    igual(leer.carpeta(await pagina('carpeta')).map(a => a.etiqueta), ['IPYNB', 'IPYNB', 'IPYNB', 'PDF']);
  });

  prueba('Tarea pendiente y calificada: adjuntos, entrega, nota y retroalimentación', async () => {
    const pendiente = leer.tarea(await pagina('tarea-pendiente'));
    igual(pendiente.entregada, false);
    igual(pendiente.puedeEntregar, true);
    igual(pendiente.curso, { id: 1, nombre: 'Estadística de Ejemplo' });
    igual(pendiente.adjuntos.map(a => a.nombre), ['enunciado.pdf']);
    igual(pendiente.instrucciones.includes('<strong>tres ejercicios</strong>'), true);
    igual(pendiente.instrucciones.includes('enunciado.pdf'), false);
    const calificada = leer.tarea(await pagina('tarea-calificada'));
    igual(calificada.entregada, true);
    igual(calificada.calificacion, '15,00 / 20,00');
    igual(calificada.comentario, 'Buen trabajo de ejemplo.');
    igual(calificada.entregados.map(a => a.nombre), ['informe.pdf']);
  });

  prueba('Limpiar conserva el formato y solo las direcciones HTTPS permitidas', () => {
    igual(leer.limpiar('<p onclick="x()">a<script>b</script><img src=x onerror=y><a href="javascript:z">c</a></p>'), '<p>a<a>c</a></p>');
    igual(leer.limpiar('<img><img alt="Foto" src="https://ejemplo.test/a.png"><a href="https://ejemplo.test">Enlace</a>'),
      '<img src="https://ejemplo.test/a.png"><a href="https://ejemplo.test">Enlace</a>');
  });
})();
