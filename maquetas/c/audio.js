/* Reproductor de archivos locales para navegador. Script clásico. */
(() => {
  "use strict";

  const FUNDIDO = 1.5;
  const temas = new Set(["red", "ciudad", "local"]);
  const archivos = new Map();
  let contexto;
  let salida;
  let actual;
  let solicitud = 0;
  let nivel = 0.35;

  function comprobarTema(tema) {
    if (!temas.has(tema)) throw new RangeError("Tema desconocido.");
  }

  async function cargar(tema, archivo) {
    comprobarTema(tema);
    if (!(archivo instanceof Blob) || !archivo.size) throw new TypeError("Elige un archivo de audio.");
    const anterior = archivos.get(tema);
    const entrada = { muestras: new WeakMap(), pendiente: true };
    archivos.set(tema, entrada);
    const url = URL.createObjectURL(archivo);
    try {
      const respuesta = await fetch(url);
      if (!respuesta.ok) throw new Error("No se pudo leer el archivo local.");
      entrada.datos = await respuesta.arrayBuffer();
      entrada.pendiente = false;
    } catch (error) {
      if (archivos.get(tema) === entrada) {
        if (anterior && !anterior.pendiente) archivos.set(tema, anterior);
        else archivos.delete(tema);
      }
      throw error;
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  function cerrarBucle(ctx, audio) {
    const cruce = Math.min(Math.round(audio.sampleRate * 0.035), Math.floor(audio.length / 4));
    if (!cruce) return audio;
    const longitud = audio.length - cruce;
    const bucle = ctx.createBuffer(audio.numberOfChannels, longitud, audio.sampleRate);
    for (let canal = 0; canal < audio.numberOfChannels; canal++) {
      const original = audio.getChannelData(canal);
      const destino = bucle.getChannelData(canal);
      destino.set(original.subarray(0, longitud));
      for (let i = 0; i < cruce; i++) {
        const mezcla = 0.5 - 0.5 * Math.cos(Math.PI * i / cruce);
        destino[i] = original[longitud + i] * (1 - mezcla) + original[i] * mezcla;
      }
    }
    return bucle;
  }

  async function obtenerBucle(ctx, tema) {
    comprobarTema(tema);
    const entrada = archivos.get(tema);
    if (!entrada || entrada.pendiente) throw new Error("Primero elige un archivo de audio para este tema.");
    let muestra = entrada.muestras.get(ctx);
    if (!muestra) {
      muestra = ctx.decodeAudioData(entrada.datos.slice(0)).then(audio => cerrarBucle(ctx, audio));
      entrada.muestras.set(ctx, muestra);
    }
    try {
      return await muestra;
    } catch {
      entrada.muestras.delete(ctx);
      throw new Error("El navegador no pudo abrir el archivo de audio.");
    }
  }

  function crearSalida(ctx, volumen) {
    const ganancia = ctx.createGain();
    ganancia.gain.value = volumen;
    const limitador = ctx.createWaveShaper();
    const curva = new Float32Array(8193);
    for (let i = 0; i < curva.length; i++) {
      const entrada = 2 * i / (curva.length - 1) - 1;
      const magnitud = Math.abs(entrada);
      const salidaLimitada = magnitud <= 0.8 ? magnitud : 0.8 + 0.17 * Math.tanh((magnitud - 0.8) / 0.17);
      curva[i] = Math.sign(entrada) * salidaLimitada;
    }
    limitador.curve = curva;
    ganancia.connect(limitador);
    limitador.connect(ctx.destination);
    return { ganancia, limitador };
  }

  function crearPista(ctx, audio, destino, alTerminar = () => {}) {
    const fuente = ctx.createBufferSource();
    const envolvente = ctx.createGain();
    fuente.buffer = audio;
    fuente.loop = true;
    envolvente.gain.value = 0;
    fuente.connect(envolvente);
    envolvente.connect(destino);
    fuente.onended = () => {
      fuente.disconnect();
      envolvente.disconnect();
      fuente.onended = null;
      alTerminar();
    };
    return { fuente, ganancia: envolvente.gain };
  }

  function fundirSalida(pista, instante) {
    const nivelActual = Math.min(1, Math.max(0, (instante - pista.inicio) / FUNDIDO));
    pista.ganancia.cancelScheduledValues(instante);
    pista.ganancia.setValueAtTime(nivelActual, instante);
    pista.ganancia.linearRampToValueAtTime(0, instante + FUNDIDO);
    pista.fuente.stop(instante + FUNDIDO);
  }

  async function iniciar(tema) {
    comprobarTema(tema);
    if (!contexto) {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) throw new Error("Este navegador no admite Web Audio.");
      contexto = new Audio();
      salida = crearSalida(contexto, nivel);
    }
    const turno = ++solicitud;
    const entrada = archivos.get(tema);
    const [, audio] = await Promise.all([contexto.resume(), obtenerBucle(contexto, tema)]);
    if (turno !== solicitud || archivos.get(tema) !== entrada) return false;
    if (actual && actual.tema === tema && actual.entrada === entrada) return true;
    const instante = contexto.currentTime + 0.02;
    const pista = crearPista(contexto, audio, salida.ganancia);
    pista.tema = tema;
    pista.entrada = entrada;
    pista.inicio = instante;
    pista.offset = (entrada.posicion || 0) % audio.duration;
    pista.duracion = audio.duration;
    pista.ganancia.setValueAtTime(0, instante);
    pista.ganancia.linearRampToValueAtTime(1, instante + FUNDIDO);
    pista.fuente.start(instante, pista.offset);
    if (actual) fundirSalida(actual, instante);
    actual = pista;
    return true;
  }

  function detener(conservarPosicion = false) {
    solicitud++;
    if (!actual) return;
    const instante = contexto.currentTime;
    const transcurrido = Math.max(0, instante - actual.inicio);
    actual.entrada.posicion = conservarPosicion ? (actual.offset + transcurrido) % actual.duracion : 0;
    fundirSalida(actual, instante);
    actual = null;
  }

  function volumen(valor) {
    if (arguments.length === 0) return nivel;
    if (typeof valor !== "number" || !Number.isFinite(valor)) throw new TypeError("Indica un volumen entre 0 y 1.");
    nivel = Math.max(0, Math.min(1, valor));
    if (salida) salida.ganancia.gain.setTargetAtTime(nivel, contexto.currentTime, 0.045);
    return nivel;
  }

  /* Tras await Ambiente.cargar(tema, archivo), llama a construir y luego a contexto.startRendering(). */
  async function construir(ctx, tema, segundos) {
    if (!Number.isFinite(segundos) || segundos <= 0) throw new RangeError("Indica una duración positiva en segundos.");
    const audio = await obtenerBucle(ctx, tema);
    const duracion = typeof ctx.length === "number" ? Math.min(segundos, ctx.length / ctx.sampleRate) : segundos;
    const { ganancia, limitador } = crearSalida(ctx, nivel);
    const pista = crearPista(ctx, audio, ganancia, () => {
      ganancia.disconnect();
      limitador.disconnect();
    });
    const inicio = ctx.currentTime;
    const final = inicio + duracion;
    const fundido = Math.min(FUNDIDO, duracion / 2);
    pista.ganancia.setValueAtTime(0, inicio);
    pista.ganancia.linearRampToValueAtTime(1, inicio + fundido);
    pista.ganancia.setValueAtTime(1, final - fundido);
    pista.ganancia.linearRampToValueAtTime(0, final);
    pista.fuente.start(inicio);
    pista.fuente.stop(final);
  }

  window.Ambiente = Object.freeze({
    iniciar, detener, volumen, cargar,
    get activo() { return Boolean(actual); }
  });
  window.construir = construir;
})();
