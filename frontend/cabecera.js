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
