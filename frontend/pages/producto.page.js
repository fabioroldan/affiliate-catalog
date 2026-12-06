import { View } from 'omni-engine/framework/view/View.js';
import { Compiler } from 'omni-engine/framework/compiler/Compiler.js';
import { store } from '../store.js';
import { ocasionPorSlug } from '../data/ocasiones.js';
import { ProductoCard } from '../components/producto-card.component.js';
import { exponerDerivados } from '../lib/derivados.js';

Compiler.register('producto-card', ProductoCard);

/**
 * Ruta `/p/:slug`: la ficha. Es el link que conviene poner en cada video, porque al compartirlo muestra la foto y el
 * título del producto (metadata del prerender) y desde acá el botón lleva al link de afiliado.
 */
export class ProductoPage extends View {
    constructor() {
        super('ProductoPage');
        this.$('params', {});
        this.computed$('producto', () => store.producto(this.params.slug));
        this.computed$('ocasionesDelProducto', () =>
            (this.$producto ? this.$producto.ocasiones.map(ocasionPorSlug).filter(Boolean) : []));
        this.computed$('relacionados', () => (this.$producto ? store.relacionados(this.$producto.slug) : []));
        this.computed$('esFav', () => Boolean(this.$producto) && (store.favoritos ?? []).includes(this.$producto.slug));
        exponerDerivados(this, 'producto', 'ocasionesDelProducto', 'relacionados', 'esFav');
    }

    alternarFav() {
        if (this.$producto?.slug) store.alternarFavorito(this.$producto.slug);
    }

    meta() {
        const producto = this.$producto;
        if (!producto) return { title: 'Producto no encontrado — Don Noel', robots: 'noindex' };
        const meta = {
            title: `${producto.titulo} — Don Noel`,
            description: `${producto.descripcion} Aprox. ${producto.precioTexto} en Mercado Libre.`.trim(),
            type: 'product',
        };
        if (producto.imagen) meta.image = producto.imagen;
        return meta;
    }


    onRender() {
        return `
            <div class="pagina flex flex-col gap_5">
                @if (producto) {
                    <nav aria-label="Ruta">
                        <ol class="breadcrumb">
                            <li class="breadcrumb-item"><a href="/" data-link>Inicio</a></li>
                            <li class="breadcrumb-item" aria-current="page">{{ producto.titulo }}</li>
                        </ol>
                    </nav>

                    <article class="card ficha split split_40 gap_6 p_5">
                        <div class="ficha-media rounded_3" style="view-transition-name: p-{{ producto.slug }}">
                            @if (producto.imagen) {
                                <img @src="producto.imagen" @alt="producto.titulo" />
                            } @else {
                                <span class="producto-emoji ficha-emoji" aria-hidden="true">{{ producto.emoji }}</span>
                            }
                        </div>
                        <div class="ficha-cuerpo flex flex-col gap_3">
                            <h1 class="ficha-titulo">{{ producto.titulo }}</h1>
                            <p class="producto-badges flex flex-wrap items-center gap_2">
                                @if (producto.full) { <span class="producto-full"><span class="icon icon-zap-filled" aria-hidden="true"></span> FULL</span> }
                                @if (producto.envioGratis) { <span class="badge bg-default"><span class="icon icon-truck" aria-hidden="true"></span> Envío gratis</span> }
                                @if (producto.industriaNacional) { <span class="badge bg-info"><span class="icon icon-flag" aria-hidden="true"></span> Industria nacional</span> }
                                @if (producto.cuotas) { <span class="badge bg-info"><span class="icon icon-credit-card" aria-hidden="true"></span> {{ producto.cuotas }}</span> }
                                @if (producto.rating) { <span class="badge bg-default"><span class="icon icon-star-filled text-accent" aria-hidden="true"></span> {{ producto.rating }}<span class="sr-only"> de 5</span></span> }
                            </p>
                            <p class="ficha-desc">{{ producto.descripcion }}</p>
                            <p class="ficha-precio">
                                Aprox. <strong>{{ producto.precioTexto }}</strong>
                                @if (producto.revisadoTexto) { <small>(revisado el {{ producto.revisadoTexto }})</small> }
                            </p>
                            <div class="ficha-acciones flex flex-wrap items-center gap_3">
                                @if (producto.link) {
                                    <a class="btn btn-glow ficha-cta" @href="producto.link"
                                       data-slug="{{ producto.slug }}" data-titulo="{{ producto.titulo }}"
                                       data-precio="{{ producto.precio }}" data-origen="ficha"
                                       target="_blank" rel="sponsored noopener noreferrer">Ver precio final en Mercado Libre</a>
                                } @else {
                                    <span class="btn btn-glow ficha-cta" aria-disabled="true">Link próximamente</span>
                                }
                                <button class="btn btn-outline ficha-fav" type="button"
                                        @class.bg-accent="esFav"
                                        @aria-pressed="esFav"
                                        @on-click="alternarFav()">
                                    @if (esFav) { <span class="icon icon-heart-filled" aria-hidden="true"></span> En favoritos } @else { <span class="icon icon-heart" aria-hidden="true"></span> Guardar en favoritos }
                                </button>
                            </div>
                            <p class="ficha-nota">El precio y el stock los define el vendedor y pueden cambiar.</p>
                            <p class="chips flex flex-wrap gap_2">
                                @for (ocasion in ocasionesDelProducto) {
                                    <a class="chip bg-default py_1 px_3 rounded_full font-size_-1" href="/ocasion/{{ ocasion.slug }}" data-link>
                                        @if (ocasion.imagen) { <img class="chip-icono" @src="ocasion.imagen" alt="" width="20" height="20" loading="lazy" decoding="async" /> }
                                        {{ ocasion.nombre }}
                                    </a>
                                }
                            </p>
                        </div>
                    </article>

                    @if (relacionados.length) {
                        <section class="relacionados grid gap_4">
                            <h2>Más ideas de Don Noel</h2>
                            <div class="producto-grid grid grid-auto-fill grid-cols_3_at-lg gap_5">
                                @for (item in relacionados key item.slug) {
                                    <producto-card @producto="item"></producto-card>
                                }
                            </div>
                        </section>
                    }
                } @else {
                    <section class="hero hero-chico">
                        <h1>Este regalo ya no está</h1>
                        <p class="hero-bajada">Puede que Don Noel lo haya sacado del catálogo. <a href="/" data-link>Ver los regalos que sí están</a></p>
                    </section>
                }
            </div>
        `;
    }
}

export default ProductoPage;
