import { View } from 'omni-engine/framework/view/View.js';
import { Compiler } from 'omni-engine/framework/compiler/Compiler.js';
import { store } from '../store.js';
import { PRESUPUESTOS } from '../data/ocasiones.js';
import { ProductoCard } from './producto-card.component.js';
import { exponerDerivados } from '../lib/derivados.js';

Compiler.register('producto-card', ProductoCard);

const formatoPesos = new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    maximumFractionDigits: 0,
});

/**
 * Filtro de presupuesto + grilla. Lo usan la portada (todas las ocasiones) y cada página de ocasión
 * (`<catalogo-lista ocasion="reyes">`). El texto a buscar lo escribe el buscador de la cabecera en `store.busqueda`.
 */
export class CatalogoLista extends View {
    constructor() {
        super('CatalogoLista');
        this.store = store;
        this.presupuestos = PRESUPUESTOS;
        this.$('ocasion', '');                  // prop del marcador ('' = todas)
        this.computed$('filtrados', () => store.filtrar(this.ocasion));
        this.computed$('hayFiltros', () =>
            Boolean(store.busqueda) || Boolean(store.presupuesto) || Boolean(store.soloIndustriaNacional) || Boolean(store.soloFavoritos));
        this.computed$('cantidadFavoritos', () => (store.favoritos ?? []).length);
        this.computed$('totalFavoritosTexto', () => formatoPesos.format(store.totalFavoritos()).replace(/\s/g, ''));
        exponerDerivados(this, 'filtrados', 'hayFiltros', 'cantidadFavoritos', 'totalFavoritosTexto');
    }

    limpiar() {
        store.limpiarFiltros();   // el buscador de la cabecera escucha al store y también se vacía
    }

    compartirWhatsApp() {
        if (typeof window === 'undefined') return;
        const items = store.productosFavoritos();
        if (items.length === 0) return;
        const origin = window.location?.origin && window.location.origin !== 'null'
            ? window.location.origin
            : '';
        const lineas = items.map((p) => `- ${p.titulo} (${p.precioTexto})${origin ? ` - ${origin}/p/${p.slug}` : ''}`);
        const msg = `*Mi lista de regalos de Don Noel* (aprox. ${this.totalFavoritosTexto}):\n${lineas.join('\n')}`;
        window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
    }

    onRender() {
        return `
            <section class="catalogo flex flex-col gap_5">
                <div class="catalogo-filtros grid gap_3">
                    @if (store.busqueda) {
                        <p class="catalogo-resultados flex flex-wrap items-center gap_2">
                            Resultados para <strong>“{{ store.busqueda }}”</strong>
                            <button class="btn btn-ghost btn-sm" type="button" @on-click="limpiar()">Borrar búsqueda</button>
                        </p>
                    }
                    <div class="chips flex flex-wrap gap_2" role="group" aria-label="Presupuesto y filtros">
                        @for (rango in presupuestos) {
                            <button class="chip py_1 px_3 rounded_full font-size_-1" type="button"
                                    @class.chip-activo="store.presupuesto === rango.slug"
                                    @class.bg-accent="store.presupuesto === rango.slug"
                                    @class.bg-default="store.presupuesto !== rango.slug"
                                    @on-click="store.elegirPresupuesto(rango.slug)">{{ rango.nombre }}</button>
                        }
                        <button class="chip py_1 px_3 rounded_full font-size_-1" type="button"
                                @class.chip-activo="store.soloIndustriaNacional"
                                @class.bg-accent="store.soloIndustriaNacional"
                                @class.bg-default="!store.soloIndustriaNacional"
                                @on-click="store.alternarIndustriaNacional()">🇦🇷 Industria nacional</button>
                        <button class="chip py_1 px_3 rounded_full font-size_-1" type="button"
                                @class.chip-activo="store.soloFavoritos"
                                @class.bg-accent="store.soloFavoritos"
                                @class.bg-default="!store.soloFavoritos"
                                @on-click="store.alternarSoloFavoritos()">❤️ Favoritos ({{ cantidadFavoritos }})</button>
                    </div>
                    @if (store.soloFavoritos && cantidadFavoritos > 0) {
                        <div class="favoritos-resumen card p_3 flex flex-wrap items-center justify-between gap_3">
                            <p class="m_0 font-size_-1">
                                Tu lista tiene <strong>{{ cantidadFavoritos }}</strong> regalo(s) · Total aprox.: <strong>{{ totalFavoritosTexto }}</strong>
                            </p>
                            <div class="flex flex-wrap gap_2">
                                <button class="btn btn-glow btn-sm" type="button" @on-click="compartirWhatsApp()">Compartir por WhatsApp</button>
                                <button class="btn btn-ghost btn-sm" type="button" @on-click="store.limpiarFavoritos()">Vaciar lista</button>
                            </div>
                        </div>
                    }
                </div>

                <div class="producto-grid grid grid-auto-fill grid-cols_3_at-lg gap_5">
                    @for (item in filtrados key item.slug) {
                        <producto-card @producto="item"></producto-card>
                    } @empty {
                        <div class="catalogo-vacio grid gap_3 p_5 rounded_3">
                            <p>Don Noel buscó y buscó… y no encontró nada con esos filtros. 🤔</p>
                            @if (hayFiltros) {
                                <button class="btn btn-outline" type="button" @on-click="limpiar()">Ver todo</button>
                            }
                        </div>
                    }
                </div>
            </section>
        `;
    }
}

export default CatalogoLista;
