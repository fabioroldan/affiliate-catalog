import { View } from 'omni-engine/framework/view/View.js';
import { Compiler } from 'omni-engine/framework/compiler/Compiler.js';
import { store } from '../store.js';
import { PRESUPUESTOS } from '../data/ocasiones.js';
import { ProductoCard } from './producto-card.component.js';
import { exponerDerivados } from '../lib/derivados.js';
import { eventoAnalytics } from '../lib/analytics.js';

Compiler.register('producto-card', ProductoCard);

export const LOTE = 12;

const formatoPesos = new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    maximumFractionDigits: 0,
});

/**
 * Filtro de presupuesto + grilla con scroll infinito (`LOTE = 12`) y contador de restantes.
 * Lo usan la portada (todas las ocasiones) y cada página de ocasión (`<catalogo-lista ocasion="reyes">`).
 */
export class CatalogoLista extends View {
    constructor() {
        super('CatalogoLista');
        this.store = store;
        this.presupuestos = PRESUPUESTOS;
        this.$('ocasion', '');                  // prop del marcador ('' = todas)
        this.$('limite', LOTE);

        this.computed$('filtrados', () => store.filtrar(this.ocasion));
        this.computed$('totalFiltrados', () => this.$filtrados.length);
        this.computed$('visibles', () => this.$filtrados.slice(0, this.limite));
        this.computed$('mostrados', () => Math.min(this.limite, this.$filtrados.length));
        this.computed$('restantes', () => Math.max(0, this.$filtrados.length - this.limite));
        this.computed$('hayFiltros', () =>
            Boolean(store.busqueda) || Boolean(store.presupuesto) || Boolean(store.soloIndustriaNacional) || Boolean(store.soloFavoritos));
        this.computed$('esBusquedaPortada', () => Boolean(store.busqueda) && !this.ocasion);
        this.computed$('cantidadFavoritos', () => (store.favoritos ?? []).length);
        this.computed$('totalFavoritosTexto', () => formatoPesos.format(store.totalFavoritos()).replace(/\s/g, ''));

        exponerDerivados(
            this,
            'filtrados',
            'totalFiltrados',
            'visibles',
            'mostrados',
            'restantes',
            'hayFiltros',
            'esBusquedaPortada',
            'cantidadFavoritos',
            'totalFavoritosTexto',
        );

        const resetearLimite = () => { this.limite = LOTE; };
        this.registerCleanup(this.watch('ocasion', resetearLimite));
        this.registerCleanup(store.watch('busqueda', resetearLimite));
        this.registerCleanup(store.watch('presupuesto', resetearLimite));
        this.registerCleanup(store.watch('soloIndustriaNacional', resetearLimite));
        this.registerCleanup(store.watch('soloFavoritos', resetearLimite));
    }

    onReady() {
        if (typeof window === 'undefined' || typeof window.IntersectionObserver !== 'function') return;
        const centinela = this.refs?.centinela;
        if (!centinela) return;
        const observer = new window.IntersectionObserver(
            (entries) => {
                if (entries.some((entry) => entry.isIntersecting) && this.$restantes > 0) {
                    this.verMas();
                }
            },
            { rootMargin: '250px 0px' },
        );
        observer.observe(centinela);
        this.registerCleanup(() => observer.disconnect());
    }

    verMas() {
        this.limite += LOTE;
    }

    limpiar() {
        this.limite = LOTE;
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
        eventoAnalytics('share', {
            method: 'whatsapp',
            content_type: 'favoritos',
            cantidad_items: items.length,
            value: store.totalFavoritos(),
            currency: 'ARS',
        });
        window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
    }

    onRender() {
        return `
            <section class="catalogo flex flex-col gap_5" @class.catalogo-buscando="esBusquedaPortada">
                <div class="catalogo-filtros grid gap_3">
                    <div class="chips flex flex-wrap gap_2" role="group" aria-label="Presupuesto y filtros">
                        <button class="chip py_1 px_3 rounded_full font-size_-1" type="button"
                                @class.chip-activo="!hayFiltros"
                                @class.bg-accent="!hayFiltros"
                                @class.bg-default="hayFiltros"
                                @on-click="limpiar()">Ver todos</button>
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
                                @on-click="store.alternarIndustriaNacional()">
                            <span class="icon icon-flag" aria-hidden="true"></span> Industria nacional
                        </button>
                        <button class="chip py_1 px_3 rounded_full font-size_-1" type="button"
                                @class.chip-activo="store.soloFavoritos"
                                @class.bg-accent="store.soloFavoritos"
                                @class.bg-default="!store.soloFavoritos"
                                @on-click="store.alternarSoloFavoritos()">
                            @if (store.soloFavoritos) { <span class="icon icon-heart-filled" aria-hidden="true"></span> } @else { <span class="icon icon-heart" aria-hidden="true"></span> } Favoritos ({{ cantidadFavoritos }})
                        </button>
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

                <div class="catalogo-productos grid gap_3">
                    @if (store.busqueda || totalFiltrados > 0) {
                        <div class="catalogo-estado flex flex-wrap items-baseline justify-between gap_2">
                            @if (store.busqueda) {
                                <p class="catalogo-resultados m_0">
                                    Resultados para <strong>“{{ store.busqueda }}”</strong>
                                </p>
                            }
                            @if (totalFiltrados > 0) {
                                <p class="catalogo-contador m_0 font-size_-1 fade_1">
                                    Mostrando <strong>{{ mostrados }}</strong> de <strong>{{ totalFiltrados }}</strong> regalos @if (restantes > 0) { · faltan <strong>{{ restantes }}</strong> por ver}
                                </p>
                            }
                        </div>
                    }

                    <div class="producto-grid grid grid-auto-fill grid-cols_3_at-lg gap_5">
                        @for (item in visibles key item.slug) {
                            <producto-card @producto="item"></producto-card>
                        } @empty {
                            <div class="catalogo-vacio grid gap_3 p_5 rounded_3">
                                @if (store.soloFavoritos && cantidadFavoritos === 0) {
                                    <p>Todavía no guardaste regalos en favoritos. Tocá el ícono <span class="icon icon-heart" aria-hidden="true"></span> en cualquier producto para armar tu lista.</p>
                                } @else {
                                    <p>Don Noel buscó y buscó… y no encontró nada con esos filtros.</p>
                                }
                                @if (hayFiltros) {
                                    <button class="btn btn-outline catalogo-volver" type="button" @on-click="limpiar()">Volver al catálogo</button>
                                } @else {
                                    <a class="btn btn-outline catalogo-volver" href="/" data-link>Volver al catálogo</a>
                                }
                            </div>
                        }
                    </div>
                </div>

                @if (restantes > 0) {
                    <div class="catalogo-mas flex flex-col items-center gap_2 pt_2">
                        <p class="m_0 font-size_-1 fade_1">Faltan <strong>{{ restantes }}</strong> regalos por ver</p>
                        <button class="btn btn-outline catalogo-ver-mas" type="button" @on-click="verMas()">
                            Cargar más ({{ restantes }} restantes)
                        </button>
                    </div>
                }
                <div class="catalogo-centinela" @ref="centinela" aria-hidden="true"></div>
            </section>
        `;
    }
}

export default CatalogoLista;
