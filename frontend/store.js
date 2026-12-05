import { createStore } from 'omni-engine/core/reactivity/Store.js';
import { CATALOGO } from './data/catalogo.js';
import { enviarLogFavorito } from './lib/busquedas.js';

const STORAGE_FAVS = 'don-noel-favoritos';
const STORAGE_SCHEME = 'don-noel-scheme';

/** Minúsculas y sin tildes, para que "camion" encuentre "camión". */
export function normalizar(texto) {
    return String(texto ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

function leerFavoritosIniciales() {
    if (typeof localStorage === 'undefined') return [];
    try {
        const raw = JSON.parse(localStorage.getItem(STORAGE_FAVS) || '[]');
        if (!Array.isArray(raw)) return [];
        const validos = new Set(CATALOGO.map((p) => p.slug));
        return [...new Set(raw.filter((s) => typeof s === 'string' && validos.has(s)))];
    } catch {
        return [];
    }
}

function guardarFavoritos(lista) {
    if (typeof localStorage === 'undefined') return;
    try {
        localStorage.setItem(STORAGE_FAVS, JSON.stringify(lista));
    } catch {
        // storage bloqueado o lleno
    }
}

function leerEsquemaInicial() {
    if (typeof localStorage === 'undefined') return 'light';
    try {
        return localStorage.getItem(STORAGE_SCHEME) === 'dark' ? 'dark' : 'light';
    } catch {
        return 'light';
    }
}

function aplicarEsquema(esquema) {
    if (typeof document !== 'undefined') {
        document.documentElement.dataset.scheme = esquema;
    }
}

const esquemaInicial = leerEsquemaInicial();
aplicarEsquema(esquemaInicial);

/**
 * Estado global de la tienda. El catálogo es estático (lo genera `scripts/datos.mjs`), así que llega ya cargado.
 * La búsqueda, los filtros y el tema viven acá para que se conserven al navegar entre páginas.
 *
 * La clave del producto es `slug`, nunca `id` (`ReactiveObject` ya posee `id`; ver FRAMEWORK_SYNTAX §11).
 */
export const store = createStore({
    state: {
        productos: CATALOGO,
        busqueda: '',
        presupuesto: '',   // '' = todos; si no, un slug de PRESUPUESTOS
        soloIndustriaNacional: false,
        soloFavoritos: false,
        favoritos: leerFavoritosIniciales(),
        esquema: esquemaInicial,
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
         * Productos de una ocasión ('' = todos) filtrados por búsqueda, presupuesto, industria nacional y favoritos.
         * @param {string} ocasion
         * @returns {object[]}
         */
        filtrar(ocasion) {
            const texto = normalizar(this.busqueda).trim();
            const presupuesto = this.presupuesto;
            const nac = Boolean(this.soloIndustriaNacional);
            const favs = Boolean(this.soloFavoritos);
            const listaFavs = this.favoritos ?? [];
            return this.productos.filter((p) =>
                (favs || !ocasion || p.ocasiones.includes(ocasion))
                && (!presupuesto || p.presupuesto === presupuesto)
                && (!nac || Boolean(p.industriaNacional))
                && (!favs || listaFavs.includes(p.slug))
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

        /** Elige un presupuesto; elegir el activo lo apaga y limpia otros chips excluyentes. */
        elegirPresupuesto(slug) {
            const activar = this.presupuesto !== slug;
            this.soloIndustriaNacional = false;
            this.soloFavoritos = false;
            this.presupuesto = activar ? slug : '';
        },

        alternarIndustriaNacional() {
            const activar = !this.soloIndustriaNacional;
            this.limpiarFiltros();
            this.soloIndustriaNacional = activar;
        },

        alternarSoloFavoritos() {
            const activar = !this.soloFavoritos;
            this.limpiarFiltros();
            this.soloFavoritos = activar;
        },

        esFavorito(slug) {
            return (this.favoritos ?? []).includes(slug);
        },

        alternarFavorito(slug) {
            if (!slug) return;
            const actual = this.favoritos ?? [];
            const yaEstaba = actual.includes(slug);
            const siguiente = yaEstaba
                ? actual.filter((s) => s !== slug)
                : [...actual, slug];
            this.favoritos = siguiente;
            guardarFavoritos(siguiente);
            const prod = this.producto(slug);
            enviarLogFavorito(slug, prod?.titulo ?? slug, yaEstaba ? 'quitar' : 'agregar');
        },

        limpiarFavoritos() {
            this.favoritos = [];
            this.soloFavoritos = false;
            guardarFavoritos([]);
        },

        productosFavoritos() {
            const set = new Set(this.favoritos ?? []);
            return this.productos.filter((p) => set.has(p.slug));
        },

        totalFavoritos() {
            return this.productosFavoritos().reduce((acc, p) => acc + (Number(p.precio) || 0), 0);
        },

        alternarEsquema() {
            const siguiente = this.esquema === 'dark' ? 'light' : 'dark';
            this.esquema = siguiente;
            aplicarEsquema(siguiente);
            if (typeof localStorage !== 'undefined') {
                try {
                    localStorage.setItem(STORAGE_SCHEME, siguiente);
                } catch {
                    // noop
                }
            }
        },

        limpiarFiltros() {
            this.busqueda = '';
            this.presupuesto = '';
            this.soloIndustriaNacional = false;
            this.soloFavoritos = false;
        },
    },
});

export default store;
