(() => {
  const { musica, motos } = globalThis.Umbral;

  function espacio() {
    const host = document.createElement('div');
    document.body.append(host);
    return host.attachShadow({ mode: 'open' });
  }

  prueba('El reproductor se monta una sola vez y conserva el iframe al cambiar de tema', () => {
    const raiz = espacio();
    try {
      musica.montar(raiz, 'tron');
      const marco = raiz.querySelector('iframe');
      igual(Boolean(marco), true);
      musica.montar(raiz, 'ciudad');
      igual(raiz.querySelectorAll('aside').length, 1);
      igual(raiz.querySelectorAll('style').length, 1);
      igual(raiz.querySelector('aside').classList.contains('rep-tron'), true);
      musica.tema('ciudad');
      igual(raiz.querySelector('aside').classList.contains('rep-ciudad'), true);
      igual(raiz.querySelector('iframe') === marco, true);
      igual(marco.hasAttribute('src'), false);
    } finally {
      raiz.host.remove();
    }
  });

  prueba('El identificador de YouTube se obtiene sin abrir el enlace', () => {
    const id = 'AbCdEfGh123';
    igual(musica.idYoutube('https://www.youtube.com/watch?v=' + id), id);
    igual(musica.idYoutube('https://youtu.be/' + id), id);
    igual(musica.idYoutube('https://music.youtube.com/watch?v=' + id), id);
    igual(musica.idYoutube('https://youtube.com.ejemplo.test/watch?v=' + id), null);
  });

  prueba('Al cambiar de cielo solo queda el lienzo actual y parar lo retira', () => {
    const raiz = espacio();
    const cielos = Array.from({ length: 2 }, () => {
      const cielo = document.createElement('div');
      cielo.className = 'cielo';
      cielo.style.height = '160px';
      raiz.append(cielo);
      return cielo;
    });
    let parar = () => {};
    try {
      parar = motos.montar(cielos[0]);
      igual(raiz.querySelectorAll('canvas').length, 1);
      parar();
      parar = motos.montar(cielos[1]);
      igual(raiz.querySelectorAll('canvas').length, 1);
      igual(cielos[1].querySelectorAll('canvas, button').length, 2);
      parar();
      igual(raiz.querySelectorAll('canvas, button, style').length, 0);
    } finally {
      parar();
      raiz.host.remove();
    }
  });
})();

prueba('la canción sigue al cambiar de tema y la nueva entra en el siguiente play', async () => {
  const raiz = document.body.appendChild(document.createElement('div')).attachShadow({ mode: 'open' });
  document.querySelectorAll('div').forEach(d => d.shadowRoot && d.shadowRoot !== raiz && d.remove()); // el reproductor es único
  Umbral.musica.montar(raiz, 'tron');
  const marco = raiz.querySelector('iframe'), tocar = raiz.querySelector('[data-accion=tocar]');
  tocar.click(); igual(marco.dataset.id, 'NOMa56y_Was');
  Umbral.musica.tema('ciudad'); igual(marco.dataset.id, 'NOMa56y_Was');
  igual(raiz.querySelector('.rep').classList.contains('rep-ciudad'), true);
  tocar.click(); tocar.click(); igual(marco.dataset.id, 'gzbLODUb1sA');
});
