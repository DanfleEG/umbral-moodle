// Lo que tienen a mano las pruebas que corren en el navegador.
(() => {
  const lista = [];
  const orden = v => v && typeof v === 'object' ? (Array.isArray(v) ? v.map(orden) : Object.fromEntries(Object.keys(v).sort().map(k => [k, orden(v[k])]))) : v === undefined ? '∅' : v;
  const texto = v => JSON.stringify(orden(v));
  const control = que => fetch('/__control?que=' + que).then(r => r.json());
  Object.assign(globalThis, {
    prueba: (nombre, fn) => lista.push({ nombre, fn }),
    igual(a, b) { if (texto(a) !== texto(b)) throw new Error(`se obtuvo ${texto(a)}\nse esperaba ${texto(b)}`); },
    async rechaza(promesa, Clase) { try { await promesa; } catch (e) { if (e instanceof Clase) return; throw new Error(`rechazó con ${e}, no con ${Clase.name}`); } throw new Error('no rechazó'); },
    async pagina(nombre) { const r = await fetch(`/__pruebas/paginas/${nombre}.html`); if (!r.ok) throw new Error('no existe la página ' + nombre); return new DOMParser().parseFromString(await r.text(), 'text/html'); },
    esperar: ms => new Promise(r => setTimeout(r, ms)),
    // servidor.pedidos() y servidor.maximo() (peticiones simultáneas) son asíncronos
    servidor: { pedidos: async () => (await control('')).pedidos, maximo: async () => (await control('')).maximo, reiniciar: () => control('reiniciar'), caducar: () => control('caducar'), romper: id => control('romper&id=' + id) },
    cargar: src => new Promise((ok, mal) => { const s = document.createElement('script'); s.src = src; s.onload = () => ok(); s.onerror = () => mal(new Error('no carga ' + src)); document.head.append(s); }),
    async ejecutar() {
      const r = [];
      for (const { nombre, fn } of lista) { try { await Promise.race([fn(), new Promise((_, mal) => setTimeout(mal, 8000, new Error('tardó más de 8 s')))]); r.push({ nombre }); } catch (e) { r.push({ nombre, error: String(e?.stack || e) }); } }
      return r;
    },
  });
})();
