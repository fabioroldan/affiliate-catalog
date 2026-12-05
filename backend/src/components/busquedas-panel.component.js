import { View } from 'omni-engine/framework/view/View.js';
import { adminStore } from '../store.js';

/**
 * Analítica de búsquedas registradas en SQLite desde la tienda pública.
 */
export class BusquedasPanel extends View {
    constructor() {
        super('BusquedasPanel');
        this.adminStore = adminStore;
    }

    onRender() {
        return `
            <div class="grid gap_4">
                <section class="kpi-grid" aria-label="Resumen de búsquedas">
                    <div class="card p_4 kpi-card">
                        <span class="kpi-label">Búsquedas totales</span>
                        <span class="kpi-value">{{ adminStore.busquedas.total }}</span>
                    </div>
                    <div class="card p_4 kpi-card">
                        <span class="kpi-label">Términos únicos</span>
                        <span class="kpi-value">{{ adminStore.busquedas.unicos }}</span>
                    </div>
                    <div class="card p_4 kpi-card">
                        <span class="kpi-label">Sin resultados (oportunidades)</span>
                        <span class="kpi-value">{{ adminStore.busquedas.sinResultadosTotal }}</span>
                    </div>
                    <div class="card p_4 kpi-card">
                        <span class="kpi-label">Guardados en favoritos</span>
                        <span class="kpi-value">{{ adminStore.favoritosResumen.totalAgregados }}</span>
                    </div>
                </section>

                <div class="flex justify-end">
                    <button class="btn btn-outline btn-sm" type="button" @on-click="adminStore.cargarBusquedas()">
                        Actualizar reporte
                    </button>
                </div>

                <section class="card p_4 grid gap_3">
                    <h2 class="m_0 font-size_1">❤️ Más guardados en favoritos</h2>
                    <div class="table-wrap">
                        <table class="table table-hover">
                            <thead>
                                <tr>
                                    <th>Producto</th>
                                    <th>Slug</th>
                                    <th>Guardados</th>
                                    <th>Quitados</th>
                                    <th>Neto</th>
                                    <th>Última vez</th>
                                </tr>
                            </thead>
                            <tbody>
                                @for (fav in adminStore.favoritosResumen.topFavoritos key fav.slug) {
                                    <tr>
                                        <td><strong>{{ fav.titulo }}</strong></td>
                                        <td><code>{{ fav.slug }}</code></td>
                                        <td><span class="badge bg-accent">{{ fav.agregados }}</span></td>
                                        <td>{{ fav.quitados }}</td>
                                        <td><strong>{{ fav.neto }}</strong></td>
                                        <td class="font-size_-1 fade_1">{{ fav.ultima_vez }}</td>
                                    </tr>
                                } @empty {
                                    <tr>
                                        <td colspan="6" class="fade_1">Todavía no se registraron favoritos desde la tienda.</td>
                                    </tr>
                                }
                            </tbody>
                        </table>
                    </div>
                </section>

                <section class="card p_4 grid gap_3">
                    <h2 class="m_0 font-size_1">Sin resultados — ideas para sumar al catálogo</h2>
                    <div class="table-wrap">
                        <table class="table table-hover">
                            <thead>
                                <tr>
                                    <th>Término buscado</th>
                                    <th>Veces</th>
                                    <th>Última búsqueda</th>
                                </tr>
                            </thead>
                            <tbody>
                                @for (fila in adminStore.busquedas.sinResultados key fila.normalizado) {
                                    <tr>
                                        <td><strong>{{ fila.termino }}</strong></td>
                                        <td><span class="badge bg-danger text-on-dark">{{ fila.veces }}</span></td>
                                        <td class="font-size_-1 fade_1">{{ fila.ultima_vez }}</td>
                                    </tr>
                                } @empty {
                                    <tr>
                                        <td colspan="3" class="fade_1">Todavía no hubo búsquedas sin resultados.</td>
                                    </tr>
                                }
                            </tbody>
                        </table>
                    </div>
                </section>

                <section class="card p_4 grid gap_3">
                    <h2 class="m_0 font-size_1">Más buscados</h2>
                    <div class="table-wrap">
                        <table class="table table-hover">
                            <thead>
                                <tr>
                                    <th>Término</th>
                                    <th>Búsquedas</th>
                                    <th>Resultados prom.</th>
                                    <th>Última vez</th>
                                </tr>
                            </thead>
                            <tbody>
                                @for (fila in adminStore.busquedas.topTerminos key fila.normalizado) {
                                    <tr>
                                        <td><strong>{{ fila.termino }}</strong></td>
                                        <td><span class="badge bg-accent">{{ fila.veces }}</span></td>
                                        <td>{{ fila.promedio_resultados }}</td>
                                        <td class="font-size_-1 fade_1">{{ fila.ultima_vez }}</td>
                                    </tr>
                                } @empty {
                                    <tr>
                                        <td colspan="4" class="fade_1">Todavía no se registraron búsquedas desde la tienda.</td>
                                    </tr>
                                }
                            </tbody>
                        </table>
                    </div>
                </section>

                <section class="card p_4 grid gap_3">
                    <h2 class="m_0 font-size_1">Últimas búsquedas</h2>
                    <div class="table-wrap">
                        <table class="table table-hover">
                            <thead>
                                <tr>
                                    <th>Término</th>
                                    <th>Resultados</th>
                                    <th>Fecha (UTC)</th>
                                </tr>
                            </thead>
                            <tbody>
                                @for (fila in adminStore.busquedas.recientes key fila.registro_id) {
                                    <tr>
                                        <td>{{ fila.termino }}</td>
                                        <td>{{ fila.resultados }}</td>
                                        <td class="font-size_-1 fade_1">{{ fila.creado_en }}</td>
                                    </tr>
                                } @empty {
                                    <tr>
                                        <td colspan="3" class="fade_1">Sin registros recientes.</td>
                                    </tr>
                                }
                            </tbody>
                        </table>
                    </div>
                </section>
            </div>
        `;
    }
}

export default BusquedasPanel;
