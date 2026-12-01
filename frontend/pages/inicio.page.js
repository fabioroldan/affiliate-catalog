import { View } from 'omni-engine/framework/view/View.js';
import { Compiler } from 'omni-engine/framework/compiler/Compiler.js';
import { store } from '../store.js';
import { OCASIONES } from '../data/ocasiones.js';
import { BANNERS } from '../data/banners.js';
import { CatalogoLista } from '../components/catalogo-lista.component.js';
import { Carousel } from '../components/carousel/carousel.component.js';

Compiler.register('catalogo-lista', CatalogoLista);
Compiler.register('ui-carousel', Carousel);

/**
 * Ruta `/`: carrusel de banners, accesos por ocasión y el catálogo completo.
 *
 * Mientras hay texto en el buscador de la cabecera, el carrusel y las ocasiones se ocultan para que los resultados
 * queden a la vista (el buscador está arriba y la grilla, abajo del banner).
 */
export class InicioPage extends View {
    constructor() {
        super('InicioPage');
        this.store = store;
        this.ocasiones = OCASIONES;
        this.banners = BANNERS;
    }

    onRender() {
        return `
            <div class="pagina flex flex-col gap_5">
                <h1 class="sr-only">Don Noel: los regalos que no fallan, elegidos de Mercado Libre</h1>

                @if (!store.busqueda) {
                    <div class="hero-carrusel">
                        <ui-carousel label="Destacados de Don Noel" autoplay="7000">
                            @for (banner in banners key banner.id) {
                                <article class="hero-slide">
                                    <div class="hero-banner bg-{{ banner.tono }} pt_6 px_6 pb_10 rounded_3 shadow_2" @class.hero-con-fondo="banner.fondo" style="--hero-fondo: url({{ banner.fondo }})">
                                        <div class="hero-texto" @class.text-default="banner.fondo">
                                            <h2 class="hero-titulo">{{ banner.titulo }} <span class="hero-acento">{{ banner.acento }}</span></h2>
                                            <p class="hero-pastillas flex flex-wrap items-center gap_2 mt_4">
                                                @for (pastilla in banner.pastillas) {
                                                    <span class="badge {{ pastilla.clase }}"><span class="icon icon-{{ pastilla.icono }}" aria-hidden="true"></span> {{ pastilla.texto }}</span>
                                                }
                                                @if (banner.href) {
                                                    <a class="btn btn-glow btn-sm" @href="banner.href" data-link>{{ banner.cta }}</a>
                                                }
                                            </p>
                                        </div>
                                        @if (banner.personajes) {
                                            <img class="hero-personajes" @src="banner.personajes" alt="" />
                                        } @else {
                                            <span class="hero-emoji" aria-hidden="true">{{ banner.emoji }}</span>
                                        }
                                    </div>
                                </article>
                            }
                        </ui-carousel>
                    </div>

                    <nav class="ocasiones gap_3" aria-label="Regalos por ocasión">
                        @for (ocasion in ocasiones) {
                            <a class="ocasion bg-default flex items-center gap_2 py_3 px_4 rounded_full" href="/ocasion/{{ ocasion.slug }}" data-link>
                                @if (ocasion.imagen) {
                                    <img class="ocasion-imagen" @src="ocasion.imagen" alt="" width="64" height="64" loading="lazy" decoding="async" />
                                } @else {
                                    <span class="ocasion-emoji" aria-hidden="true">{{ ocasion.emoji }}</span>
                                }
                                <span class="ocasion-nombre">{{ ocasion.nombre }}</span>
                            </a>
                        }
                    </nav>
                }

                <catalogo-lista ocasion=""></catalogo-lista>
            </div>
        `;
    }
}

export default InicioPage;
