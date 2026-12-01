/**
 * Monta las partes vivas de la cabecera (hoy, el buscador) sobre el HTML estático de `index.html`.
 *
 * La cabecera queda FUERA del `#page-outlet`: el Router vacía el outlet en cada navegación, y el buscador tiene que
 * sobrevivir (conservar texto y foco) al ir de una ficha a la portada.
 */

import { mountView } from 'omni-engine/framework/compiler/mounting.js';
import { BuscadorRegalos } from './components/buscador.component.js';

/**
 * @param {import('omni-engine/framework/view/Router.js').Router} router
 * @param {Element} [raiz]
 * @returns {BuscadorRegalos | null}
 */
export function montarCabecera(router, raiz = document.getElementById('buscador-raiz')) {
    if (!raiz) return null;
    const buscador = new BuscadorRegalos();
    buscador.router = router;
    raiz.innerHTML = '';   // el marcado estático sólo cubre la primera pintura (sin salto de layout)
    mountView(buscador, raiz);
    return buscador;
}
