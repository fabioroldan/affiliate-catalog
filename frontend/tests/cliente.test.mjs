/**
 * Prueba del cliente sobre jsdom: arranca el Router encima del HTML PRERENDERIZADO (dist/index.html, como lo recibe
 * el navegador) y conduce la tienda como un usuario: buscar, filtrar por presupuesto, entrar a una ocasión y a una
 * ficha, y volver.
 *
 *     npm run build && npm test
 */

import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

const html = readFileSync(new URL('../dist/index.html', import.meta.url), 'utf8');
const dom = new JSDOM(html, { url: 'http://localhost/' });
global.window = dom.window;
global.document = dom.window.document;
global.HTMLElement = dom.window.HTMLElement;
global.Node = dom.window.Node;
global.Event = dom.window.Event;
global.localStorage = dom.window.localStorage;

let passed = 0;
let failed = 0;
function assert(condition, message) {
    if (condition) { passed++; console.log(`  ✅ ${message}`); }
    else { failed++; console.error(`  ❌ ${message}`); }
}

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];
const tarjetas = () => $$('#page-outlet .producto-grid > * .producto, #page-outlet .producto-grid .producto').length;
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));
const click = async (element) => { element.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true })); await tick(); };
const escribir = async (texto) => {
    const input = $('.tienda-header input[type="search"]');
    input.value = texto;
    input.dispatchEvent(new window.Event('input', { bubbles: true }));
    await tick();
};

const { CATALOGO } = await import('../data/catalogo.js');
const { Router } = await import('omni-engine/framework/view/Router.js');
const { routesTree } = await import('../routes.js');
const { normalizar, store } = await import('../store.js');
const { LOTE } = await import('../components/catalogo-lista.component.js');

const visibles = (total = CATALOGO.length) => Math.min(LOTE, total);

console.log('\n▶ Arranque sobre el HTML prerenderizado');
assert(tarjetas() === visibles(), `el prerender ya trae el primer lote (${tarjetas()} de ${CATALOGO.length})`);
const router = new Router('page-outlet');
router.use(routesTree);
router.start();
const { montarCabecera } = await import('../cabecera.js');
montarCabecera(router);
await tick();
assert($$('#page-outlet .pagina').length === 1, 'el Router reemplaza el prerender (no lo duplica)');
assert(tarjetas() === visibles(), `primer lote montado por el cliente (${tarjetas()})`);
assert($$('.tienda-header input[type="search"]').length === 1, 'el buscador de la cabecera se monta una sola vez');

console.log('\n▶ Scroll infinito y contador');
assert(Boolean($('#page-outlet .catalogo-contador')?.textContent.includes(String(CATALOGO.length))), 'el contador muestra el total de regalos');
if (CATALOGO.length > LOTE) {
    assert(Boolean($('#page-outlet .catalogo-ver-mas')), 'muestra el botón/aviso de restantes');
    await click($('#page-outlet .catalogo-ver-mas'));
    assert(tarjetas() === Math.min(LOTE * 2, CATALOGO.length), `al cargar más pasa a ${tarjetas()} tarjetas`);
    await click($$('#page-outlet .chip').find((c) => c.textContent.includes('Ver todos')));
    assert(tarjetas() === visibles(), 'tocar "Ver todos" vuelve al lote inicial');
}

console.log('\n▶ Carrusel');
const { BANNERS } = await import('../data/banners.js');
const puntos = () => $$('#page-outlet .carousel-dot');
const activo = () => puntos().findIndex((p) => p.classList.contains('carousel-dot-active'));
assert(puntos().length === BANNERS.length, `un punto por banner (${puntos().length} de ${BANNERS.length})`);
assert(activo() === 0, 'arranca en el primero');
await click($('#page-outlet .carousel-arrow[aria-label="Siguiente"]'));
assert(activo() === 1, 'la flecha "Siguiente" avanza');
await click(puntos()[0]);
assert(activo() === 0, 'un punto lleva a su banner');
await click($('#page-outlet .carousel-arrow[aria-label="Anterior"]'));
assert(activo() === BANNERS.length - 1, '"Anterior" desde el primero da la vuelta al último');
assert($('#page-outlet .hero-slide[role="group"]')?.getAttribute('aria-label') === `1 de ${BANNERS.length}`, 'cada banner se anuncia "n de m"');

console.log('\n▶ Tarjeta compacta');
const tarjeta = $('#page-outlet .producto');
const detalle = tarjeta.querySelector('details.producto-detalle');
assert(detalle !== null && !detalle.open, 'la tarjeta arranca compacta (el detalle cerrado)');
detalle.querySelector('summary').dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true }));
detalle.open = true;   // jsdom no alterna <details> al hacer clic en <summary>
assert(detalle.querySelector('.producto-detalle-titulo a')?.textContent.trim() === CATALOGO[0].titulo, 'el detalle muestra el título con enlace a la ficha');
assert(detalle.querySelector('summary .producto-detalle-cerrar .sr-only')?.textContent.includes('Cerrar'), 'abierto, el botón dice "Cerrar detalle" a los lectores de pantalla');
detalle.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
await tick();
assert(!detalle.open, '`Esc` cierra el detalle');
assert(document.activeElement === detalle.querySelector('summary'), 'y devuelve el foco a su botón');

console.log('\n▶ Buscador');
const coinciden = (q) => CATALOGO.filter((p) => normalizar(`${p.titulo} ${p.descripcion}`).includes(normalizar(q))).length;
await escribir('auto');
assert(tarjetas() === visibles(coinciden('auto')), `"auto" deja ${visibles(coinciden('auto'))} tarjeta(s) (hay ${tarjetas()})`);
assert($('#page-outlet .hero-carrusel') === null, 'buscando, el carrusel se oculta para mostrar los resultados');
assert(Boolean($('#page-outlet .catalogo-productos .catalogo-resultados')?.textContent.includes('auto')), 'dice "Resultados para …" dentro de los productos filtrados');
assert(store.busqueda === 'auto', 'la búsqueda se copia al store');
await escribir('CAMION inexistente');
assert($('#page-outlet .catalogo-vacio') !== null, 'sin resultados aparece el mensaje vacío');
await escribir('pileta');
assert(tarjetas() === visibles(coinciden('pileta')), `"pileta" (sin tildes/mayúsculas) deja ${visibles(coinciden('pileta'))} (hay ${tarjetas()})`);
await escribir('');
assert(tarjetas() === visibles(), 'borrar la búsqueda vuelve al catálogo');
assert($('#page-outlet .hero-carrusel') !== null, 'y vuelve el carrusel');

console.log('\n▶ Presupuesto');
const chip15 = $$('#page-outlet .chip').find((chip) => chip.textContent.includes('15.000'));
await click(chip15);
const baratos = CATALOGO.filter((p) => p.presupuesto === 'hasta-15000').length;
assert(tarjetas() === visibles(baratos), `"Hasta $15.000" deja ${visibles(baratos)} (hay ${tarjetas()})`);
assert(chip15.classList.contains('chip-activo'), 'el chip elegido queda activo');
await click($$('#page-outlet .chip').find((chip) => chip.textContent.includes('Ver todos')));
assert(tarjetas() === visibles() && store.presupuesto === '', 'tocar "Ver todos" apaga los filtros');

console.log('\n▶ Ocasión');
await click($('#page-outlet a[href="/ocasion/reyes"]'));
const deReyes = CATALOGO.filter((p) => p.ocasiones.includes('reyes')).length;
assert(window.location.pathname === '/ocasion/reyes', 'la URL cambia a /ocasion/reyes');
assert(tarjetas() === visibles(deReyes), `muestra lote de Reyes (${tarjetas()} de ${visibles(deReyes)})`);
assert(document.title.includes('Reyes'), `título dinámico: "${document.title}"`);

console.log('\n▶ Ficha');
const primero = CATALOGO.find((p) => p.ocasiones.includes('reyes'));
await click($(`#page-outlet a.producto-media[href="/p/${primero.slug}"]`));
assert($('#page-outlet h1')?.textContent.trim() === primero.titulo, `ficha de "${primero.titulo}"`);
assert(document.title.startsWith(primero.titulo), 'título de la ficha');
assert($('#page-outlet .relacionados') !== null, 'muestra "Más ideas"');

console.log('\n▶ Los filtros sobreviven a la navegación');
await click($('#page-outlet a[href="/"]'));
await escribir('vaso');
await click($('#page-outlet a.producto-media[href="/p/vaso-termico-cervecero"]'));
await click($('#page-outlet a[href="/"]'));
assert($('.tienda-header input[type="search"]').value === 'vaso', 'el buscador conserva "vaso" al volver');
assert(tarjetas() === visibles(coinciden('vaso')), `y sigue filtrado (hay ${tarjetas()})`);

console.log('\n▶ Buscar desde una ficha');
await click($('#page-outlet a.producto-media[href="/p/vaso-termico-cervecero"]'));
const campo = $('.tienda-header input[type="search"]');
campo.focus();
await escribir('pileta');
assert(window.location.pathname === '/', 'escribir en una ficha lleva a la portada');
assert(tarjetas() === visibles(coinciden('pileta')), `con los resultados (hay ${tarjetas()})`);
assert(document.activeElement === campo, 'sin sacarle el foco al buscador');
assert($('#page-outlet .catalogo-resultados button') === null, 'no muestra botón redundante "Borrar búsqueda"');
await escribir('CAMION inexistente');
await click($('#page-outlet .catalogo-vacio .catalogo-volver'));
assert(campo.value === '' && tarjetas() === visibles(), '"Volver al catálogo" vacía el campo de la cabecera y vuelve a todo');

console.log('\n▶ Enlaces de afiliado');
const externos = $$('#page-outlet a[target="_blank"]');
assert(externos.every((a) => !a.hasAttribute('data-link') && /sponsored/.test(a.rel)), 'los links a ML son externos y rel="sponsored"');

console.log('\n▶ Tema claro / oscuro');
await click($('.tienda-header .tema-toggle'));
assert(document.documentElement.dataset.scheme === 'dark', 'cambia a modo oscuro');
assert(localStorage.getItem('don-noel-scheme') === 'dark', 'persiste en localStorage');
await click($('.tienda-header .tema-toggle'));
assert(document.documentElement.dataset.scheme === 'light', 'vuelve a modo claro');

console.log('\n▶ Favoritos e Industria nacional');
await click($('#page-outlet .producto .producto-fav'));
assert(store.favoritos.length === 1, 'guarda 1 producto en favoritos');
assert(JSON.parse(localStorage.getItem('don-noel-favoritos') || '[]').length === 1, 'persiste favoritos en localStorage');
const chipFavs = $$('#page-outlet .chip').find((chip) => chip.textContent.includes('Favoritos'));
await click(chipFavs);
assert(tarjetas() === 1, 'filtrar por Favoritos deja 1 tarjeta');
assert($('#page-outlet .favoritos-resumen') !== null, 'muestra el resumen con total aproximado');
await click($('#page-outlet .favoritos-resumen button:last-child'));
assert(store.favoritos.length === 0 && tarjetas() === visibles(), 'vaciar favoritos vuelve a mostrar todo');

const chipNac = $$('#page-outlet .chip').find((chip) => chip.textContent.includes('Industria nacional'));
await click(chipNac);
const nacionales = CATALOGO.filter((p) => p.industriaNacional).length;
assert(tarjetas() === visibles(nacionales), `filtrar Industria nacional deja ${visibles(nacionales)} (hay ${tarjetas()})`);
await click($$('#page-outlet .chip').find((chip) => chip.textContent.includes('Ver todos')));
assert(tarjetas() === visibles() && !store.soloIndustriaNacional, 'Ver todos limpia Industria nacional y restaura todo');

console.log('\n▶ Cambio limpio entre filtros y ocasiones');
const ajenoReyes = CATALOGO.find((p) => !p.ocasiones.includes('reyes')) ?? CATALOGO[0];
store.alternarFavorito(ajenoReyes.slug);
await tick();
await click($$('#page-outlet .chip').find((chip) => chip.textContent.includes('15.000')));
await click($$('#page-outlet .chip').find((chip) => chip.textContent.includes('Favoritos')));
assert(store.presupuesto === '' && store.soloFavoritos && tarjetas() === 1, 'Favoritos limpia presupuesto y muestra todos los guardados');

await click($$('#page-outlet .chip').find((chip) => chip.textContent.includes('Industria nacional')));
assert(!store.soloFavoritos && store.soloIndustriaNacional && tarjetas() === visibles(nacionales), 'Industria nacional limpia Favoritos');

await click($$('#page-outlet .chip').find((chip) => chip.textContent.includes('15.000')));
assert(!store.soloIndustriaNacional && store.presupuesto === 'hasta-15000' && tarjetas() === visibles(baratos), 'Presupuesto limpia Industria nacional');

await click($('#page-outlet a[href="/ocasion/reyes"]'));
assert(window.location.pathname === '/ocasion/reyes' && store.presupuesto === '' && tarjetas() === visibles(deReyes), 'entrar a una ocasión resetea filtros previos');

await click($$('#page-outlet .chip').find((chip) => chip.textContent.includes('Favoritos')));
assert(tarjetas() === 1, 'Favoritos desde una ocasión muestra todos los guardados');

await click($('#page-outlet .breadcrumb a[href="/"]'));
assert(window.location.pathname === '/' && !store.soloFavoritos && tarjetas() === visibles(), 'volver a Inicio desde una ocasión limpia los filtros');

await click($$('#page-outlet .chip').find((chip) => chip.textContent.includes('Favoritos')));
await escribir('pileta');
assert(!store.soloFavoritos && tarjetas() === visibles(coinciden('pileta')), 'una búsqueda nueva limpia Favoritos y busca en todo el catálogo');

await click($('.tienda-header .tienda-marca'));
assert(store.busqueda === '' && tarjetas() === visibles(), 'tocar el logo limpia filtros y vuelve a mostrar todo');

store.limpiarFavoritos();
store.limpiarFiltros();
await tick();

console.log(`\n${failed === 0 ? '✅' : '❌'} ${passed} ok · ${failed} fallas\n`);
process.exit(failed === 0 ? 0 : 1);
