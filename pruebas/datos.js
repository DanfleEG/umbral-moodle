(() => {
  const { datos } = globalThis.Umbral;
  const AHORA = 1800000000;
  const c = (id, codigo = null, modalidad = null) => ({ id, nombre: 'Curso ' + id, corto: '', codigo, modalidad, aula: null });
  function guardarComo(usuario, curso = c(1)) {
    return datos._copia.guardarComo(usuario, {
      [curso.id]: { curso, secciones: [], fechas: {}, leido: AHORA, revision: AHORA }
    });
  }
  const leidoComo = usuario => datos._copia.leidoComo(usuario);

  prueba('Agrupa por código, ordena por última actividad y separa a los 180 días', () => {
    const grupos = datos.agrupar([c(3), c(2, 'XX1234', 'P'), c(1, 'XX1234', 'T')],
      { 1: AHORA, 2: AHORA - 1, 3: AHORA - 181 * 86400 }, AHORA);
    igual(grupos.map(g => g.cursos.map(curso => curso.id)), [[1, 2], [3]]);
    igual(grupos.map(g => g.activo), [true, false]);
  });

  prueba('Inicio respeta el límite global y el refresco sin cambios evita visitar los cursos', async () => {
    await datos.borrar();
    await servidor.reiniciar();
    const inicial = await datos.inicio();
    igual((await servidor.maximo()) <= 3, true);
    igual((await servidor.pedidos()).some(p => /\/mod\/(resource|quiz)\//.test(p)), false);
    igual(inicial.grupos.some(g => g.cursos.map(curso => curso.id).join() === '1,2'), true);
    igual(inicial.entregas.map(e => [e.cmid, e.vencida]), [[9, false], [10, true]]);
    igual(inicial.subidas.length, 12);
    igual(inicial.subidas.every((subida, i, lista) => i === 0 || lista[i - 1].fecha >= subida.fecha), true);
    await servidor.reiniciar();
    const cambios = [];
    const copia = await datos.inicio(vista => cambios.push(vista));
    await copia.actualizacion;
    igual((await servidor.pedidos()).filter(p => p.startsWith('/course/view.php')).length, 0);
    igual(cambios, []);
  });

  prueba('La primera lectura avisa curso a curso y agrupa los cambios en una petición', async () => {
    await datos.borrar();
    await servidor.reiniciar();
    const avances = [];
    const final = await datos.inicio(parte => avances.push(parte));
    igual(avances.map(a => a.parcial), [{ leidos: 1, total: 3 }, { leidos: 2, total: 3 }]);
    igual(avances[0].entregas.length, 2);
    igual(final.parcial, undefined);
    const pedidos = await servidor.pedidos();
    igual(pedidos.filter(p => p.startsWith('/lib/ajax/service.php')).length, 2);
    igual(pedidos.filter(p => p.startsWith('/course/view.php')), ['/course/view.php?id=3', '/course/view.php?id=2', '/course/view.php?id=1']);
  });

  prueba('Si un curso falla en la petición agrupada, los demás se leen igual', async () => {
    await datos.borrar();
    await servidor.reiniciar();
    await servidor.romper(2);
    try {
      const { grupos } = await datos.inicio();
      const cursos = grupos.flatMap(g => g.cursos);
      igual(cursos.map(c => [c.id, !!c.error]).sort((a, b) => a[0] - b[0]), [[1, false], [2, true], [3, false]]);
      igual((await servidor.pedidos()).filter(p => p.startsWith('/lib/ajax/service.php')).length, 3);
    } finally {
      await servidor.reiniciar();
      await datos.borrar();
    }
  });

  prueba('El panel cached permanece disponible si caduca la sesión durante el refresco', async () => {
    await datos.borrar();
    await servidor.reiniciar();
    await datos.inicio();
    const sesion = document.createElement('div');
    sesion.className = 'usermenu';
    const perfil = document.createElement('a');
    perfil.href = '/user/profile.php?id=7';
    const salir = document.createElement('a');
    salir.href = '/login/logout.php?sesskey=clavefalsa';
    sesion.append(perfil, salir);
    document.body.append(sesion);
    try {
      await servidor.caducar();
      const copia = await datos.inicio();
      igual(copia.grupos.length > 0, true);
      await rechaza(copia.actualizacion, datos.SesionCaducada);
      await rechaza(datos.curso(1), datos.SesionCaducada);
    } finally {
      sesion.remove();
      await servidor.reiniciar();
    }
  });

  prueba('La visita por pushState pide la página y las tareas y carpetas se piden al abrir', async () => {
    await servidor.reiniciar();
    const anterior = location.href;
    history.pushState(null, '', '/course/view.php?id=1');
    try {
      const curso = await datos.curso(1);
      igual(curso.curso.id, 1);
      igual(curso.grupo.cursos.map(c => c.id), [1, 2]);
      igual((await servidor.pedidos()).filter(p => p === '/course/view.php?id=1').length, 1);
      igual((await datos.tarea(10)).cmid, 10);
      igual((await datos.carpeta(107)).length, 4);
    } finally {
      history.replaceState(null, '', anterior);
    }
  });

  prueba('Las escrituras de cursos se unen y las personas tienen copias separadas', async () => {
    await datos.borrar();
    try {
      await Promise.all([guardarComo(7), guardarComo(7, c(2))]);
      igual(Object.keys((await leidoComo(7)).cursos), ['1', '2']);
      igual(await leidoComo(8), null);
      await guardarComo(8, c(3));
      igual(await leidoComo(7), null);
      igual(Object.keys((await leidoComo(8)).cursos), ['3']);
    } finally {
      await datos.borrar();
    }
  });
})();
