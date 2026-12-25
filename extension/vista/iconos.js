(() => {
  'use strict';
  const U = globalThis.Umbral ??= {};
  const ns = 'http://www.w3.org/2000/svg';
  const interfaz = {
    "arrow": [{"d": "M4 19 17 6m-9 0h9v9m-4 4h7V12"}],
    "right": [{"data-pending": "", "d": "m9 5 6 7-6 7m4-14 6 7-6 7"}],
    "down": [{"d": "m5 8 7 7 7-7m-10 8 3 3 3-3"}],
    "back": [{"d": "M20 12H4m6-6-6 6 6 6m5 3H7"}],
    "archive": [{"d": "m12 3 9 5v10l-9 4-9-4V8zm-9 5 9 5 9-5m-9 5v9m-4-12 8-5"}],
    "calendar": [{"d": "M7 4h13v14l-3 3H4V7zm-3 5h16M8 2v4m8-4v4m-8 8h2m4 0h2m-8 3h2"}],
    "clock": [{"d": "m12 2 8.7 5v10L12 22l-8.7-5V7zm0 4v6l4 2"}],
    "check": [{"d": "m12 2 8.7 5v10L12 22l-8.7-5V7zm-4 10 3 3 6-6"}],
    "search": [{"d": "m10 3 6 3.5v7L10 17l-6-3.5v-7zm5 12 5 5"}],
    "download": [{"d": "M12 3v12m-4-4 4 4 4-4m-13 6h3l2 3h8l2-3h3"}],
    "upload": [{"d": "M12 15V3m-4 4 4-4 4 4m-13 10h3l2 3h8l2-3h3"}],
    "folder": [{"d": "m3 8 3-3h6l3 3h6v10l-3 3H3zm0 4h18"}],
    "next": [{"d": "M3 12h17m-6-6 6 6-6 6m-8-9h3m-3 6h3"}],
    "previous": [{"d": "m15 5-6 7 6 7m-4-14-6 7 6 7"}],
    "marca": [{"d": "M4 27V13a10 10 0 0 1 20 0v14", "fill": "none", "stroke": "#fff", "stroke-width": "3"}, {"d": "M10 21v-8a4 4 0 0 1 8 0v8z", "fill": "#ff7a18", "stroke": "none"}, {"d": "M10 23h8l3 4H7z", "fill": "#ff7a18", "stroke": "none", "opacity": ".6"}],
  };
  const archivos = {
    "PDF": ["#ff5a5f", "M14 10h12M14 15h20M14 20h20"],
    "DOCX": ["#5aa2ff", "m13 10 4 11 4-9 4 9 4-11"],
    "XLSX": ["#3ddc84", "M13 9h20v13H13zM13 13.3h20M13 17.7h20M20 9v13"],
    "CSV": ["#b6e35a", "M14 10h3m4 0h4m4 0h4M14 15.5h3m4 0h4m4 0h4M14 21h3m4 0h4m4 0h4"],
    "PPTX": ["#ff8fd0", "M13 22h21M16 22v-5m5 5V9m5 13v-8m5 8V11"],
    "IPYNB": ["#c79bff", "m18 10-5 5.5 5 5.5M29 10l5 5.5-5 5.5M25.5 9l-4 13"],
    "HOJA": ["#73dfab", "M13 9h21v13H13zm0 4h21m-21 4h21m-14-8v13m7-13v13"],
    "TEXTO": ["#d9f5f3", "M14 10h20M14 15h17M14 20h13"],
    "WEB": ["#8be6f0", "M13 9h22v13H13zm0 5h22m-18-3h1m3 0h1"],
    "VIDEO": ["#ffc58b", "M13 9h22v13H13zm9 3 7 4-7 4z"],
    "ZIP": ["#ffd45e", "M19 8h5m0 3h5m-10 3h5m0 3h5m-10 3h5m0 3h5"],
    "ENLACE": ["#7ee4ed", "M23 11l5-3q5-2 7 2t-3 7l-4 2m-8-6-5 3q-4 2-2 5t7 1l4-2m-5-4 10-5"],
    "PÁGINA": ["#a9e3ea", "M14 8h20v15H14zm3 3h14m-14 4h14m-14 4h8"],
    "TAREA": ["#ffab76", "M14 8h19v15H14zm4 8 3 3 7-7"],
    "CUESTIONARIO": ["#e1b4ff", "M20 12q0-4 5-4t5 4q0 2-3 3l-2 3m0 3v1"],
    "FORO": ["#9df4dc", "M13 9h21v11H23l-5 4v-4h-5zm5 5h11m-11 3h8"],
    "ARCHIVO": ["#d9f5f3", "M14 10h12M14 15h20M14 20h20"],
    "DOC": ["#5aa2ff", "m13 10 4 11 4-9 4 9 4-11"],
    "XLS": ["#3ddc84", "M13 9h20v13H13zM13 13.3h20M13 17.7h20M20 9v13"],
    "PPT": ["#ff8fd0", "M13 22h21M16 22v-5m5 5V9m5 13v-8m5 8V11"],
  };

  function svgNodo(nombre, atributos) {
    const nodo = document.createElementNS(ns, nombre);
    for (const [atributo, valor] of Object.entries(atributos)) nodo.setAttribute(atributo, valor);
    return nodo;
  }

  function icono(nombre) {
    const marca = nombre === 'marca';
    const svg = svgNodo('svg', {
      class: marca ? 'icon marca-icono' : 'icon',
      viewBox: marca ? '0 0 28 28' : '0 0 24 24',
      'aria-hidden': 'true', focusable: 'false'
    });
    const figuras = Object.hasOwn(interfaz, nombre) ? interfaz[nombre] : interfaz.arrow;
    svg.append(...figuras.map(forma => svgNodo('path', forma)));
    return svg;
  }

  function archivo(etiqueta) {
    const nombre = String(etiqueta || 'ARCHIVO').trim().toLocaleUpperCase('es') || 'ARCHIVO';
    const svg = svgNodo('svg', {
      class: 'glyph', viewBox: '0 0 48 50', role: 'img', 'aria-label': nombre, focusable: 'false'
    });
    const trazo = (d, atributos = {}) => svgNodo('path', { d, ...atributos });
    if (nombre === 'CARPETA') {
      svg.append(
        trazo('M4 11q0-3 3-3h12l5 6h17q3 0 3 3v3H4z', { class: 'lleno', fill: '#ffd45e' }),
        trazo('M4 19h40v20q0 3-3 3H7q-3 0-3-3z', { class: 'lleno', fill: '#ffe59a' })
      );
      return svg;
    }

    const [color, dibujo] = Object.hasOwn(archivos, nombre) ? archivos[nombre] : archivos.ARCHIVO;
    svg.style.color = color;
    const texto = svgNodo('text', { x: 24, y: 39.5, 'text-anchor': 'middle' });
    const letras = Array.from(nombre);
    texto.textContent = letras.length > 5 ? letras.slice(0, 4).join('') + '…' : nombre;
    if (letras.length >= 5) {
      texto.setAttribute('textLength', '39');
      texto.setAttribute('lengthAdjust', 'spacingAndGlyphs');
    }
    svg.append(
      trazo('M8 4q0-2 2-2h20l10 10v34q0 2-2 2H10q-2 0-2-2z', { fill: '#0b1b1e' }),
      trazo('M30 2v10h10'), trazo(dibujo),
      trazo('M3 26h42q2 0 2 2v13q0 2-2 2H3q-2 0-2-2V28q0-2 2-2z', { class: 'lleno', fill: color }),
      texto
    );
    return svg;
  }

  U.iconos = { archivo, interfaz: icono };
})();
