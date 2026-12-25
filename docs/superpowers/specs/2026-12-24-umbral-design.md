# Umbral: diseño de la primera versión

Fecha: 24 de diciembre de 2026. Estado: aprobado por el usuario, con la opción 2 (pantallas propias dentro del aula).

## Qué es y para qué

Extensión de Chrome que cambia la cara del aula virtual de la UNALM (Moodle 3.3.9). El aula es fea y, sobre todo, incómoda: cada profesor ordena a su manera, la mayoría solo sube materiales y hay que entrar curso por curso para saber qué hay de nuevo. Umbral reúne eso en una sola pantalla, con estilo cyberpunk y música.

**Sale bien si:** al abrir el aula se ve en segundos qué hay que entregar y qué se subió, y da gusto usarla.
**Sale mal si:** se ve bonita pero esconde un archivo, una fecha o una tarea que el aula sí mostraba.

## Decidido con el usuario

- Nombre **Umbral**, con el símbolo de la puerta.
- Dos temas: **Tron** (`maquetas/c/motos.html`) y **amarillo** (`maquetas/a/ciudad.html`).
- En Tron: motos vistas desde arriba, estelas blanca y naranja al pasar por un cuadro, blanco para lo disponible y naranja para lo que exige algo, barra superior sólida.
- Iconos de archivo con el nombre del tipo escrito. Los dos temas los usan.
- Reproductor con una canción por tema, enlace propio de YouTube o YouTube Music, archivo propio y botón para plegar el vídeo.

## Alcance

| Pantalla | Qué hace |
|---|---|
| Inicio | Próxima entrega, subidas recientes, mis cursos, entregas; ciclos anteriores plegados |
| Curso | Materiales en las secciones del profesor, con buscador y filtro por tipo |
| Tarea | Instrucciones, fecha límite, estado y archivos entregados |

**Fuera de la primera versión:** foros, cuestionarios, notas, mensajes, perfil, calendario e inicio de sesión. Llevan la cabecera y el estilo de Umbral alrededor del contenido de Moodle (añadido el 25 de diciembre); el inicio de sesión y los intentos de cuestionario se ven como hoy. Tampoco hay avisos, ni descarga de varios archivos a la vez.

## Maneras de hacerlo

1. **Solo colores (CSS) sobre el aula.** Lo más barato y difícil de romper, pero no reorganiza nada: no cumple el objetivo.
2. **Pantallas propias dentro del aula.** La extensión lee las páginas del aula con la sesión ya abierta y dibuja encima las de las maquetas. Permite reorganizar y las direcciones siguen siendo las del aula. Depende del HTML del aula. **Elegida.**
3. **Panel aparte, en una pestaña de la extensión.** Independiente del aspecto del aula, pero cada clic en un curso devuelve a la página fea.

## Cómo funciona

- Un script se activa solo en `https://aula.lamolina.edu.pe`. En inicio, curso y tarea oculta el contenido original y dibuja el suyo; en las demás deja el contenido de Moodle en su sitio y le pone cabecera y estilo.
- **Datos:** se leen del HTML de las páginas del aula, pedidas con la sesión abierta. No hay token ni contraseña.
- **Sin recargas entre las tres pantallas:** se cambia de una a otra pidiendo los datos por detrás y actualizando la dirección. Es más rápido y la canción no se corta. Al salir a una página no cubierta sí se corta.
- **Entregar:** el botón lleva al formulario original de Moodle. La extensión no sube archivos por su cuenta: un fallo ahí podría costar una nota.
- **Si algo no se puede leer, se muestra el aula original**, nunca una pantalla incompleta sin aviso. El botón «Ver original» está siempre a mano.
- **Todo elemento del curso aparece**, aunque sea de un tipo que Umbral no conoce: se muestra con su nombre y un enlace.
- **Secciones:** se respetan los nombres y el orden del profesor. No se inventan semanas.
- **Teoría y práctica:** agrupadas por el código del curso, con pestañas. Sin código reconocible, el curso va solo.
- **Guardado en el navegador:** tema, canción, volumen, y copia de los datos leídos para abrir rápido. La copia se separa por usuario y se borra al cerrar sesión en el aula. Nada sale a servidores propios; no los hay.

## Límites

- Manifest V3, sin código remoto, sin dependencias ni compilación.
- Permisos: `storage` y acceso solo a `aula.lamolina.edu.pe`.
- Lo que venga del aula se inserta como texto. Las instrucciones con formato se limpian antes de mostrarse.
- Sin logotipos, personajes, naves ni audio de terceros dentro del paquete. Se incluyen las licencias OFL de las fuentes.
- Pocas peticiones a la vez, para no cargar el servidor de la universidad.
- Teclado, contraste AA, `prefers-reduced-motion` y botón para pausar el fondo, como en las maquetas.

## Comprobado en el aula real

Con la sesión del usuario, solo lectura, el 24 de diciembre de 2026.

- **Fechas:** no están en la página, pero el servicio `core_course_get_updates_since` responde con la sesión normal y da la última modificación de cada elemento. Es la fecha de creación *o de cambio*, así que el título será «Subido o actualizado».
- **Entregas:** `core_calendar_get_action_events_by_timesort` da las tareas con fecha límite de todos los cursos.
- **Teoría y práctica:** el nombre es idéntico; las distingue el código corto de la ruta (`XX1234-T-0101`, `XX1234-P-0102`). **Cambia la regla:** se agrupan por el código del curso (`XX1234`) y dentro se elige con pestañas. Las secciones de cada profesor no se mezclan.
- **Ciclos:** el aula no los separa: los 15 cursos salen «en progreso», incluso los de 2022. Umbral pliega como «Sin actividad reciente» los grupos sin cambios en 180 días.
- **Tipo de archivo:** se deduce del icono (`pdf-24`, `document-24`…). Los `.ipynb` salen como texto, y no aparece el tamaño. Averiguar ambos exige abrir el archivo, y eso quedaría registrado como visto ante el profesor: no se hace.
- **Carpetas:** su página lista los archivos con extensión. Se pide solo cuando el usuario la despliega.
- **YouTube:** el reproductor funciona dentro de las páginas del aula.
- **Visitas:** pedir la página de un curso cuenta como visita. Se pide solo si el servicio de cambios indica novedades o si no hay copia.
- **La marca «finalizado» de cada elemento** no se muestra en la primera versión; sigue en «Ver original».

## Pruebas

- La lectura de páginas se prueba con copias del HTML real **sin nombres ni datos personales**.
- Comparación en el aula real: cada curso debe mostrar los mismos elementos que la página original.
- Antes y después de las tres pantallas, en los dos temas.

## Antes de publicar en la tienda

- Plegar el vídeo mientras suena YouTube incumple sus condiciones. Propuesta de Claude: conservarlo en la versión personal y quitarlo en la de la tienda. **Decide el usuario.**
- Política de privacidad, icono y capturas con datos ficticios, y la aclaración de que es un proyecto estudiantil no oficial.

## A criterio de quien construya

Nombres y división de archivos, forma de la copia local y cuánto dura, y detalles de adaptación de las maquetas.
