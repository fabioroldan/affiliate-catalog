import { View } from 'omni-engine/framework/view/View.js';
import { store } from '../store.js';
import { exponerDerivados } from '../lib/derivados.js';

/**
 * Botón compacto en la cabecera para alternar entre modo claro y oscuro (`localStorage`).
 */
export class TemaToggle extends View {
    constructor() {
        super('TemaToggle');
        this.store = store;
        this.computed$('esOscuro', () => store.esquema === 'dark');
        this.computed$('etiqueta', () => (store.esquema === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'));
        exponerDerivados(this, 'esOscuro', 'etiqueta');
    }

    onRender() {
        return `
            <button class="btn btn-ghost btn-sm tema-toggle" type="button"
                    @aria-label="etiqueta" @on-click="store.alternarEsquema()">
                @if (esOscuro) {
                    <span class="icon icon-sun" aria-hidden="true"></span> <span>Claro</span>
                } @else {
                    <span class="icon icon-moon" aria-hidden="true"></span> <span>Oscuro</span>
                }
            </button>
        `;
    }
}

export default TemaToggle;
