// Reproductor. Suena un vídeo de YouTube (el del tema o el enlace que se pegue), un archivo propio o la pieza de ambiente.
// Las piezas de ambiente son originales y se sintetizan con Web Audio.
(() => {
  const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

  // "secciones": qué capas suenan en cada bloque de 8 compases.
  const PIEZAS = {
    tron: {
      titulo: 'Horizonte de luz', bpm: 110,
      acordes: [[45, 52, 57, 60, 64], [45, 52, 57, 60, 65], [41, 48, 57, 60, 67], [43, 50, 55, 59, 64],
                [38, 50, 57, 60, 65], [38, 50, 57, 62, 65], [40, 52, 55, 59, 64], [40, 52, 56, 59, 62]],
      arpegio: [2, 4, 3, 1, 4, 2, 3, 4, 1, 3, 4, 2, 3, 1, 4, 3],
      secciones: ['cuerdas', 'cuerdas arpegio', 'cuerdas arpegio bajo', 'cuerdas arpegio bajo bombo',
                  'cuerdas arpegio bajo bombo platillo', 'cuerdas arpegio', 'cuerdas arpegio bajo bombo platillo'],
      youtube: { nombre: 'End of Line', id: 'NOMa56y_Was' },
    },
    ciudad: {
      titulo: 'Neón bajo la lluvia', bpm: 96,
      acordes: [[36, 48, 55, 60, 63], [36, 48, 55, 60, 62], [44, 51, 56, 60, 63], [43, 50, 55, 58, 62],
                [36, 48, 55, 60, 63], [41, 48, 56, 60, 65], [39, 51, 55, 58, 63], [43, 50, 55, 59, 62]],
      arpegio: [1, 0, 0, 3, 0, 0, 2, 0, 1, 0, 0, 4, 0, 3, 0, 0],
      secciones: ['cuerdas metal', 'cuerdas bajo metal', 'cuerdas bajo bombo metal', 'cuerdas bajo bombo metal arpegio',
                  'cuerdas arpegio', 'cuerdas bajo bombo metal platillo arpegio'],
      youtube: { nombre: 'I Really Want to Stay at Your House', id: 'gzbLODUb1sA' },
    },
  };

  function motor(ctx, tema) {
    const pieza = PIEZAS[tema];
    const paso = 60 / pieza.bpm / 4; // semicorchea
    const compas = paso * 16;

    const salida = ctx.createGain();
    const limitador = ctx.createDynamicsCompressor();
    limitador.threshold.value = -10; limitador.ratio.value = 12; limitador.attack.value = 0.004;
    salida.connect(limitador).connect(ctx.destination);
    const bombeo = ctx.createGain(); // baja con cada bombo (sidechain)
    bombeo.connect(salida);
    const eco = ctx.createDelay(1); eco.delayTime.value = paso * 3;
    const vuelta = ctx.createGain(); vuelta.gain.value = 0.38;
    const ecoTono = ctx.createBiquadFilter(); ecoTono.type = 'lowpass'; ecoTono.frequency.value = 2200;
    eco.connect(ecoTono).connect(vuelta).connect(eco); ecoTono.connect(bombeo);
    const ruido = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const datos = ruido.getChannelData(0);
    for (let i = 0; i < datos.length; i++) datos[i] = Math.random() * 2 - 1;

    // Una nota: osciladores -> filtro -> envolvente -> destino. Los nodos se liberan al terminar.
    function nota(tipo, midi, t, dur, vol, { corte = 2000, corteFin = corte, ataque = 0.005, desafine = 0, q = 0.7, destinos = [bombeo] } = {}) {
      const g = ctx.createGain(); const f = ctx.createBiquadFilter();
      f.type = 'lowpass'; f.Q.value = q;
      f.frequency.setValueAtTime(corte, t); f.frequency.linearRampToValueAtTime(corteFin, t + dur);
      const cola = Math.min(0.6, dur * 0.4) + 0.03;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + ataque);
      g.gain.setValueAtTime(vol, Math.max(t + ataque, t + dur - cola));
      g.gain.linearRampToValueAtTime(0, t + dur);
      f.connect(g); destinos.forEach((d) => g.connect(d));
      for (const c of desafine ? [-desafine, desafine] : [0]) {
        const o = ctx.createOscillator(); o.type = tipo; o.frequency.value = hz(midi); o.detune.value = c;
        o.connect(f); o.start(t); o.stop(t + dur + 0.02);
      }
    }
    function golpe(t, frecuencia, dur, vol, tipo = 'highpass') {
      const s = ctx.createBufferSource(); s.buffer = ruido;
      const f = ctx.createBiquadFilter(); f.type = tipo; f.frequency.value = frecuencia; f.Q.value = tipo === 'bandpass' ? 9 : 0.7;
      const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      s.connect(f).connect(g); g.connect(salida); if (tipo === 'bandpass') g.connect(eco);
      s.start(t, Math.random() * 0.5, dur + 0.02);
    }
    function bombo(t) {
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.frequency.setValueAtTime(125, t); o.frequency.exponentialRampToValueAtTime(44, t + 0.11);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.5, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
      o.connect(g).connect(salida); o.start(t); o.stop(t + 0.36);
      bombeo.gain.setValueAtTime(1, t); bombeo.gain.linearRampToValueAtTime(0.5, t + 0.02); bombeo.gain.linearRampToValueAtTime(1, t + paso * 3.5);
    }

    function programar(n, t) {
      const bloque = Math.floor(n / 8) % pieza.secciones.length;
      const capas = pieza.secciones[bloque].split(' ');
      const hay = (c) => capas.includes(c);
      const acorde = pieza.acordes[n % 8];
      const avance = (n % 8) / 8; // el filtro se abre a lo largo del bloque
      const ciudad = tema === 'ciudad';

      acorde.slice(1).forEach((m, i) => nota('sawtooth', m, t, compas + 0.35, 0.034,
        { corte: 380 + avance * 500, corteFin: 600 + avance * 900, ataque: 0.7, desafine: 7 + i }));
      if (ciudad) nota('triangle', 36, t, compas + 0.3, 0.09, { corte: 300, ataque: 0.5, desafine: 5 });
      for (let i = 0; i < 16; i++) {
        const s = t + i * paso;
        if (hay('arpegio') && pieza.arpegio[i]) {
          nota(ciudad ? 'triangle' : 'square', acorde[pieza.arpegio[i]] + 12, s, paso * (ciudad ? 3 : 1.5), ciudad ? 0.075 : 0.034,
            { corte: 900 + avance * 1800, corteFin: 500, q: 3, destinos: [bombeo, eco] });
        }
        if (hay('bajo') && (ciudad ? [0, 3, 6, 10, 12, 14].includes(i) : i % 2 === 0 && i !== 0)) {
          nota('sawtooth', acorde[0] - (acorde[0] > 40 ? 12 : 0) + (!ciudad && i % 8 === 6 ? 12 : 0), s, paso * 1.7, ciudad ? 0.17 : 0.15,
            { corte: ciudad ? 750 : 420 + avance * 350, corteFin: 160, q: ciudad ? 6 : 4, desafine: ciudad ? 9 : 4 });
        }
        if (hay('bombo') && (ciudad ? [0, 7, 10].includes(i) : i % 4 === 0)) bombo(s);
        if (hay('platillo') && i % 4 === 2) golpe(s, 7500, 0.05, 0.05);
        if (hay('metal') && (i === 4 || i === 12 || (n % 4 === 3 && i === 15))) golpe(s, i === 15 ? 2600 : 1450, 0.22, 0.2, 'bandpass');
      }
    }
    return { salida, compas, programar };
  }

  // Para probar sin altavoces: construir(new OfflineAudioContext(...), tema, segundos)
  function construir(ctx, tema, segundos) {
    const m = motor(ctx, tema);
    for (let n = 0; n * m.compas < segundos; n++) m.programar(n, n * m.compas);
  }

  let ctx, analizador, sonando = null, volumen = 0.35;
  function iniciarTema(tema) {
    ctx ??= new AudioContext();
    ctx.resume();
    const m = motor(ctx, tema);
    m.salida.gain.setValueAtTime(0, ctx.currentTime);
    m.salida.gain.linearRampToValueAtTime(volumen, ctx.currentTime + 1.5);
    let n = 0, proximo = ctx.currentTime + 0.1;
    // Margen de 3 s: las pestañas en segundo plano solo despiertan los temporizadores una vez por segundo.
    const llenar = () => { while (proximo < ctx.currentTime + 3) { m.programar(n++, proximo); proximo += m.compas; } };
    llenar();
    const reloj = setInterval(llenar, 500);
    sonando = {
      volumen: (v) => m.salida.gain.setTargetAtTime(v, ctx.currentTime, 0.05),
      detener() {
        clearInterval(reloj);
        const g = m.salida.gain, t = ctx.currentTime;
        g.cancelScheduledValues(t); g.setTargetAtTime(0, t, 0.15);
        setTimeout(() => m.salida.disconnect(), 1200);
      },
    };
  }
  function iniciarArchivo(url) {
    const a = new Audio(url); a.loop = true; a.volume = volumen;
    a.onerror = () => { detener(); estado('Ese archivo no se puede reproducir'); };
    a.play().catch(() => {});
    sonando = { volumen: (v) => { a.volume = v; }, detener: () => a.pause() };
  }
  function iniciarYoutube({ id }) {
    const marco = $('iframe');
    const orden = (func, ...args) => marco.contentWindow?.postMessage(JSON.stringify({ event: 'command', func, args }), YT);
    raiz.classList.add('rep-con-video');
    if (marco.dataset.id === id) orden('playVideo');
    else {
      marco.dataset.id = id;
      marco.src = `${YT}/embed/${id}?enablejsapi=1&autoplay=1&playsinline=1&loop=1&playlist=${id}&origin=${encodeURIComponent(location.origin)}`;
      marco.onload = () => marco.contentWindow.postMessage(JSON.stringify({ event: 'listening', id: 'rep' }), YT);
    }
    sonando = { volumen: (v) => orden('setVolume', Math.round(v * 100)), detener: () => orden('pauseVideo') };
    estadoInicial = 'Cargando…';
  }
  function cerrarVideo() {
    $('iframe').removeAttribute('src'); delete $('iframe').dataset.id;
    raiz.classList.remove('rep-con-video');
  }
  // Acepta watch?v=, youtu.be/, shorts/, embed/, live/ y music.youtube.com. Devuelve el identificador o null.
  function idYoutube(texto) {
    let u; try { u = new URL(/^https?:/i.test(texto.trim()) ? texto.trim() : `https://${texto.trim()}`); } catch { return null; }
    const sitio = u.hostname.replace(/^(www|m|music)\./, '');
    const id = sitio === 'youtu.be' ? u.pathname.slice(1).split('/')[0]
      : /^youtube(-nocookie)?\.com$/.test(sitio) ? u.searchParams.get('v') ?? u.pathname.match(/^\/(?:shorts|embed|live)\/([^/]+)/)?.[1] : null;
    return /^[\w-]{11}$/.test(id ?? '') ? id : null;
  }
  function detener() { sonando?.detener(); sonando = null; pintar(); }

  const YT = 'https://www.youtube.com';
  const pref = { cancion: {}, volumen, plegado: false };  // se guarda entera en chrome.storage.local
  let tema = 'tron', fuente, estadoInicial = 'Sonando';
  const guardar = () => chrome.storage.local.set({ musica: pref });
  const cancion = () => (pref.cancion[tema]
    ? { tipo: 'youtube', id: pref.cancion[tema], nombre: 'Tu enlace', propia: true, tema }
    : { tipo: 'youtube', ...PIEZAS[tema].youtube, tema });

  const raiz = document.createElement('aside');
  raiz.setAttribute('aria-label', 'Reproductor de música');
  raiz.innerHTML = `
    <div class="rep-video"><iframe title="Vídeo de YouTube" allow="autoplay; encrypted-media" referrerpolicy="strict-origin-when-cross-origin"></iframe></div>
    <form class="rep-panel" id="rep-panel" hidden>
      <label for="rep-url">Enlace de YouTube Music o YouTube</label>
      <div class="rep-fila"><input id="rep-url" type="text" inputmode="url" autocomplete="off" placeholder="https://music.youtube.com/watch?v=…" aria-describedby="rep-error"><button class="rep-enlace" type="submit">Usar</button></div>
      <p id="rep-error" role="alert"></p>
      <div class="rep-fila"><button class="rep-enlace" type="button" data-accion="tema">Canción del tema</button>
      <button class="rep-enlace" type="button" data-accion="ambiente">Ambiente</button>
      <label class="rep-enlace">Archivo<input class="rep-oculto" type="file" accept="audio/*"></label></div>
    </form>
    <div class="rep-barra">
    <button class="rep-boton" type="button" data-accion="tocar"></button>
    <div class="rep-ondas" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>
    <div class="rep-texto"><strong></strong><span role="status"></span></div>
    <label class="rep-vol"><span class="rep-oculto">Volumen</span><input type="range" min="0" max="100" value="35"></label>
    <button class="rep-plegar" type="button" data-accion="plegar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 9 7 7 7-7"/></svg></button>
    <button class="rep-enlace" type="button" data-accion="cambiar" aria-expanded="false" aria-controls="rep-panel">Cambiar</button>
    </div>`;
  const $ = (s) => raiz.querySelector(s);
  const estado = (texto) => { $('[role=status]').textContent = texto; };

  function pintar() {
    raiz.classList.toggle('rep-sonando', !!sonando);
    $('strong').textContent = $('strong').title = fuente.nombre;
    estado(sonando ? estadoInicial : 'En pausa');
    const b = $('[data-accion=tocar]');
    b.setAttribute('aria-label', sonando ? 'Pausar' : 'Reproducir');
    b.innerHTML = sonando
      ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>'
      : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4l13 8-13 8z"/></svg>';
  }
  function tocar() {
    // El tema cambió mientras sonaba la otra canción: la nueva entra ahora.
    if (fuente.tipo === 'youtube' && fuente.tema !== tema) fuente = cancion();
    estadoInicial = 'Sonando';
    ({ youtube: iniciarYoutube, ambiente: () => iniciarTema(tema), archivo: () => iniciarArchivo(fuente.url) })[fuente.tipo](fuente);
    pintar();
  }
  function usar(nueva) {
    detener();
    if (fuente.url) URL.revokeObjectURL(fuente.url);
    fuente = nueva;
    if (nueva.tipo !== 'youtube') cerrarVideo();
    panel(false); tocar();
  }
  function panel(abierto) {
    $('.rep-panel').hidden = !abierto;
    $('[data-accion=cambiar]').setAttribute('aria-expanded', abierto);
    if (abierto) $('#rep-url').focus();
  }

  // shortcut: plegado, YouTube sigue sonando sin verse y sus condiciones no lo permiten; decidirlo antes de publicar en la tienda.
  function plegar(si) {
    raiz.classList.toggle('rep-plegado', si);
    const b = $('[data-accion=plegar]');
    b.setAttribute('aria-expanded', !si);
    b.setAttribute('aria-label', 'Vídeo'); b.title = si ? 'Mostrar el vídeo' : 'Ocultar el vídeo';
  }
  $('[data-accion=plegar]').onclick = () => { pref.plegado = !pref.plegado; plegar(pref.plegado); guardar(); };
  $('[data-accion=tocar]').onclick = () => (sonando ? detener() : tocar());
  $('[type=range]').oninput = (e) => { volumen = (e.target.value / 100); sonando?.volumen(volumen); };
  $('[type=range]').onchange = () => { pref.volumen = volumen; guardar(); };
  $('[data-accion=cambiar]').onclick = () => panel($('.rep-panel').hidden);
  $('[data-accion=ambiente]').onclick = () => usar({ tipo: 'ambiente', nombre: PIEZAS[tema].titulo });
  $('[data-accion=tema]').onclick = () => { delete pref.cancion[tema]; guardar(); usar(cancion()); };
  $('form').onsubmit = (e) => {
    e.preventDefault();
    const id = idYoutube($('#rep-url').value);
    $('#rep-error').textContent = id ? '' : 'Ese enlace no es de una canción o un vídeo de YouTube.';
    if (!id) return;
    pref.cancion[tema] = id; guardar(); $('#rep-url').value = '';
    usar(cancion());
  };
  $('[type=file]').onchange = (e) => {
    const f = e.target.files[0]; if (!f) return;
    usar({ tipo: 'archivo', nombre: f.name.replace(/\.[^.]+$/, ''), url: URL.createObjectURL(f) });
    e.target.value = '';
  };
  // Avisos del vídeo: título, si suena o está en pausa (también con sus propios botones) y errores.
  addEventListener('message', (e) => {
    if (e.origin !== YT || e.source !== $('iframe').contentWindow || fuente?.tipo !== 'youtube') return;
    let m; try { m = JSON.parse(e.data); } catch { return; }
    if (m.event === 'onReady') sonando?.volumen(volumen);
    const titulo = m.info?.videoData?.title;
    if (titulo && fuente.propia) { fuente.nombre = titulo; $('strong').textContent = $('strong').title = titulo; }
    const paso = m.event === 'onStateChange' ? m.info : m.info?.playerState;
    if (paso === 1) { if (!sonando) iniciarYoutube(fuente); estadoInicial = 'Sonando'; pintar(); }
    if (paso === 2 && sonando) { sonando = null; pintar(); }
    if (m.event === 'onError') { sonando = null; pintar(); estado('No se puede incrustar'); }
  });

  const css = document.createElement('style');
  css.textContent = `
  .rep [hidden]{display:none!important}
  .rep{--f:#fcee0a;--t:#000;--a:#00f0ff;position:fixed;z-index:50;right:20px;bottom:20px;width:430px;max-width:calc(100vw - 24px);box-sizing:border-box;
    background:#000;color:#fff;font:600 14px/1.25 "Chakra Petch","Rajdhani",sans-serif;border:2px solid var(--f);clip-path:polygon(0 0,100% 0,100% calc(100% - 16px),calc(100% - 16px) 100%,0 100%)}
  .rep-tron{--f:#eafffd;--t:#021012;--a:#5fe3dc;background:#031113;border:1px solid #5fe3dc;clip-path:polygon(14px 0,100% 0,100% calc(100% - 14px),calc(100% - 14px) 100%,0 100%,0 14px)}
  .rep-tron.rep-con-video{clip-path:polygon(0 0,100% 0,100% calc(100% - 14px),calc(100% - 14px) 100%,0 100%)}
  .rep-barra{display:flex;align-items:center;gap:14px;padding:10px 18px 10px 10px}
  .rep-video{display:none}.rep-con-video .rep-video{display:block}.rep-video iframe{display:block;width:100%;height:236px;border:0}
  .rep-plegado .rep-video{height:0;overflow:hidden;visibility:hidden}
  .rep-plegar{display:none;flex:none;width:36px;height:36px;padding:0;place-items:center;border:1px solid var(--f);background:none;color:var(--f);cursor:pointer}
  .rep-con-video .rep-plegar{display:grid}.rep-plegar svg{width:20px;fill:none;stroke:currentColor;stroke-width:2.5}.rep-plegado .rep-plegar svg{transform:rotate(180deg)}
  .rep-panel{padding:14px 18px 4px;display:grid;gap:6px}.rep-fila{display:flex;gap:18px;align-items:center}
  .rep-panel input[type=text]{flex:1;min-width:0;height:40px;padding:0 10px;box-sizing:border-box;background:#111;color:#fff;border:1px solid var(--f);font:inherit}
  .rep-panel p{margin:0;color:#ff9d9d}.rep-panel p:empty{display:none}
  .rep-boton{flex:none;width:44px;height:44px;display:grid;place-items:center;border:0;background:var(--f);color:var(--t);cursor:pointer}
  .rep-tron .rep-boton{clip-path:polygon(25% 3%,75% 3%,100% 50%,75% 97%,25% 97%,0 50%)}
  .rep-boton svg{width:22px;fill:currentColor}
  .rep-texto{display:grid;min-width:0;flex:1}.rep-texto strong{font-size:15px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.rep-texto span{color:var(--a)}
  .rep-ondas{display:flex;align-items:end;gap:3px;height:24px}.rep-ondas i{width:3px;height:100%;background:var(--a);transform-origin:bottom;transform:scaleY(.15)}
  .rep-sonando .rep-ondas i{animation:rep-onda 1.1s ease-in-out infinite alternate}.rep-ondas i:nth-child(2){animation-delay:-.5s!important}.rep-ondas i:nth-child(3){animation-delay:-.9s!important}.rep-ondas i:nth-child(4){animation-delay:-.25s!important}.rep-ondas i:nth-child(5){animation-delay:-.7s!important}
  @keyframes rep-onda{to{transform:scaleY(1)}}
  .rep-vol input{width:86px;accent-color:var(--f);display:block}
  .rep-enlace{padding:8px 2px;border:0;background:none;color:var(--f);font:inherit;cursor:pointer;white-space:nowrap;border-bottom:1px solid currentColor}
  .rep :focus-visible,.rep-enlace:focus-within{outline:2px solid #fff;outline-offset:2px}
  .rep-oculto{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
  @media(max-width:620px){.rep{left:12px;right:12px;bottom:12px;width:auto}.rep-ondas{display:none}.rep-barra{gap:10px}.rep-vol input{width:64px}}
  @media(prefers-reduced-motion:reduce){.rep-sonando .rep-ondas i{animation:none;transform:scaleY(.6)}}`;
  // Las teclas del reproductor no llegan a los atajos del aula.
  for (const t of ['keydown', 'keypress', 'keyup']) raiz.addEventListener(t, (e) => e.stopPropagation());

  function ponerTema(t) {
    if (!PIEZAS[t]) return;
    tema = t;
    raiz.classList.add('rep');
    raiz.classList.toggle('rep-tron', t === 'tron'); raiz.classList.toggle('rep-ciudad', t === 'ciudad');
    if (!sonando && (!fuente || fuente.tipo === 'youtube')) { fuente = cancion(); pintar(); }
  }
  function montar(destino, t) {
    if (raiz.isConnected) return;
    destino.append(css, raiz);
    ponerTema(t);
    chrome.storage.local.get('musica').then(({ musica }) => {
      if (!musica) return;
      Object.assign(pref, musica);
      volumen = pref.volumen; $('[type=range]').value = volumen * 100; plegar(pref.plegado);
      if (!sonando) ponerTema(tema);
    });
  }
  (globalThis.Umbral ??= {}).musica = { montar, tema: ponerTema, idYoutube, construir };
})();
