# Ficha para la Chrome Web Store

Paquete: `node tienda/empaquetar.mjs` y subir el ZIP de `tienda/salida/`. Panel: https://chrome.google.com/webstore/devconsole

## Ficha

- **Nombre:** Umbral
- **Categoría:** Educación (o la más parecida que ofrezca el panel)
- **Idioma:** español
- **Icono:** `extension/iconos/128.png`
- **Capturas (1280×800):** `tienda/imagenes/captura-1.png` a `captura-5.png`
- **Imagen promocional (440×280):** `tienda/imagenes/promo-440x280.png`

**Descripción:**

> Umbral le da otra cara al aula virtual de la UNALM (aula.lamolina.edu.pe).
>
> • La próxima entrega, lo último que subieron y tus cursos, en una sola pantalla.
> • Teoría y práctica del mismo curso, juntas.
> • Buscador y filtro de materiales en cada curso.
> • Dos temas: Estela, con motos de luz, y Neón, con una ciudad de noche.
> • Un reproductor para poner la canción de YouTube que quieras.
>
> Las entregas se hacen en el formulario original del aula, y «Ver original» te devuelve la página de siempre.
>
> Tus datos se quedan en tu navegador: no hay servidor propio, estadísticas ni publicidad.
>
> Proyecto estudiantil de código abierto. No es una extensión oficial ni está afiliada a la UNALM ni a Moodle. Necesitas una cuenta del aula para usarla.

## Privacidad

- **Finalidad única:** Cambiar el aspecto y la organización del aula virtual de la UNALM para que cursos, materiales y entregas se encuentren más rápido.
- **`storage`:** Guarda en el navegador el tema, las preferencias de música y una copia de los cursos para no volver a leerlos en cada visita.
- **Acceso a `https://aula.lamolina.edu.pe/*`:** Es el único sitio que la extensión rediseña. Lee sus páginas con la sesión de la persona y muestra su contenido con otro diseño.
- **Código remoto:** No. Todo el JavaScript va en el paquete. El reproductor es un iframe de YouTube que se carga solo al pulsar reproducir.
- **Datos:** la extensión maneja contenido del aula (cursos, entregas y calificaciones) en el dispositivo. Revisar las casillas del panel el día del envío: cambian en enero de 2027.
- **Política de privacidad:** https://github.com/DanfleEG/umbral-moodle/blob/main/PRIVACIDAD.md

## Instrucciones de prueba

> La extensión solo actúa en https://aula.lamolina.edu.pe después de iniciar sesión, y las cuentas son personales de estudiantes de la universidad, así que no podemos facilitar una. Vídeo de la extensión en uso: [ENLACE]. El código y las pruebas, que simulan el aula con datos ficticios, están en https://github.com/DanfleEG/umbral-moodle.

## Antes de enviar

- [ ] Grabar el vídeo (sin datos de otras personas) y poner su enlace arriba.
- [ ] Probar el paquete de `tienda/salida/extension` en el aula real.
- [ ] Cuenta de desarrollador con la cuota pagada y la verificación en dos pasos.
