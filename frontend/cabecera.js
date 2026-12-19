/**
 * Monta las partes vivas de la cabecera (buscador y selector de tema) sobre el HTML estático de `index.html`.
 */

import { mountView } from 'omni-engine/framework/compiler/mounting.js';
import { store } from './store.js';
import { BuscadorRegalos } from './components/buscador.component.js';
import { TemaToggle } from './components/tema-toggle.component.js';

/**
 * @param {import('omni-engine/framework/view/Router.js').Router} router
 * @param {Element} [raiz]
 * @param {Element} [raizEsquema]
 * @returns {BuscadorRegalos | null}
 */
export function montarCabecera(
    router,
    raiz = document.getElementById('buscador-raiz'),
    raizEsquema = document.getElementById('esquema-raiz'),
) {
    if (typeof document !== 'undefined') {
        document.querySelector('.tienda-marca')?.addEventListener('click', () => store.limpiarFiltros());
        cerrarSeguimeAlSalir(document.querySelector('.seguime'));
    }
    if (raizEsquema) {
        raizEsquema.innerHTML = '';
        mountView(new TemaToggle(), raizEsquema);
    }
    if (!raiz) return null;
    const buscador = new BuscadorRegalos();
    buscador.router = router;
    raiz.innerHTML = '';   // el marcado estático sólo cubre la primera pintura (sin salto de layout)
    mountView(buscador, raiz);
    return buscador;
}

/**
 * El menú "Seguime" es un `<details>` (funciona sin JS); esto lo cierra al tocar afuera, al elegir una red o con Escape.
 * @param {HTMLDetailsElement | null} menu
 */
function cerrarSeguimeAlSalir(menu) {
    if (!menu) return;
    document.addEventListener('click', (e) => {
        if (menu.open && (!menu.contains(/** @type {Node} */ (e.target)) || /** @type {Element} */ (e.target).closest('a'))) {
            menu.open = false;
        }
    });
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && menu.open) {
            menu.open = false;
            menu.querySelector('summary')?.focus();
        }
    });
}
