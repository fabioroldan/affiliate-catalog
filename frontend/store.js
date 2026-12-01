import { createStore } from 'omni-engine/core/reactivity/Store.js';
import { CATALOGO } from './data/catalogo.js';

/** Minúsculas y sin tildes, para que "camion" encuentre "camión". */
export function normalizar(texto) {
    return String(texto ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

/**
 * Estado global de la tienda. El catálogo es estático (lo genera `scripts/datos.mjs`), así que llega ya cargado:
 * no hay `loadCatalog()` ni estados de carga. La búsqueda y el presupuesto viven acá (y no en la página) para que
 * se conserven al entrar a una ficha y volver.
 *
 * La clave del producto es `slug`, nunca `id` (`ReactiveObject` ya posee `id`; ver FRAMEWORK_SYNTAX §11).
 */
export const store = createStore({
    state: {
        productos: CATALOGO,
        busqueda: '',
        presupuesto: '',   // '' = todos; si no, un slug de PRESUPUESTOS
    },
    actions: {
        /**
         * @param {string} slug
         * @returns {object|null}
         */
        producto(slug) {
            return this.productos.find((p) => p.slug === slug) ?? null;
        },

        /**
         * Productos de una ocasión ('' = todos) filtrados por la búsqueda y el presupuesto actuales.
         * Lee `busqueda`, `presupuesto` y `productos` del store, así que un `computed$` que la llame se recalcula solo.
         * @param {string} ocasion
         * @returns {object[]}
         */
        filtrar(ocasion) {
            const texto = normalizar(this.busqueda).trim();
            const presupuesto = this.presupuesto;
            return this.productos.filter((p) =>
                (!ocasion || p.ocasiones.includes(ocasion))
                && (!presupuesto || p.presupuesto === presupuesto)
                && (!texto || normalizar(`${p.titulo} ${p.descripcion}`).includes(texto)));
        },

        /**
         * Hasta `cantidad` productos que comparten ocasión con `slug` (para "Más ideas" en la ficha).
         * @param {string} slug
         * @param {number} [cantidad=3]
         * @returns {object[]}
         */
        relacionados(slug, cantidad = 3) {
            const base = this.producto(slug);
            if (!base) return [];
            return this.productos
                .filter((p) => p.slug !== slug && p.ocasiones.some((o) => base.ocasiones.includes(o)))
                .slice(0, cantidad);
        },

        /** Elige un presupuesto; elegir el activo lo apaga. */
        elegirPresupuesto(slug) {
            this.presupuesto = this.presupuesto === slug ? '' : slug;
        },

        limpiarFiltros() {
            this.busqueda = '';
            this.presupuesto = '';
        },
    },
});

export default store;
