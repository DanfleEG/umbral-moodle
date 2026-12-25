// node pruebas/correr.mjs capturas   Guarda en UMBRAL_CAPTURAS las tres pantallas, en los dos temas y dos anchos.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';

export default async ({ prueba, igual, pestana, srv, CHROME_FALSO, ORDEN, existe, RAIZ }) => {
  const destino = process.env.UMBRAL_CAPTURAS;
  let codigo = CHROME_FALSO;
  for (const f of ORDEN) if (await existe('extension/' + f)) codigo += ';\n' + await readFile(join(RAIZ, 'extension', f), 'utf8');
  if (destino) await mkdir(destino, { recursive: true });
  for (const [ancho, alto] of [[1440, 1000], [390, 844]]) for (const [nombre, ruta] of [['inicio', '/my/'], ['curso', '/course/view.php?id=1'], ['practica', '/course/view.php?id=2'], ['tarea', '/mod/assign/view.php?id=9'], ['calificada', '/mod/assign/view.php?id=10'],
    ['ingreso', '/login/index.php'], ['foro', '/mod/forum/view.php?id=4'], ['debate', '/mod/forum/discuss.php?d=1'], ['cuestionario', '/mod/quiz/view.php?id=9'], ['entrega', '/mod/assign/view.php?id=9&action=editsubmission']])
    prueba(`${nombre} a ${ancho} px`, async () => {
      const p = await pestana({ ancho, alto });
      await p.antes(`if (top === window) { const ya = () => { ${codigo} }; document.documentElement ? ya() : new MutationObserver((_, o) => { if (document.documentElement) { o.disconnect(); ya(); } }).observe(document, { childList: true }); }`);
      await p.ir(srv.url + ruta);
      const R = `document.querySelector('umbral-app').shadowRoot`;
      for (let i = 0; i < 100 && !await p.evaluar(`!!document.querySelector('umbral-app')?.shadowRoot.querySelector('.hero h1')`); i++) await new Promise((r) => setTimeout(r, 80));
      for (const tema of ['tron', 'ciudad']) {
        await p.evaluar(`Umbral.cambiarTema('${tema}')`); await new Promise((r) => setTimeout(r, 300));
        igual(await p.evaluar('document.documentElement.scrollWidth <= innerWidth'), true);
        const chicos = await p.evaluar(`[...${R}.querySelectorAll('*')].filter(e => !e.closest('svg,style,option,.sr,.rep-oculto') && [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim()) && e.getClientRects().length && parseFloat(getComputedStyle(e).fontSize) < 14).map(e => e.className + ':' + e.textContent.slice(0, 20))`);
        igual([tema, chicos], [tema, []]);
        if (destino) {
          const alto2 = Math.min(await p.evaluar('document.documentElement.scrollHeight'), 2600);
          await p.medida(ancho, alto2); await new Promise((r) => setTimeout(r, 200));
          await writeFile(join(destino, `${tema}-${nombre}-${ancho}.png`), await p.captura()); await p.medida(ancho, alto);
        }
      }
      igual(p.errores, []); await p.cerrar();
    });
};
