import { View } from 'omni-engine/framework/view/View.js';
import { Compiler } from 'omni-engine/framework/compiler/Compiler.js';
import { store } from '../store.js';
import { ocasionPorSlug } from '../data/ocasiones.js';
import { CatalogoLista } from '../components/catalogo-lista.component.js';
import { exponerDerivados } from '../lib/derivados.js';

Compiler.register('catalogo-lista', CatalogoLista);

/** Ruta `/ocasion/:slug`: el link que va en la bio o en el video ("todo para el amigo invisible"). */
export class OcasionPage extends View {
    constructor() {
        super('OcasionPage');
        this.store = store;
        this.$('params', {});   // lo escribe el router (o el SSR) antes de montar
        this.computed$('ocasion', () => ocasionPorSlug(this.params.slug));
        exponerDerivados(this, 'ocasion');
        store.limpiarFiltros();
        this.watch('params', () => store.limpiarFiltros());
    }

    /** Metadata para el SSR/prerender (título, descripción y vista previa al compartir). */
    meta() {
        const ocasion = this.$ocasion;
        if (!ocasion) return { title: 'No encontrada — Don Noel', robots: 'noindex' };
        return {
            title: `${ocasion.nombre}: regalos elegidos por Don Noel`,
            description: `${ocasion.bajada} Regalos para ${ocasion.nombre.toLowerCase()} en Mercado Libre, elegidos uno por uno.`,
        };
    }


    onRender() {
        return `
            <div class="pagina flex flex-col gap_5">
                @if (ocasion) {
                    <nav aria-label="Ruta">
                        <ol class="breadcrumb">
                            <li class="breadcrumb-item"><a href="/" data-link @on-click="store.limpiarFiltros()">Inicio</a></li>
                            <li class="breadcrumb-item" aria-current="page">{{ ocasion.nombre }}</li>
                        </ol>
                    </nav>
                    <section class="hero hero-chico">
                        <h1>
                            @if (ocasion.imagen) {
                                <img class="hero-ocasion-imagen" @src="ocasion.imagen" alt="" width="44" height="44" decoding="async" />
                            }
                            <span>{{ ocasion.nombre }}</span>
                        </h1>
                        <p class="hero-bajada">{{ ocasion.bajada }}</p>
                    </section>
                    <catalogo-lista @ocasion="ocasion.slug"></catalogo-lista>
                } @else {
                    <section class="hero hero-chico">
                        <h1>Esa ocasión no existe</h1>
                        <p class="hero-bajada"><a href="/" data-link>Ver todos los regalos</a></p>
                    </section>
                }
            </div>
        `;
    }
}

export default OcasionPage;
