// node tienda/empaquetar.mjs   Crea tienda/salida/umbral-<versión>.zip con los cambios que pide la tienda:
// temas sin nombres de marcas ajenas y el vídeo siempre a la vista mientras suena (condiciones de YouTube).
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

const salida = join(import.meta.dirname, 'salida'), copia = join(salida, 'extension');
await rm(salida, { recursive: true, force: true });
await mkdir(salida, { recursive: true });
await cp(join(import.meta.dirname, '../extension'), copia, { recursive: true });

async function cambiar(archivo, ...cambios) {
  let texto = await readFile(join(copia, archivo), 'utf8');
  for (const [antes, despues] of cambios) {
    if (texto.split(antes).length !== 2) throw new Error(`${archivo}: «${antes}» debe aparecer una sola vez`);
    texto = texto.replace(antes, despues);
  }
  await writeFile(join(copia, archivo), texto);
}
await cambiar('vista/pantallas.js', ["'Tron'", "'Estela'"], ["'Cyberpunk'", "'Neón'"]);
await cambiar('vista/musica.js',
  ['function plegar(si) {', 'function plegar() {\n    const si = false;'],
  ['.rep-con-video .rep-plegar{display:grid}', '']);

const { version } = JSON.parse(await readFile(join(copia, 'manifest.json'), 'utf8'));
execFileSync('zip', ['-qrX', `../umbral-${version}.zip`, '.'], { cwd: copia });
console.log(join(salida, `umbral-${version}.zip`));
