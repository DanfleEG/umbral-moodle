// Fondo de la cabecera: motos de luz vistas desde arriba que dejan un muro sólido y giran en ángulo recto.
// Dibujo propio en canvas. Las motos evitan los rastros, el texto y el menú; si alguna queda encerrada, se deshace y sale otra.
(() => {
  const U = globalThis.Umbral ??= {};
  const BANDOS = [{ luz: '#ffffff', halo: '95,227,220' }, { luz: '#ffa04d', halo: '255,106,0' }];
  const DIR = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  const quieto = matchMedia('(prefers-reduced-motion: reduce)');
  let parar = () => {};
  let pausado;

  function montar(cielo) {
    parar();
    const raiz = cielo.getRootNode();
    const doc = cielo.ownerDocument;
    const lienzo = doc.createElement('canvas');
    const c = lienzo.getContext('2d');
    if (!c) return () => {};
    lienzo.className = 'motos';
    lienzo.setAttribute('aria-hidden', 'true');
    cielo.prepend(lienzo);
    const boton = doc.createElement('button');
    boton.type = 'button';
    boton.className = 'motos-pausa';
    cielo.append(boton);
    const estilo = doc.createElement('style');
    estilo.textContent = css;
    (raiz === doc ? doc.head : raiz).append(estilo);
    let W, H, celda, muro, cols, filas, libres, suelo, motos, trozos, ocupados;

    const clave = (x, y) => y * cols + x;
    const libre = (x, y) => x >= 0 && y >= 0 && x < cols && y < filas && libres[clave(x, y)] && !ocupados.has(clave(x, y));
    const px = (n) => (n + 0.5) * celda;

    function medir() {
      const caja = cielo.getBoundingClientRect();
      W = caja.width; H = caja.height;
      const dpr = Math.min(devicePixelRatio || 1, 2);
      lienzo.width = Math.max(1, Math.round(W * dpr));
      lienzo.height = Math.max(1, Math.round(H * dpr));
      celda = W < 700 ? 34 : 50; muro = celda * 0.3;
      cols = Math.ceil(W / celda); filas = Math.ceil(H / celda);
      libres = new Uint8Array(cols * filas).fill(1);
      // Celdas con texto o botones: por ahí no pasan motos.
      const cajas = [...cielo.querySelectorAll('.hero *')].flatMap((e) => {
        const texto = [...e.childNodes].filter((n) => n.nodeType === 3 && n.data.trim());
        return texto.flatMap((n) => { const r = doc.createRange(); r.selectNodeContents(n); return [...r.getClientRects()]; });
      });
      const menu = cielo.getRootNode().querySelector('.barra')?.getBoundingClientRect();
      if (menu) cajas.push(menu);
      const m = celda * 0.8;
      for (let y = 0; y < filas; y++) for (let x = 0; x < cols; x++) {
        const X = px(x) + caja.left, Y = px(y) + caja.top;
        if (cajas.some((r) => X > r.left - m && X < r.right + m && Y > r.top - m && Y < r.bottom + m)) libres[clave(x, y)] = 0;
        if (Y - caja.top > H - celda * 0.4 || px(x) > W - celda * 0.5) libres[clave(x, y)] = 0;
      }
      if (W >= 700) { // sin huecos sueltos a la izquierda, entre las líneas de texto
        const tope = Math.max(...cajas.filter((r) => r !== menu).map((r) => r.right - caja.left), 0) + m;
        for (let y = 0; y < filas; y++) for (let x = 0; x < cols; x++) if (px(x) < Math.min(tope, W * 0.55)) libres[clave(x, y)] = 0;
      }
      pintarSuelo(dpr);
      ocupados = new Set(); trozos = [];
      const total = libres.reduce((a, b) => a + b, 0);
      const n = Math.max(2, Math.min(6, Math.round(total / 24)));
      motos = Array.from({ length: n }, (_, i) => ({ bando: BANDOS[i % 2], largo: Math.max(6, Math.min(18, Math.floor(total / n * 0.5))), espera: i * 0.35 }));
    }

    function pintarSuelo(dpr) {
      suelo = doc.createElement('canvas'); suelo.width = lienzo.width; suelo.height = lienzo.height;
      const s = suelo.getContext('2d'); s.scale(dpr, dpr);
      s.fillStyle = '#020a0c'; s.fillRect(0, 0, W, H);
      const g = s.createRadialGradient(W * 0.72, H * 0.5, 0, W * 0.72, H * 0.5, Math.max(1, W * 0.55, H * 0.7));
      g.addColorStop(0, '#0d3a40'); g.addColorStop(0.55, '#062026'); g.addColorStop(1, '#020a0c');
      s.fillStyle = g; s.fillRect(0, 0, W, H);
      // Losas pulidas: cada línea de la cuadrícula es una calle por la que van las motos.
      const lado = celda * 4;
      for (let y = 0; y * lado < H; y++) for (let x = 0; x * lado < W; x++) {
        s.fillStyle = (x + y) % 2 ? '#ffffff05' : '#00000026'; s.fillRect(x * lado, y * lado, lado, lado);
      }
      s.lineWidth = 1; s.strokeStyle = '#5fe3dc1c'; s.beginPath();
      for (let x = 0; x < cols; x++) { s.moveTo(px(x), 0); s.lineTo(px(x), H); }
      for (let y = 0; y < filas; y++) { s.moveTo(0, px(y)); s.lineTo(W, px(y)); }
      s.stroke();
      s.lineWidth = 2; s.strokeStyle = '#5fe3dc40'; s.beginPath();
      for (let x = 0; x < W; x += lado) { s.moveTo(x, 0); s.lineTo(x, H); }
      for (let y = 0; y < H; y += lado) { s.moveTo(0, y); s.lineTo(W, y); }
      s.stroke();
    }

    const tramoLibre = (x, y, d) => { let n = 0; while (n < 6 && libre(x + DIR[d][0] * (n + 1), y + DIR[d][1] * (n + 1))) n++; return n; };

    function salir(m) {
      let mejor = null;
      for (let i = 0; i < 40; i++) {
        const x = Math.floor(Math.random() * cols), y = Math.floor(Math.random() * filas), d = Math.floor(Math.random() * 4);
        if (!libre(x, y)) continue;
        const t = tramoLibre(x, y, d) + Math.random();
        if (t >= 3 && (!mejor || t > mejor.t)) mejor = { x, y, d, t };
      }
      if (!mejor) { m.espera = 0.5; return; }
      const { x, y, d } = mejor;
      m.camino = [[x, y], [x + DIR[d][0], y + DIR[d][1]]];
      m.camino.forEach((p) => ocupados.add(clave(...p)));
      m.d = d; m.previa = d; m.avance = 0; m.recto = 0;
    }

    function girar(m) {
      const [x, y] = m.camino.at(-1);
      const opciones = [0, 3, 1].map((g) => (m.d + g) % 4).map((d) => ({ d, t: tramoLibre(x, y, d) })).filter((o) => o.t);
      if (!opciones.length) return deshacer(m);
      const [recto] = opciones.filter((o) => o.d === m.d);
      const lados = opciones.filter((o) => o.d !== m.d).sort((a, b) => b.t - a.t + (Math.random() - 0.5) * 3);
      const gira = lados[0] && (!recto || (recto.t < 2 && lados[0].t > recto.t) || (m.recto > 2 && lados[0].t > 2 && Math.random() < 0.3));
      m.previa = m.d; m.recto = gira ? 0 : m.recto + 1;
      m.d = gira ? lados[0].d : recto.d;
      const sig = [x + DIR[m.d][0], y + DIR[m.d][1]];
      m.camino.push(sig); ocupados.add(clave(...sig));
      if (m.camino.length > m.largo) ocupados.delete(clave(...m.camino.shift()));
    }

    function deshacer(m) {
      const [x, y] = m.camino.at(-1);
      for (let i = 0; i < 26; i++) {
        const a = Math.random() * 7, v = 20 + Math.random() * 90;
        trozos.push({ x: px(x), y: px(y), vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, l: 2 + Math.random() * 5, bando: m.bando });
      }
      m.muere = 1; // el muro se apaga en un segundo
    }

    function mover(dt) {
      for (const m of motos) {
        if (m.muere) {
          m.muere -= dt;
          if (m.muere <= 0) { m.camino.forEach((p) => ocupados.delete(clave(...p))); m.camino = null; m.muere = 0; m.espera = 0.4; }
        } else if (!m.camino) { m.espera -= dt; if (m.espera <= 0) salir(m); } else {
          m.avance += dt * 3.1; // celdas por segundo
          if (m.avance >= 1) { m.avance -= 1; girar(m); }
        }
      }
      trozos = trozos.filter((t) => (t.t += dt) < 1);
      for (const t of trozos) { t.x += t.vx * dt; t.y += t.vy * dt; }
    }

    // Puntos del muro en píxeles: la cola se recoge y la cabeza avanza de forma continua.
    function puntos(m) {
      const p = m.camino.map(([x, y]) => [px(x), px(y)]);
      const n = p.length, a = m.muere ? 1 : m.avance;
      const entre = (u, v) => [u[0] + (v[0] - u[0]) * a, u[1] + (v[1] - u[1]) * a];
      const cabeza = entre(p[n - 2], p[n - 1]);
      const r = [...p.slice(0, n - 1), cabeza];
      if (n >= m.largo) r[0] = entre(p[0], p[1]);
      return r;
    }
    const linea = (p, dy = 0) => { c.beginPath(); p.forEach(([x, y], i) => (i ? c.lineTo(x, y - dy) : c.moveTo(x, y - dy))); };

    function pintarMuro(m) {
      const p = puntos(m), { halo, luz } = m.bando;
      c.globalAlpha = m.muere ? Math.max(0, m.muere) : 1;
      c.lineJoin = 'miter'; c.lineCap = 'butt';
      c.lineJoin = c.lineCap = 'round';
      linea(p); c.strokeStyle = `rgba(${halo},.032)`; // reflejo en el suelo, en capas para que se difumine
      for (let a = 1; a <= 9; a++) { c.lineWidth = celda * 0.15 * a; c.stroke(); }
      c.lineJoin = 'miter'; c.lineCap = 'butt';
      c.fillStyle = `rgba(${halo},.42)`; // cara del muro
      for (let i = 1; i < p.length; i++) {
        const [a, b] = [p[i - 1], p[i]];
        if (Math.abs(a[0] - b[0]) > 0.5) c.fillRect(Math.min(a[0], b[0]), a[1] - muro, Math.abs(a[0] - b[0]), muro);
      }
      linea(p); c.strokeStyle = `rgba(${halo},.9)`; c.lineWidth = 1.5; c.stroke();
      linea(p, muro); c.strokeStyle = `rgba(${halo},.55)`; c.lineWidth = 8; c.stroke(); // canto superior
      c.strokeStyle = luz; c.lineWidth = 3.5; c.stroke();
      c.globalAlpha = 1;
      return p.at(-1);
    }

    function pintarMoto(m, [x, y]) {
      if (m.muere) return;
      const { luz, halo } = m.bando;
      const angulo = (d) => d * Math.PI / 2;
      let giro = angulo(m.d) - angulo(m.previa);
      giro = Math.atan2(Math.sin(giro), Math.cos(giro));
      const rot = angulo(m.previa) + giro * Math.min(1, m.avance * 5);
      const e = celda / 40;
      c.save(); c.translate(x, y - muro * 0.35); c.rotate(rot); c.scale(e, e);
      const foco = c.createLinearGradient(24, 0, 130, 0);
      foco.addColorStop(0, `rgba(${halo},.55)`); foco.addColorStop(1, `rgba(${halo},0)`);
      c.fillStyle = foco; c.beginPath(); c.moveTo(24, -5); c.lineTo(130, -30); c.lineTo(130, 30); c.lineTo(24, 5); c.fill();
      const forma = (x0, y0, w, h, r, f) => { c.beginPath(); c.roundRect(x0, y0, w, h, r); c.fillStyle = f; c.fill(); };
      const trazo = (d, f, linea, g) => { const p = new Path2D(d); if (f) { c.fillStyle = f; c.fill(p); } if (linea) { c.strokeStyle = linea; c.lineWidth = g; c.stroke(p); } };
      c.lineCap = c.lineJoin = 'round';
      c.shadowColor = `rgba(${halo},1)`; c.shadowBlur = 16;
      forma(12, -7.5, 25, 15, 7, '#010304'); forma(-37, -8.5, 27, 17, 8, '#010304'); // ruedas, más anchas que el chasis
      c.shadowBlur = 0;
      trazo('M17-7.5h13a7 7 0 0 1 7 7.5a7 7 0 0 1-7 7.5h-13M-15-8.5h-14a8 8 0 0 0-8 8.5a8 8 0 0 0 8 8.5h14', null, luz, 2.2);
      forma(20, -1.6, 17, 3.2, 1.6, luz); forma(-37, -1.8, 17, 3.6, 1.8, luz);
      trazo('M27-3.5C18-6 8-5-2-8C-12-10-18-6-24-4V4C-18 6-12 10-2 8C8 5 18 6 27 3.5Z', '#0b191c', '#294b4f', 1); // chasis
      trazo('M-17-7C-12-10-6-9-3-7M-17 7C-12 10-6 9-3 7', null, luz, 1.8);
      trazo('M-1-8.5C4-12 11-11 15-8.5M-1 8.5C4 12 11 11 15 8.5', null, '#1c3438', 5.5); // brazos al manillar
      trazo('M15-11.5V-6M15 6V11.5', null, luz, 2);
      trazo('M4-9.5C-2-11-10-7-19-4.5V4.5C-10 7-2 11 4 9.5C7 5 7-5 4-9.5Z', '#13282c', '#2f565a', 1); // espalda del piloto
      trazo('M-16 0H-5M-3-6.5L-5 0L-3 6.5', null, luz, 1.8);
      c.beginPath(); c.ellipse(7, 0, 7.2, 6, 0, 0, 7); c.fillStyle = '#020506'; c.fill(); c.strokeStyle = '#3b666b'; c.lineWidth = 1; c.stroke(); // casco
      trazo('M10-4.4C13.2-2 13.2 2 10 4.4', null, luz, 2.2);
      c.restore();
    }

    function pintar() {
      if (!W || !H) return;
      const dpr = lienzo.width / W;
      c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(suelo, 0, 0); c.setTransform(dpr, 0, 0, dpr, 0, 0);
      const vivas = motos.filter((m) => m.camino);
      const cabezas = vivas.map(pintarMuro);
      vivas.forEach((m, i) => pintarMoto(m, cabezas[i]));
      for (const t of trozos) { c.globalAlpha = 1 - t.t; c.fillStyle = t.bando.luz; c.fillRect(t.x, t.y, t.l, t.l); }
      c.globalAlpha = 1;
    }

    let cuadro = 0, antes = 0, visible = true, detenido = false;
    const paso = (ahora) => {
      cuadro = requestAnimationFrame(paso);
      mover(Math.min(0.05, (ahora - antes) / 1000 || 0)); antes = ahora; pintar();
    };
    const enPausa = () => pausado ?? quieto.matches;
    function ajustar() {
      if (detenido) return;
      const correr = visible && W > 0 && H > 0 && !enPausa();
      if (correr && !cuadro) { antes = performance.now(); cuadro = requestAnimationFrame(paso); }
      if (!correr && cuadro) { cancelAnimationFrame(cuadro); cuadro = 0; }
      boton.textContent = enPausa() ? 'Reanudar fondo' : 'Pausar fondo';
    }
    function empezar() {
      medir();
      if (W && H) {
        // Termina la espera inicial antes de mostrar el primer cuadro.
        for (let i = 0; i < 160; i++) mover(0.05);
        pintar();
      }
      ajustar();
    }
    boton.onclick = () => { pausado = !enPausa(); ajustar(); };
    const tamano = new ResizeObserver(() => {
      if (detenido) return;
      const r = cielo.getBoundingClientRect();
      if (r.width !== W || r.height !== H) empezar();
    });
    const vista = new IntersectionObserver(([e]) => { visible = e.isIntersecting; ajustar(); });
    const desmontar = () => {
      if (detenido) return;
      detenido = true;
      if (parar === desmontar) parar = () => {};
      cancelAnimationFrame(cuadro);
      tamano.disconnect();
      vista.disconnect();
      quieto.removeEventListener('change', ajustar);
      boton.onclick = null;
      lienzo.remove();
      boton.remove();
      estilo.remove();
    };
    parar = desmontar;
    empezar();
    tamano.observe(cielo);
    vista.observe(cielo);
    quieto.addEventListener('change', ajustar);
    doc.fonts?.ready.then(() => { if (!detenido && lienzo.isConnected) empezar(); });
    return desmontar;
  }

  const css = `
  .cielo .motos{position:absolute;inset:0;width:100%;height:100%;z-index:-2;pointer-events:none}
  .cielo::before,.inner .cielo::before{background:linear-gradient(90deg,#010607e0 0,#010607a8 34%,transparent 58%),linear-gradient(#010607d0,transparent 90px)}
  .motos-pausa{position:absolute;z-index:1;right:24px;bottom:16px;padding:6px 10px;font-size:14px;color:#d9f5f3;background:#010607c0;border:1px solid #5fe3dc66;border-radius:99px}
  .motos-pausa:hover{background:#0d3a40}
  .motos-pausa:focus-visible{outline:2px solid #fff;outline-offset:3px}
  @media(max-width:700px){.cielo::before,.inner .cielo::before{background:linear-gradient(#010607d8 0,#01060799 50%,transparent 68%)}.motos-pausa{right:16px;bottom:12px}}`;
  U.motos = { montar };
})();
