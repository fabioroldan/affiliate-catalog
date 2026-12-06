import { View } from 'omni-engine/framework/view/View.js';
import { store } from '../store.js';
import { exponerDerivados } from '../lib/derivados.js';

/**
 * Tarjeta de producto, COMPACTA como en el mockup de escritorio: foto, una etiqueta, rating, precio y botón de compra.
 *
 * El detalle (título, descripción, el resto de las etiquetas) usa el acordeón del framework (`<details>`): sin JS,
 * accesible y ya presente en el HTML prerenderizado. Abierto, su contenido se SUPERPONE a toda la tarjeta (no la
 * estira: antes, abrir una dejaba un hueco blanco en las demás de la fila) y el propio `<summary>` pasa a ser el
 * botón redondo de cerrar, arriba a la derecha (el foco queda donde estaba).
 *
 * El título está siempre en el DOM (lectores de pantalla y buscadores): compacta va oculto visualmente.
 *
 * Color e íconos: utilidades del framework (`bg-success`, `bg-info`, `text-accent`…) e `iconos/iconos.css`.
 *
 * Al tocar la foto o "Ver la ficha completa", la foto recibe `view-transition-name: p-<slug>` (el mismo que la foto de
 * la ficha) justo antes de que el Router navegue: el Router hace la transición de vista y el navegador lleva la foto a
 * su lugar en la ficha. El nombre se pone SÓLO en la tocada: con todas nombradas, también volaban las demás tarjetas
 * que reaparecen en "Más ideas" y se desvanecían por separado las que no (medido: 7 grupos en vez de 1).
 *
 * El botón de compra es un enlace EXTERNO (sin `data-link`, así el Router no lo intercepta), con `rel="sponsored"`,
 * como pide Google para los enlaces de afiliado.
 */
export class ProductoCard extends View {
    constructor() {
        super('ProductoCard');
        this.$('producto', null);   // lo rellena el marcador antes de montar
        this.computed$('esFav', () => Boolean(this.producto) && (store.favoritos ?? []).includes(this.producto.slug));
        this.computed$('favLabel', () => (this.$esFav ? 'Quitar de favoritos' : 'Guardar en favoritos'));
        exponerDerivados(this, 'esFav', 'favLabel');
    }

    alternarFav() {
        if (this.producto?.slug) store.alternarFavorito(this.producto.slug);
    }

    /** `Esc` cierra el detalle (un `<details>` nativo no lo hace) y deja el foco en su botón. */
    cerrarDetalle() {
        const detalle = this.refs?.detalle;
        if (!detalle || !detalle.open) return;
        detalle.open = false;
        detalle.querySelector('summary')?.focus();
    }

    /** Nombra la foto para la transición de vista (corre antes que el clic delegado del Router: burbujeo). */
    prepararTransicion() {
        const media = this.refs?.media;
        if (media?.style) media.style.viewTransitionName = `p-${this.producto.slug}`;
    }

    onRender() {
        return `
            <article class="card producto flex flex-col gap_2 p_3">
                <div class="producto-media-wrap">
                    <a class="producto-media rounded_2" href="/p/{{ producto.slug }}" data-link @ref="media" @on-click="prepararTransicion()">
                        @if (producto.imagen) {
                            <img @src="producto.imagen" @alt="producto.titulo" loading="lazy" decoding="async" />
                        } @else {
                            <span class="producto-emoji" aria-hidden="true">{{ producto.emoji }}</span>
                        }
                    </a>
                    <button class="producto-fav" type="button"
                            @class.producto-fav-activo="esFav"
                            @aria-pressed="esFav"
                            @aria-label="favLabel"
                            @on-click="alternarFav()">
                        @if (esFav) {
                            <span class="icon icon-heart-filled" aria-hidden="true"></span>
                        } @else {
                            <span class="icon icon-heart" aria-hidden="true"></span>
                        }
                    </button>
                </div>

                <p class="producto-meta flex items-center justify-between gap_2 px_2">
                    @if (producto.full) {
                        <span class="producto-full"><span class="icon icon-zap-filled" aria-hidden="true"></span> FULL</span>
                    } @else {
                        @if (producto.destacado) {
                            <span class="badge bg-accent_-2"><span class="icon icon-star" aria-hidden="true"></span> Más elegido</span>
                        } @else {
                            @if (producto.cuotas) { <span class="badge bg-info"><span class="icon icon-credit-card" aria-hidden="true"></span> {{ producto.cuotas }}</span> }
                        }
                    }
                    @if (producto.rating) {
                        <span class="producto-rating"><span class="icon icon-star-filled text-accent" aria-hidden="true"></span> {{ producto.rating }}<span class="sr-only"> de 5</span></span>
                    }
                </p>

                <h3 class="producto-titulo sr-only">{{ producto.titulo }}</h3>

                <div class="producto-compra flex flex-wrap items-center justify-between gap_2 px_1">
                    <p class="producto-precio"><small>Aprox.</small> <strong>{{ producto.precioTexto }}</strong></p>
                    @if (producto.link) {
                        <a class="btn btn-glow btn-sm producto-cta" @href="producto.link"
                           data-slug="{{ producto.slug }}" data-titulo="{{ producto.titulo }}"
                           data-precio="{{ producto.precio }}" data-origen="tarjeta"
                           target="_blank" rel="sponsored noopener noreferrer">Ver en Mercado Libre</a>
                    } @else {
                        <span class="btn btn-glow btn-sm producto-cta" aria-disabled="true">Link próximamente</span>
                    }
                </div>

                <details class="accordion-item producto-detalle" @ref="detalle" @on-keydown.escape="cerrarDetalle()">
                    <summary class="accordion-header producto-detalle-boton">
                        <span class="producto-detalle-abrir">Ver detalle <span class="icon icon-chevron-down" aria-hidden="true"></span></span>
                        <span class="producto-detalle-cerrar"><span class="icon icon-x" aria-hidden="true"></span><span class="sr-only">Cerrar detalle</span></span>
                    </summary>
                    <div class="accordion-body producto-detalle-panel rounded_3 toggle-reveal-up duration-slow" style="--reveal-radius: var(--radius_3)">
                        <div class="producto-detalle-scroll grid gap_3">
                        <p class="producto-detalle-titulo font-size_1"><a href="/p/{{ producto.slug }}" data-link>{{ producto.titulo }}</a></p>
                        <p class="producto-desc">{{ producto.descripcion }}</p>
                        <p class="producto-badges flex flex-wrap items-center gap_2">
                            @if (producto.full) { <span class="producto-full"><span class="icon icon-zap-filled" aria-hidden="true"></span> FULL</span> }
                            @if (producto.envioGratis) { <span class="badge bg-default"><span class="icon icon-truck" aria-hidden="true"></span> Envío gratis</span> }
                            @if (producto.industriaNacional) { <span class="badge bg-info"><span class="icon icon-flag" aria-hidden="true"></span> Industria nacional</span> }
                            @if (producto.cuotas) { <span class="badge bg-info"><span class="icon icon-credit-card" aria-hidden="true"></span> {{ producto.cuotas }}</span> }
                        </p>
                        <a class="producto-detalle-ficha font-size_-1" href="/p/{{ producto.slug }}" data-link @on-click="prepararTransicion()">Ver la ficha completa <span class="icon icon-chevron-right" aria-hidden="true"></span></a>
                        </div>
                    </div>
                </details>
            </article>
        `;
    }
}

export default ProductoCard;
