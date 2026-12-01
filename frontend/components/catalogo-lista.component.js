import { View } from 'omni-engine/framework/view/View.js';
import { Compiler } from 'omni-engine/framework/compiler/Compiler.js';
import { store } from '../store.js';
import { PRESUPUESTOS } from '../data/ocasiones.js';
import { ProductoCard } from './producto-card.component.js';
import { exponerDerivados } from '../lib/derivados.js';

Compiler.register('producto-card', ProductoCard);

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
        this.computed$('hayFiltros', () => Boolean(store.busqueda) || Boolean(store.presupuesto));
        exponerDerivados(this, 'filtrados', 'hayFiltros');
    }

    limpiar() {
        store.limpiarFiltros();   // el buscador de la cabecera escucha al store y también se vacía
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
                    <div class="chips flex flex-wrap gap_2" role="group" aria-label="Presupuesto">
                        @for (rango in presupuestos) {
                            <button class="chip py_1 px_3 rounded_full font-size_-1" type="button"
                                    @class.chip-activo="store.presupuesto === rango.slug"
                                    @class.bg-accent="store.presupuesto === rango.slug"
                                    @class.bg-default="store.presupuesto !== rango.slug"
                                    @on-click="store.elegirPresupuesto(rango.slug)">{{ rango.nombre }}</button>
                        }
                    </div>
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
