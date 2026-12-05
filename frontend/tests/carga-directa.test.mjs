/**
 * Carga directa: alguien abre `/p/<slug>` o `/ocasion/<slug>` desde el link de un video (sin pasar por la portada).
 * Arranca el Router sobre el HTML prerenderizado de ESA ruta y comprueba que el montaje del cliente deja el contenido.
 *
 * Corre con `--import ./tests/compilado.loader.mjs` para montar los planes COMPILADOS, como en el navegador
 * (así lo hace `npm test`):
 *
 *     node --import ./tests/compilado.loader.mjs tests/carga-directa.test.mjs ocasion        (o producto, o p/<slug>)
 */

import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

const { CATALOGO } = await import('../data/catalogo.js');
const { OCASIONES } = await import('../data/ocasiones.js');
const { LOTE } = await import('../components/catalogo-lista.component.js');

/* Argumento: `producto` (el primero del catálogo), `ocasion` (la primera con productos) o una ruta (`p/<slug>`). */
const argumento = process.argv[2] ?? 'producto';
const conProductos = OCASIONES.find((o) => CATALOGO.some((p) => p.ocasiones.includes(o.slug)));
const ruta = argumento === 'producto' ? `/p/${CATALOGO[0].slug}/`
    : argumento === 'ocasion' ? `/ocasion/${conProductos.slug}/`
        : `/${argumento.replace(/^\/+|\/+$/g, '')}/`;
const producto = CATALOGO.find((p) => ruta === `/p/${p.slug}/`);

const html = readFileSync(new URL(`../dist${ruta}index.html`, import.meta.url), 'utf8');
const dom = new JSDOM(html, { url: `http://localhost${ruta}` });
Object.assign(global, {
    window: dom.window,
    document: dom.window.document,
    HTMLElement: dom.window.HTMLElement,
    Node: dom.window.Node,
    Event: dom.window.Event,
});

let passed = 0;
let failed = 0;
function assert(condition, message) {
    if (condition) { passed++; console.log(`  ✅ ${message}`); }
    else { failed++; console.error(`  ❌ ${message}`); }
}

const { Router } = await import('omni-engine/framework/view/Router.js');
const { routesTree } = await import('../routes.js');

console.log(`\n▶ Carga directa de ${ruta}`);
const router = new Router('page-outlet');
router.use(routesTree);
router.start();
await new Promise((resolve) => setTimeout(resolve, 20));

const outlet = document.querySelector('#page-outlet');
const h1 = outlet.querySelector('h1')?.textContent.replace(/\s+/g, ' ').trim();
const tarjetas = outlet.querySelectorAll('.producto-grid .producto').length;

if (ruta.startsWith('/p/')) {
    const precio = outlet.querySelector('.ficha-precio strong')?.textContent.trim();
    assert(h1 === producto.titulo, `título montado: ${JSON.stringify(h1)}`);
    assert(precio === producto.precioTexto, `precio montado: ${JSON.stringify(precio)}`);
    assert(document.title.startsWith(producto.titulo), `título de la pestaña: ${JSON.stringify(document.title)}`);
} else if (ruta.startsWith('/ocasion/')) {
    const ocasion = OCASIONES.find((o) => o.slug === ruta.split('/')[2]);
    const totalOcasion = CATALOGO.filter((p) => p.ocasiones.includes(ocasion.slug)).length;
    const esperadas = Math.min(LOTE, totalOcasion);
    assert(Boolean(h1?.includes(ocasion.nombre)), `título montado: ${JSON.stringify(h1)}`);
    assert(tarjetas === esperadas, `sólo los de ${ocasion.nombre}: ${tarjetas} de ${esperadas}`);
    assert(document.title.includes(ocasion.nombre), `título de la pestaña: ${JSON.stringify(document.title)}`);
}

console.log(`\n${failed ? '❌' : '✅'} ${passed} ok · ${failed} fallas`);
process.exit(failed ? 1 : 0);
