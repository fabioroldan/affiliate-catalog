import { View } from 'omni-engine/framework/view/View.js';
import { adminStore } from '../store.js';

/**
 * Vista previa de Banners y Ocasiones guardados en `data/tienda.json` (listos para editar en la etapa 2).
 */
export class ProximamentePanel extends View {
    constructor() {
        super('ProximamentePanel');
        this.adminStore = adminStore;
        this.$('tipo', 'banners');
    }

    onRender() {
        return `
            <div class="grid gap_4">
                @if (tipo === 'banners') {
                    <section class="card p_5 grid gap_4">
                        <div class="flex flex-wrap items-center justify-between gap_2">
                            <div>
                                <h2 class="m_0 font-size_2">Banners de la portada</h2>
                                <p class="m_0 font-size_-1 fade_1">Ya están incluidos en <code>tienda.json</code> y se exportan al frontend.</p>
                            </div>
                            <span class="badge bg-info">Vista previa · Edición en etapa 2</span>
                        </div>

                        <div class="grid gap_4">
                            @for (b in adminStore.banners key b.id) {
                                <article class="card p_4 grid gap_3">
                                    <div class="flex flex-wrap items-center justify-between gap_2">
                                        <strong>{{ b.id }}</strong>
                                        @if (b.href) {
                                            <span class="badge bg-accent">Link: {{ b.href }}</span>
                                        } @else {
                                            <span class="badge bg-default">Sin link</span>
                                        }
                                    </div>
                                    <p class="m_0 font-size_-1 fade_1">{{ b.alt }}</p>
                                    <div class="banner-preview-grid">
                                        <div>
                                            <small class="fade_1">Desktop (1600×520)</small>
                                            <img class="banner-preview-img mt_1" @src="b.desktop" @alt="b.alt" />
                                        </div>
                                        <div>
                                            <small class="fade_1">Mobile (800×560)</small>
                                            <img class="banner-preview-img mt_1" @src="b.mobile" @alt="b.alt" />
                                        </div>
                                    </div>
                                </article>
                            }
                        </div>
                    </section>
                } @else {
                    <section class="card p_5 grid gap_4">
                        <div class="flex flex-wrap items-center justify-between gap_2">
                            <div>
                                <h2 class="m_0 font-size_2">Ocasiones y presupuestos</h2>
                                <p class="m_0 font-size_-1 fade_1">Ocasiones válidas para etiquetar productos en el catálogo.</p>
                            </div>
                            <span class="badge bg-info">Vista previa · Edición en etapa 2</span>
                        </div>

                        <div class="kpi-grid">
                            @for (oc in adminStore.ocasiones key oc.slug) {
                                <article class="card p_4 grid gap_2">
                                    <div class="flex items-center gap_3">
                                        <div class="prod-thumb rounded_full">
                                            @if (oc.imagen) {
                                                <img @src="oc.imagen" alt="" />
                                            } @else {
                                                <span>{{ oc.emoji }}</span>
                                            }
                                        </div>
                                        <div>
                                            <strong>{{ oc.nombre }}</strong>
                                            <div class="prod-slug">{{ oc.slug }}</div>
                                        </div>
                                    </div>
                                    <p class="m_0 font-size_-1 fade_1">{{ oc.bajada }}</p>
                                </article>
                            }
                        </div>
                    </section>
                }
            </div>
        `;
    }
}

export default ProximamentePanel;
