import { View } from 'omni-engine/framework/view/View.js';
import { ESTADOS_PRODUCTO, adminStore } from '../store.js';
import { exponerDerivados } from '../lib/derivados.js';

const formatoPesos = new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    maximumFractionDigits: 0,
});

function infoEstado(valor) {
    return ESTADOS_PRODUCTO.find((e) => e.valor === valor) ?? ESTADOS_PRODUCTO[0];
}

/**
 * Panel principal de gestión de Productos.
 */
export class ProductosPanel extends View {
    constructor() {
        super('ProductosPanel');
        this.adminStore = adminStore;
        this.estados = ESTADOS_PRODUCTO;

        this.$('busqueda', adminStore.busqueda);
        this.$('filtroEstado', adminStore.filtroEstado);
        this.$('filtroOcasion', adminStore.filtroOcasion);

        this.$('mlQuery', '');
        this.$('mlSoloFull', true);
        this.$('mlSoloLider', true);
        this.$('mlMinRating', '4.5');
        this.$('mlMinStock', '10');

        this.watch('busqueda', () => {
            if (adminStore.busqueda !== this.busqueda) adminStore.busqueda = this.busqueda;
        });
        this.watch('filtroEstado', () => {
            if (adminStore.filtroEstado !== this.filtroEstado) adminStore.filtroEstado = this.filtroEstado;
        });
        this.watch('filtroOcasion', () => {
            if (adminStore.filtroOcasion !== this.filtroOcasion) adminStore.filtroOcasion = this.filtroOcasion;
        });

        this.computed$('resumenKpis', () => {
            const lista = adminStore.productos ?? [];
            const publicados = lista.filter((p) => p.estado === 'publicado').length;
            const borradores = lista.filter((p) => p.estado === 'idea' || p.estado === 'link-pendiente').length;
            const avisos = (adminStore.resumen?.avisos ?? []).length;
            let maxComision = 0;
            for (const p of lista) {
                if (p.estado === 'publicado' && p.precio_aprox && p.comision_pct) {
                    const g = Math.round((Number(p.precio_aprox) * Number(p.comision_pct)) / 100);
                    if (g > maxComision) maxComision = g;
                }
            }
            return {
                total: lista.length,
                publicados,
                borradores,
                avisos,
                maxComisionTexto: maxComision > 0 ? formatoPesos.format(maxComision) : '—',
            };
        });

        this.computed$('filas', () => adminStore.filtrados().map((p) => {
            const est = infoEstado(p.estado);
            const ganancia = p.precio_aprox && p.comision_pct
                ? formatoPesos.format(Math.round((Number(p.precio_aprox) * Number(p.comision_pct)) / 100))
                : '';
            const faltantes = [];
            if (p.estado === 'publicado' && !p.link_afiliado) faltantes.push('Sin link');
            if (p.estado === 'publicado' && !p.imagen) faltantes.push('Sin foto');
            if (p.rating !== null && p.rating < 4.3) faltantes.push(`Rating ${p.rating}`);
            return {
                slug: p.slug,
                titulo: p.titulo || '(sin título)',
                emoji: p.emoji || '🎁',
                imagen: p.imagen || '',
                estado: p.estado,
                estadoNombre: est.nombre,
                estadoClase: est.clase,
                precioTexto: p.precio_aprox ? formatoPesos.format(p.precio_aprox) : '—',
                comisionTexto: p.comision_pct ? `${p.comision_pct}% (${ganancia})` : '—',
                ocasionesTexto: (p.ocasiones ?? []).join(', ') || '—',
                full: Boolean(p.full),
                industriaNacional: Boolean(p.industria_nacional),
                destacado: Boolean(p.destacado),
                alertaTexto: faltantes.join(' · '),
            };
        }));

        exponerDerivados(this, 'resumenKpis', 'filas');
    }

    setEstado(valor) {
        this.filtroEstado = this.filtroEstado === valor ? '' : valor;
    }

    limpiarFiltros() {
        this.busqueda = '';
        this.filtroEstado = '';
        this.filtroOcasion = '';
    }

    confirmarEliminar(slug, titulo) {
        if (typeof window !== 'undefined' && !window.confirm(`¿Eliminar "${titulo}" (${slug})?`)) return;
        adminStore.eliminarProducto(slug);
    }

    buscarMl() {
        adminStore.buscarEnMl({
            q: this.mlQuery,
            soloFull: this.mlSoloFull,
            soloLider: this.mlSoloLider,
            minRating: this.mlMinRating,
            minStock: this.mlMinStock,
        });
    }

    onRender() {
        return `
            <div class="grid gap_4">
                <section class="kpi-grid" aria-label="Resumen del catálogo">
                    <div class="card p_4 kpi-card">
                        <span class="kpi-label">Publicados en la tienda</span>
                        <span class="kpi-value">{{ resumenKpis.publicados }} <small class="font-size_-1 fade_1">/ {{ resumenKpis.total }}</small></span>
                    </div>
                    <div class="card p_4 kpi-card">
                        <span class="kpi-label">Ideas / Link pendiente</span>
                        <span class="kpi-value">{{ resumenKpis.borradores }}</span>
                    </div>
                    <div class="card p_4 kpi-card">
                        <span class="kpi-label">Pendientes de revisión</span>
                        <span class="kpi-value">{{ resumenKpis.avisos }}</span>
                    </div>
                    <div class="card p_4 kpi-card">
                        <span class="kpi-label">Mejor comisión est.</span>
                        <span class="kpi-value">{{ resumenKpis.maxComisionTexto }}</span>
                    </div>
                </section>

                @if (adminStore.modoEditor) {
                    <producto-form></producto-form>
                }

                @if (adminStore.mlAbierto) {
                    <section class="card p_4 grid gap_3" aria-label="Buscador en Mercado Libre">
                        <div class="flex flex-wrap items-center justify-between gap_2">
                            <strong>Preselección desde API de Mercado Libre (MLA)</strong>
                            <button class="btn btn-ghost btn-sm" type="button" @on-click="adminStore.alternarBuscadorMl()">Cerrar</button>
                        </div>

                        @if (!adminStore.mlConfigurado) {
                            <p class="m_0 font-size_-1 fade_1">
                                Configurá <code>ML_ACCESS_TOKEN</code> (o <code>ML_CLIENT_ID</code>, <code>ML_CLIENT_SECRET</code> y <code>ML_REFRESH_TOKEN</code>) en <code>tienda/backend/.env</code> para buscar directo en Mercado Libre filtrando FULL, MercadoLíder, stock y calificación.
                            </p>
                        } @else {
                            <form class="flex flex-wrap items-end gap_3" @on-submit.prevent="buscarMl()">
                                <div class="form-group toolbar-search">
                                    <label for="ml-q">Producto a buscar</label>
                                    <input id="ml-q" class="input" type="search" placeholder="Ej: vaso térmico stanley" @model="mlQuery" />
                                </div>
                                <div class="form-group">
                                    <label for="ml-rating">Rating mín.</label>
                                    <input id="ml-rating" class="input" type="number" min="0" max="5" step="0.1" @model="mlMinRating" />
                                </div>
                                <div class="form-group">
                                    <label for="ml-stock">Stock mín.</label>
                                    <input id="ml-stock" class="input" type="number" min="1" step="1" @model="mlMinStock" />
                                </div>
                                <label class="switch-item">
                                    <input class="switch" type="checkbox" @model="mlSoloFull" />
                                    <span>Solo FULL</span>
                                </label>
                                <label class="switch-item">
                                    <input class="switch" type="checkbox" @model="mlSoloLider" />
                                    <span>Gold/Platinum/Oficial</span>
                                </label>
                                <button class="btn btn-glow" type="submit" @disabled="adminStore.mlCargando">Buscar en ML</button>
                            </form>

                            @if (adminStore.mlError) {
                                <p class="m_0 font-size_-1 text-danger">{{ adminStore.mlError }}</p>
                            }

                            @if (adminStore.mlResultados.length) {
                                <div class="grid gap_2">
                                    @for (cand in adminStore.mlResultados key cand.ml_id) {
                                        <div class="card p_3 flex flex-wrap items-center justify-between gap_3">
                                            <div class="prod-cell-main">
                                                <div class="prod-thumb rounded_2">
                                                    @if (cand.imagen) {
                                                        <img @src="cand.imagen" alt="" />
                                                    } @else {
                                                        <span>🎁</span>
                                                    }
                                                </div>
                                                <div>
                                                    <div><strong>{{ cand.titulo }}</strong></div>
                                                    <div class="font-size_-1 fade_1">
                                                        $ {{ cand.precio_aprox }} · Stock: {{ cand.stock }} · {{ cand.vendedor }}
                                                        @if (cand.rating) { · ⭐ {{ cand.rating }} ({{ cand.opiniones || 0 }}) }
                                                    </div>
                                                </div>
                                            </div>
                                            <button class="btn btn-outline btn-sm" type="button" @on-click="adminStore.importarDesdeMl(cand)">
                                                Importar borrador
                                            </button>
                                        </div>
                                    }
                                </div>
                            }
                        }
                    </section>
                }

                <section class="card p_4 toolbar">
                    <div class="toolbar-top">
                        <input class="input toolbar-search" type="search" placeholder="Buscar por título, slug o nota..."
                               aria-label="Buscar producto" @model="busqueda" />

                        <select class="input toolbar-select" aria-label="Filtrar por ocasión" @model="filtroOcasion">
                            <option value="">Todas las ocasiones</option>
                            @for (oc in adminStore.ocasiones key oc.slug) {
                                <option value="{{ oc.slug }}">{{ oc.emoji }} {{ oc.nombre }}</option>
                            }
                        </select>

                        <button class="btn btn-outline" type="button" @on-click="adminStore.alternarBuscadorMl()">
                            Buscar en ML (API)
                        </button>

                        <button class="btn btn-glow" type="button" @on-click="adminStore.abrirNuevo()">
                            + Nuevo producto
                        </button>
                    </div>

                    <div class="flex flex-wrap items-center gap_2">
                        <button type="button" class="chip py_1 px_3 rounded_full font-size_-1"
                                @class.bg-accent="!filtroEstado"
                                @class.bg-default="Boolean(filtroEstado)"
                                @on-click="setEstado('')">Todos</button>
                        @for (est in estados key est.valor) {
                            <button type="button" class="chip py_1 px_3 rounded_full font-size_-1"
                                    @class.bg-accent="filtroEstado === est.valor"
                                    @class.bg-default="filtroEstado !== est.valor"
                                    @on-click="setEstado(est.valor)">{{ est.nombre }}</button>
                        }
                    </div>
                </section>

                <section class="card p_0 table-wrap">
                    <table class="table table-hover">
                        <thead>
                            <tr>
                                <th>Producto</th>
                                <th>Estado</th>
                                <th>Precio</th>
                                <th>Comisión est.</th>
                                <th>Ocasiones</th>
                                <th>Señales</th>
                                <th class="text-right">Acciones</th>
                            </tr>
                        </thead>
                        <tbody>
                            @for (prod in filas key prod.slug) {
                                <tr>
                                    <td>
                                        <div class="prod-cell-main">
                                            <div class="prod-thumb rounded_2">
                                                @if (prod.imagen) {
                                                    <img @src="prod.imagen" alt="" />
                                                } @else {
                                                    <span aria-hidden="true">{{ prod.emoji }}</span>
                                                }
                                            </div>
                                            <div>
                                                <div><strong>{{ prod.titulo }}</strong></div>
                                                <div class="prod-slug">{{ prod.slug }}</div>
                                            </div>
                                        </div>
                                    </td>
                                    <td>
                                        <span class="badge {{ prod.estadoClase }}">{{ prod.estadoNombre }}</span>
                                    </td>
                                    <td><strong>{{ prod.precioTexto }}</strong></td>
                                    <td>{{ prod.comisionTexto }}</td>
                                    <td class="font-size_-1">{{ prod.ocasionesTexto }}</td>
                                    <td>
                                        <div class="flex flex-wrap gap_1">
                                            @if (prod.destacado) {
                                                <span class="badge bg-accent">Destacado</span>
                                            }
                                            @if (prod.full) {
                                                <span class="badge bg-success text-on-dark">FULL</span>
                                            }
                                            @if (prod.industriaNacional) {
                                                <span class="badge bg-info">🇦🇷 Nacional</span>
                                            }
                                            @if (prod.alertaTexto) {
                                                <span class="badge bg-danger text-on-dark">{{ prod.alertaTexto }}</span>
                                            }
                                        </div>
                                    </td>
                                    <td>
                                        <div class="row-actions">
                                            <button class="btn btn-outline btn-sm" type="button" @on-click="adminStore.abrirEditar(prod.slug)">Editar</button>
                                            <button class="btn btn-ghost btn-sm" type="button" @on-click="confirmarEliminar(prod.slug, prod.titulo)">Borrar</button>
                                        </div>
                                    </td>
                                </tr>
                            } @empty {
                                <tr>
                                    <td colspan="7" class="p_5">
                                        <div class="flex flex-wrap items-center justify-between gap_3">
                                            <span>No hay productos que coincidan con esos filtros.</span>
                                            <button class="btn btn-outline btn-sm" type="button" @on-click="limpiarFiltros()">Limpiar filtros</button>
                                        </div>
                                    </td>
                                </tr>
                            }
                        </tbody>
                    </table>
                </section>
            </div>
        `;
    }
}

export default ProductosPanel;
