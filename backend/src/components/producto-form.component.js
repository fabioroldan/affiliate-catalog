import { View } from 'omni-engine/framework/view/View.js';
import { ESTADOS_PRODUCTO, adminStore, slugify } from '../store.js';
import { exponerDerivados } from '../lib/derivados.js';

const formatoPesos = new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    maximumFractionDigits: 0,
});

function hoyISO() {
    return new Date().toISOString().slice(0, 10);
}

/**
 * Formulario de alta / edición de un producto en el Admin.
 */
export class ProductoForm extends View {
    constructor() {
        super('ProductoForm');
        this.adminStore = adminStore;
        this.estados = ESTADOS_PRODUCTO;

        this.$('slugOriginal', '');
        this.$('slug', '');
        this.$('slugManual', false);
        this.$('estado', 'idea');
        this.$('titulo', '');
        this.$('descripcion', '');
        this.$('ocasiones', []);
        this.$('precio_aprox', '');
        this.$('emoji', '🎁');
        this.$('imagen', '');
        this.$('link_afiliado', '');
        this.$('full', false);
        this.$('envio_gratis', false);
        this.$('industria_nacional', false);
        this.$('cuotas', '');
        this.$('rating', '');
        this.$('opiniones', '');
        this.$('destacado', false);
        this.$('ml_id', '');
        this.$('vendedor', '');
        this.$('comision_pct', '');
        this.$('video', '');
        this.$('revisado', hoyISO());
        this.$('notas', '');
        this.$('errores', []);
        this.$('subiendo', false);

        this.computed$('esEdicion', () => Boolean(this.slugOriginal));
        this.computed$('ocasionesLista', () => (adminStore.ocasiones ?? []).map((oc) => ({
            slug: oc.slug,
            nombre: oc.nombre,
            emoji: oc.emoji,
            activa: (this.ocasiones ?? []).includes(oc.slug),
        })));
        this.computed$('comisionEstimadaTexto', () => {
            const p = Number(this.precio_aprox);
            const c = Number(this.comision_pct);
            if (!Number.isFinite(p) || p <= 0 || !Number.isFinite(c) || c <= 0) return '—';
            return formatoPesos.format(Math.round((p * c) / 100));
        });
        this.computed$('presupuestoTexto', () => {
            const p = Number(this.precio_aprox);
            if (!Number.isFinite(p) || p <= 0) return '—';
            const lista = adminStore.presupuestos ?? [];
            const match = lista.find((r) => r.hasta === null || p <= r.hasta) ?? lista.at(-1);
            return match?.nombre ?? '—';
        });
        exponerDerivados(this, 'esEdicion', 'ocasionesLista', 'comisionEstimadaTexto', 'presupuestoTexto');

        this.watch('titulo', () => {
            if (!this.slugOriginal && !this.slugManual) {
                this.slug = slugify(this.titulo);
            }
        });

        this.watch('slug', () => {
            if (!this.slugOriginal && this.slug && this.slug !== slugify(this.titulo)) {
                this.slugManual = true;
            }
        });

        adminStore.watch('modoEditor', () => this.sincronizar());
        adminStore.watch('editandoSlug', () => this.sincronizar());
        this.sincronizar();
    }

    sincronizar() {
        const modo = adminStore.modoEditor;
        if (!modo) return;
        const base = modo === 'editar' ? adminStore.productoPorSlug(adminStore.editandoSlug) : null;
        this.errores = [];
        if (base) {
            this.slugOriginal = base.slug;
            this.slugManual = true;
            this.slug = base.slug;
            this.estado = base.estado || 'idea';
            this.titulo = base.titulo || '';
            this.descripcion = base.descripcion || '';
            this.ocasiones = [...(base.ocasiones ?? [])];
            this.precio_aprox = base.precio_aprox ? String(base.precio_aprox) : '';
            this.emoji = base.emoji || '🎁';
            this.imagen = base.imagen || '';
            this.link_afiliado = base.link_afiliado || '';
            this.full = Boolean(base.full);
            this.envio_gratis = Boolean(base.envio_gratis);
            this.industria_nacional = Boolean(base.industria_nacional);
            this.cuotas = base.cuotas || '';
            this.rating = base.rating !== null && base.rating !== undefined ? String(base.rating) : '';
            this.opiniones = base.opiniones !== null && base.opiniones !== undefined ? String(base.opiniones) : '';
            this.destacado = Boolean(base.destacado);
            this.ml_id = base.ml_id || '';
            this.vendedor = base.vendedor || '';
            this.comision_pct = base.comision_pct !== null && base.comision_pct !== undefined ? String(base.comision_pct) : '';
            this.video = base.video || '';
            this.revisado = base.revisado || '';
            this.notas = base.notas || '';
        } else {
            this.slugOriginal = '';
            this.slugManual = false;
            this.slug = '';
            this.estado = 'idea';
            this.titulo = '';
            this.descripcion = '';
            this.ocasiones = [];
            this.precio_aprox = '';
            this.emoji = '🎁';
            this.imagen = '';
            this.link_afiliado = '';
            this.full = false;
            this.envio_gratis = false;
            this.industria_nacional = false;
            this.cuotas = '';
            this.rating = '';
            this.opiniones = '';
            this.destacado = false;
            this.ml_id = '';
            this.vendedor = '';
            this.comision_pct = '';
            this.video = '';
            this.revisado = hoyISO();
            this.notas = '';
        }
    }

    alternarOcasion(slug) {
        const actual = this.ocasiones ?? [];
        this.ocasiones = actual.includes(slug)
            ? actual.filter((o) => o !== slug)
            : [...actual, slug];
    }

    marcarHoy() {
        this.revisado = hoyISO();
    }

    cargarArchivo(event) {
        const file = event?.target?.files?.[0];
        if (!file) return;
        const slugObjetivo = (this.slug || '').trim().toLowerCase();
        if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slugObjetivo)) {
            this.errores = ['Completá un slug válido antes de subir una foto (ej: termo-stanley).'];
            event.target.value = '';
            return;
        }
        const reader = new FileReader();
        reader.onload = async () => {
            this.subiendo = true;
            this.errores = [];
            try {
                const ruta = await adminStore.subirImagen(slugObjetivo, reader.result);
                this.imagen = ruta;
            } catch (err) {
                this.errores = [err.message || 'No se pudo subir la imagen.'];
            } finally {
                this.subiendo = false;
                event.target.value = '';
            }
        };
        reader.readAsDataURL(file);
    }

    async guardar() {
        this.errores = [];
        const payload = {
            slug: this.slug,
            estado: this.estado,
            titulo: this.titulo,
            descripcion: this.descripcion,
            ocasiones: this.ocasiones,
            precio_aprox: this.precio_aprox,
            emoji: this.emoji,
            imagen: this.imagen,
            link_afiliado: this.link_afiliado,
            full: this.full,
            envio_gratis: this.envio_gratis,
            industria_nacional: this.industria_nacional,
            cuotas: this.cuotas,
            rating: this.rating,
            opiniones: this.opiniones,
            destacado: this.destacado,
            ml_id: this.ml_id,
            vendedor: this.vendedor,
            comision_pct: this.comision_pct,
            video: this.video,
            revisado: this.revisado,
            notas: this.notas,
        };
        const res = await adminStore.guardarProducto(payload, this.slugOriginal);
        if (!res.ok) {
            this.errores = res.errores ?? ['No se pudo guardar el producto.'];
        }
    }

    cancelar() {
        adminStore.cerrarEditor();
    }

    onRender() {
        return `
            <section class="card editor-card p_5 grid gap_4" aria-label="Editor de producto">
                <div class="flex flex-wrap items-center justify-between gap_3">
                    <div>
                        <h2 class="m_0 font-size_2">
                            @if (esEdicion) {
                                Editando: {{ titulo || slugOriginal }}
                            } @else {
                                Nuevo producto
                            }
                        </h2>
                        <p class="m_0 font-size_-1 fade_1">
                            Rango auto: <strong>{{ presupuestoTexto }}</strong> · Comisión est.: <strong>{{ comisionEstimadaTexto }}</strong>
                        </p>
                    </div>
                    <button class="btn btn-ghost btn-sm" type="button" @on-click="cancelar()">Cerrar</button>
                </div>

                @if (errores.length) {
                    <div class="alert bg-danger text-on-dark p_3 rounded_2" role="alert">
                        <strong>Revisá estos campos antes de guardar:</strong>
                        <ul class="mt_1 mb_0 pl_4">
                            @for (err in errores) {
                                <li>{{ err }}</li>
                            }
                        </ul>
                    </div>
                }

                <form class="grid gap_4" @on-submit.prevent="guardar()">
                    <div class="editor-grid">
                        <div class="form-group">
                            <label for="f-titulo">Título público</label>
                            <input id="f-titulo" class="input" type="text" placeholder="Ej: Vaso térmico cervecero" @model="titulo" />
                        </div>

                        <div class="form-group">
                            <label for="f-slug">Slug (URL /p/slug)</label>
                            <input id="f-slug" class="input" type="text" placeholder="vaso-termico-cervecero" @model="slug" />
                        </div>

                        <div class="form-group">
                            <label for="f-estado">Estado</label>
                            <select id="f-estado" class="input" @model="estado">
                                @for (est in estados key est.valor) {
                                    <option value="{{ est.valor }}">{{ est.nombre }}</option>
                                }
                            </select>
                        </div>

                        <div class="form-group">
                            <label for="f-precio">Precio aprox. (ARS)</label>
                            <input id="f-precio" class="input" type="number" min="0" step="1" placeholder="19500" @model="precio_aprox" />
                        </div>

                        <div class="form-group editor-span-full">
                            <label for="f-desc">Descripción corta (bajada en la tarjeta/ficha)</label>
                            <textarea id="f-desc" class="input" rows="2" placeholder="Frase al grano estilo Don Noel..." @model="descripcion"></textarea>
                        </div>

                        <div class="form-group editor-span-full">
                            <label>Ocasiones</label>
                            <div class="flex flex-wrap gap_2">
                                @for (oc in ocasionesLista key oc.slug) {
                                    <button type="button"
                                            class="chip py_1 px_3 rounded_full font-size_-1"
                                            @class.bg-accent="oc.activa"
                                            @class.bg-default="!oc.activa"
                                            @on-click="alternarOcasion(oc.slug)">
                                        {{ oc.emoji }} {{ oc.nombre }}
                                    </button>
                                }
                            </div>
                        </div>

                        <div class="form-group editor-span-full">
                            <label for="f-link">Link de afiliado (Mercado Libre https://...)</label>
                            <input id="f-link" class="input" type="url" placeholder="https://mercadolibre.com.ar/..." @model="link_afiliado" />
                        </div>

                        <div class="form-group">
                            <label for="f-cuotas">Cuotas (texto visible)</label>
                            <input id="f-cuotas" class="input" type="text" placeholder="3 cuotas sin interés" @model="cuotas" />
                        </div>

                        <div class="form-group">
                            <label for="f-rating">Rating (0 a 5)</label>
                            <input id="f-rating" class="input" type="number" min="0" max="5" step="0.1" placeholder="4.7" @model="rating" />
                        </div>

                        <div class="form-group">
                            <label for="f-emoji">Emoji de respaldo</label>
                            <input id="f-emoji" class="input" type="text" placeholder="🎁" @model="emoji" />
                        </div>

                        <div class="form-group">
                            <label for="f-revisado">Fecha de revisión de precio</label>
                            <div class="flex gap_2">
                                <input id="f-revisado" class="input" type="date" @model="revisado" />
                                <button class="btn btn-outline btn-sm" type="button" @on-click="marcarHoy()">Hoy</button>
                            </div>
                        </div>

                        <div class="form-group editor-span-full">
                            <label for="f-imagen">Imagen del producto (ruta /img/productos/... o subí un archivo)</label>
                            <div class="img-preview-box">
                                <div class="img-preview-thumb rounded_2">
                                    @if (imagen) {
                                        <img @src="imagen" alt="" />
                                    } @else {
                                        <span>{{ emoji || '🎁' }}</span>
                                    }
                                </div>
                                <div class="flex-1 grid gap_2">
                                    <input id="f-imagen" class="input" type="text" placeholder="/img/productos/mi-regalo.webp" @model="imagen" />
                                    <div class="flex flex-wrap items-center gap_2">
                                        <input type="file" accept="image/png,image/jpeg,image/webp" @on-change="cargarArchivo($event)" />
                                        @if (subiendo) {
                                            <span class="badge bg-info font-size_-2">Convirtiendo a WebP...</span>
                                        }
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div class="switch-row editor-span-full">
                            <label class="switch-item">
                                <input class="switch" type="checkbox" @model="full" />
                                <span>Envío FULL</span>
                            </label>
                            <label class="switch-item">
                                <input class="switch" type="checkbox" @model="envio_gratis" />
                                <span>Envío gratis</span>
                            </label>
                            <label class="switch-item">
                                <input class="switch" type="checkbox" @model="industria_nacional" />
                                <span>🇦🇷 Industria nacional</span>
                            </label>
                            <label class="switch-item">
                                <input class="switch" type="checkbox" @model="destacado" />
                                <span>Destacado (arriba en la grilla)</span>
                            </label>
                        </div>

                        <div class="editor-span-full pt_2">
                            <p class="m_0 font-size_-1 fade_1"><strong>Campos privados (NO salen en el JSON público del sitio)</strong></p>
                        </div>

                        <div class="form-group">
                            <label for="f-ml-id">ML ID</label>
                            <input id="f-ml-id" class="input" type="text" placeholder="MLA..." @model="ml_id" />
                        </div>

                        <div class="form-group">
                            <label for="f-vendedor">Vendedor / nivel</label>
                            <input id="f-vendedor" class="input" type="text" placeholder="Tienda Oficial · Platinum" @model="vendedor" />
                        </div>

                        <div class="form-group">
                            <label for="f-opiniones">Opiniones en ML</label>
                            <input id="f-opiniones" class="input" type="number" min="0" step="1" placeholder="120" @model="opiniones" />
                        </div>

                        <div class="form-group">
                            <label for="f-comision">Comisión (%)</label>
                            <input id="f-comision" class="input" type="number" min="0" max="100" step="0.1" placeholder="9" @model="comision_pct" />
                        </div>

                        <div class="form-group">
                            <label for="f-video">Video / Reel</label>
                            <input id="f-video" class="input" type="text" placeholder="URL o código del guion" @model="video" />
                        </div>

                        <div class="form-group">
                            <label for="f-notas">Notas internas</label>
                            <input id="f-notas" class="input" type="text" placeholder="Observaciones..." @model="notas" />
                        </div>
                    </div>

                    <div class="flex flex-wrap items-center justify-end gap_3 pt_2">
                        <button class="btn btn-outline" type="button" @on-click="cancelar()">Cancelar</button>
                        <button class="btn btn-glow" type="submit" @disabled="adminStore.ocupado">
                            @if (esEdicion) { Guardar cambios } @else { Crear producto }
                        </button>
                    </div>
                </form>
            </section>
        `;
    }
}

export default ProductoForm;
