import { View } from 'omni-engine/framework/view/View.js';
import { store } from '../store.js';
import { enviarLogBusqueda, programarLogBusqueda } from '../lib/busquedas.js';

/**
 * Buscador de la cabecera (fuera del outlet del Router: se monta una sola vez y no pierde el foco al navegar).
 *
 * - El texto vive en `store.busqueda` (lo lee `CatalogoLista`) y se sincroniza en los dos sentidos: si "Ver todo"
 *   limpia el store, el campo también se vacía.
 * - Escribir fuera de una página con catálogo (una ficha) lleva a la portada, que muestra los resultados, sin
 *   sacarle el foco al campo.
 *
 * El cableado va en el constructor y no en `onInit()`: la cabecera se monta con `mountView()` y el montaje compilado
 * de una vista raíz no corre su ciclo de vida (FRICCIONES.md #7).
 */
export class BuscadorRegalos extends View {
    constructor() {
        super('BuscadorRegalos');
        this.router = null;   // lo asigna `montarCabecera()`
        this.$('busqueda', store.busqueda);

        this.watch('busqueda', () => {
            const teniaBusqueda = Boolean(store.busqueda);
            if (this.busqueda && !teniaBusqueda) {
                store.presupuesto = '';
                store.soloIndustriaNacional = false;
                store.soloFavoritos = false;
            }
            if (store.busqueda !== this.busqueda) store.busqueda = this.busqueda;
            if (this.busqueda) this.#llevarAlCatalogo();
            programarLogBusqueda(this.busqueda, store.filtrar('').length, '');
        });
        store.watch('busqueda', () => {
            if (this.busqueda !== store.busqueda) this.busqueda = store.busqueda;
        });
    }

    /** Enter: muestra los resultados (en el celular, además, baja el teclado). */
    buscar() {
        enviarLogBusqueda(this.busqueda, store.filtrar('').length, '');
        this.#llevarAlCatalogo();
        if (typeof document === 'undefined') return;
        document.querySelector('#page-outlet .catalogo')?.scrollIntoView?.({ block: 'start' });
        if (window.matchMedia?.('(pointer: coarse)').matches) this.#campo()?.blur();
    }

    #campo() {
        return this.refs?.campo ?? null;
    }

    #llevarAlCatalogo() {
        if (typeof document === 'undefined' || !this.router) return;
        if (document.querySelector('#page-outlet .catalogo')) return;
        this.router.navigate('/');
        /* El Router mueve el foco al `h1` de la página nueva (a11y): se devuelve al campo para seguir escribiendo. */
        this.#campo()?.focus({ preventScroll: true });
    }

    onRender() {
        return `
            <form class="buscador" role="search" @on-submit.prevent="buscar()">
                <span class="buscador-icono icon icon-search" aria-hidden="true"></span>
                <input class="input buscador-campo" type="search" placeholder="¿Qué regalo estás buscando?"
                       aria-label="Buscar un regalo" autocomplete="off" enterkeyhint="search"
                       @model="busqueda" @ref="campo" />
            </form>
        `;
    }
}

export default BuscadorRegalos;
