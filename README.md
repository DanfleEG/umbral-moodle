# Umbral

Extensión con estilo cyberpunk para el [aula virtual de la UNALM](https://aula.lamolina.edu.pe). Proyecto estudiantil, no oficial.

Muestra primero lo que importa (la próxima entrega, lo último que subieron y tus cursos) y trae dos temas con música. En foros, cuestionarios y demás páginas pone su cabecera y su estilo alrededor del contenido de Moodle.

| Tron | Cyberpunk |
|---|---|
| ![Inicio de Umbral con el tema Tron: motos de luz sobre una rejilla oscura](docs/imagenes/tron.png) | ![Inicio de Umbral con el tema Cyberpunk: amarillo, con una ciudad cyberpunk](docs/imagenes/cyberpunk.png) |

Las imágenes usan datos ficticios. Estado: primera versión, todavía sin publicar en la Chrome Web Store.

## Instalar la extensión

1. Abre `chrome://extensions` en Chrome o Chromium y activa «Modo de desarrollador».
2. Pulsa «Cargar descomprimida» y elige la carpeta `extension/`.
3. Entra en https://aula.lamolina.edu.pe con tu cuenta. La primera vez tarda, porque lee todos tus cursos; eso cuenta como una visita a cada uno.

En Firefox: `about:debugging#/runtime/this-firefox` → «Cargar complemento temporal…» → `extension/manifest.json`. Se quita al cerrar el navegador.

[Política de privacidad](PRIVACIDAD.md). «Ver original» devuelve la página del aula. No envía tus datos a ningún servidor propio: la copia de tus cursos se queda en tu navegador. YouTube solo se carga si pulsas reproducir. La extensión solo lee: las entregas se hacen en el formulario de Moodle.

## Arquitectura

![Arquitectura de Umbral: Moodle entrega HTML y JSON a datos.js, dentro de la extensión; leer.js limpia el HTML y chrome.storage.local guarda una copia. arranque.js decide según la página y pantallas.js dibuja inicio, curso y tarea, o pone un marco a otras páginas. El acceso y los intentos de cuestionario quedan sin cambios. YouTube solo se carga al pulsar reproducir.](docs/arquitectura/umbral.png)

La fuente es `docs/arquitectura/umbral.html`, hecha con [stack-diagram](https://github.com/caru-ini/stack-diagram).

## Pruebas

`node pruebas/correr.mjs [leer|datos|pantallas|musica|arranque|capturas]`, contra un aula falsa con páginas anonimizadas. Necesita node 22 y el Chromium sin ventana de Playwright (u otro en `UMBRAL_NAVEGADOR`).

## Paquete para la tienda

`node tienda/empaquetar.mjs` crea el ZIP. Esa versión llama Estela y Neón a los temas y no permite ocultar el vídeo. Los textos están en [tienda/ficha.md](tienda/ficha.md).

## Maquetas

Datos ficticios. YouTube no funciona si se abren como archivo, así que hay que servirlas:

```bash
python3 -m http.server 8907 --bind 127.0.0.1 --directory maquetas
```

- Tema Tron (elegido): http://localhost:8907/c/motos.html
- Tema Cyberpunk (elegido): http://localhost:8907/a/ciudad.html

`musica.js` es el reproductor y `motos.js` el fondo animado. Los demás `.html` son propuestas anteriores.

## Créditos

- **Codex** (OpenAI): código base de las maquetas, lectura del aula y sus datos, pantallas y los dos temas.
- **Claude** (Anthropic): arranque y rutas, marco de las demás páginas, reproductor, animación de las motos, iconos, pruebas y ajustes.
- **Fuentes:** Chakra Petch, Rajdhani, Orbitron, Oxanium y Share Tech Mono, con licencia SIL OFL 1.1 (`extension/fuentes/OFL-*.txt`).

Umbral no está afiliada a la UNALM, a Moodle ni a los titulares de las obras que inspiran los temas.

## Licencia

Código con licencia [MIT](LICENSE). Las fuentes conservan la suya, SIL OFL 1.1.
