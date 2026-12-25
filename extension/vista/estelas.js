(() => {
  'use strict';
  const U = globalThis.Umbral ??= {};
  const selectorEstelas = '.upload, .ribbon, .status, .tasks';
  const movimientoReducido = matchMedia('(prefers-reduced-motion: reduce)');
  const espaciosSVG = 'http://www.w3.org/2000/svg';
  const cuadrosConPuntero = new WeakSet();
  const tieneEstelas = cuadro => cuadrosConPuntero.has(cuadro) ||
    cuadro.matches(':focus-visible') || Boolean(cuadro.querySelector(':focus-visible'));

  function formaDelBorde(cuadro, w, h) {
    const x = w - 1.5, y = h - 1.5, i = 1.5;
    if (cuadro.matches('.exige')) {
      return `M15 ${i}H${x-14}L${x} 14V${h*.42}L${x-9} ${h*.5}L${x} ${h*.58}V${y-15}L${x-15} ${y}H${i}V15Z`;
    }
    const r = Math.min(24, h/2 - i, w/2 - i);
    return `M${r} ${i}H${w-r}Q${x} ${i} ${x} ${r}V${h-r}Q${x} ${y} ${w-r} ${y}
      H${r}Q${i} ${y} ${i} ${h-r}V${r}Q${i} ${i} ${r} ${i}Z`;
  }

  function dibujarEstelas(cuadro) {
    const anterior = cuadro.querySelector(':scope > .trail-outline');
    if (anterior?.classList.contains('lit')) return;
    anterior?.remove();
    const {width:w,height:h} = cuadro.getBoundingClientRect();
    if (!w || !h || cuadro.getRootNode().host.dataset.tema !== 'tron') return;
    const svg = cuadro.ownerDocument.createElementNS(espaciosSVG,'svg');
    svg.setAttribute('class','trail-outline');
    svg.setAttribute('aria-hidden','true');
    svg.setAttribute('focusable','false');
    svg.setAttribute('viewBox',`0 0 ${w} ${h}`);
    svg.setAttribute('preserveAspectRatio','none');
    cuadro.append(svg);

    const d = formaDelBorde(cuadro,w,h);
    function trazo(color, halo) {
      const path = cuadro.ownerDocument.createElementNS(espaciosSVG,'path');
      path.setAttribute('d',d);
      path.setAttribute('stroke',color);
      path.style.filter = `drop-shadow(0 0 3px ${halo})`;
      svg.append(path);
      return path;
    }
    const blanco = trazo('#fff','#59f0ed');
    const naranja = trazo('#ff831f','#ff6a00');
    const perimetro = blanco.getTotalLength();
    const mitad = perimetro / 2;
    const duracion = mitad / 280 * 1000;
    for (const [linea,inicio,color,halo] of [
      [blanco,0,'#fff','#59f0ed'],
      [naranja,mitad,'#fff0d1','#ff6a00']
    ]) {
      linea.style.strokeDasharray = `${mitad} ${perimetro}`;
      linea.style.strokeDashoffset = -inicio;
      if (movimientoReducido.matches) continue;
      linea.animate([
        {strokeDasharray:`0 ${perimetro}`},
        {strokeDasharray:`${mitad} ${perimetro}`}
      ],{duration:duracion,easing:'linear'});
      const cabeza = trazo(color,halo);
      cabeza.classList.add('head');
      const largo = 13;
      cabeza.style.strokeDasharray = `${largo} ${perimetro}`;
      const viaje = inicio + Math.max(0,mitad-largo);
      cabeza.style.opacity = 0;
      cabeza.animate([
        {strokeDashoffset:-inicio,opacity:0,offset:0},
        {strokeDashoffset:-(inicio+(viaje-inicio)*.045),opacity:1,offset:.045},
        {strokeDashoffset:-(inicio+(viaje-inicio)*.965),opacity:1,offset:.965},
        {strokeDashoffset:-viaje,opacity:0,offset:1}
      ],{duration:duracion,easing:'linear'}).onfinish = () => cabeza.remove();
    }

    if (movimientoReducido.matches) svg.classList.add('lit');
    else requestAnimationFrame(() => { if (tieneEstelas(cuadro)) svg.classList.add('lit'); });
  }

  function apagarEstelas(cuadro) {
    const svg = cuadro.querySelector(':scope > .trail-outline');
    if (!svg || tieneEstelas(cuadro)) return;
    svg.classList.remove('lit');
    if (movimientoReducido.matches) svg.remove();
    else setTimeout(() => { if (!svg.classList.contains('lit')) svg.remove(); },520);
  }

  function montar(main) {
    main.addEventListener('pointerover', evento => {
      if (evento.pointerType === 'touch') return;
      const cuadro = evento.target.closest(selectorEstelas);
      if (cuadro && !cuadro.contains(evento.relatedTarget)) {
        cuadrosConPuntero.add(cuadro);
        dibujarEstelas(cuadro);
      }
    });
    main.addEventListener('pointerout', evento => {
      const cuadro = evento.target.closest(selectorEstelas);
      if (cuadro && !cuadro.contains(evento.relatedTarget)) {
        cuadrosConPuntero.delete(cuadro);
        apagarEstelas(cuadro);
      }
    });
    main.addEventListener('focusin', evento => {
      const cuadro = evento.target.closest(selectorEstelas);
      if (cuadro && evento.target.matches(':focus-visible')) dibujarEstelas(cuadro);
    });
    main.addEventListener('focusout', evento => {
      const cuadro = evento.target.closest(selectorEstelas);
      if (cuadro && !cuadro.contains(evento.relatedTarget)) queueMicrotask(() => apagarEstelas(cuadro));
    });
  }

  U.estelas = { montar };
})();
