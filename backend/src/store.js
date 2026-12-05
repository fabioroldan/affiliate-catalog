import { createStore } from 'omni-engine/core/reactivity/Store.js';

export const ESTADOS_PRODUCTO = [
    { valor: 'publicado', nombre: 'Publicado', clase: 'bg-success text-on-dark' },
    { valor: 'link-pendiente', nombre: 'Link pendiente', clase: 'bg-accent' },
    { valor: 'idea', nombre: 'Idea', clase: 'bg-info' },
    { valor: 'pausado', nombre: 'Pausado', clase: 'bg-default' },
    { valor: 'descartado', nombre: 'Descartado', clase: 'bg-danger text-on-dark' },
];

export function normalizarTexto(texto) {
    return String(texto ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

export function slugify(texto) {
    return normalizarTexto(texto)
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 64);
}

async function apiFetch(url, opciones = {}) {
    const res = await fetch(url, {
        headers: { 'Content-Type': 'application/json', ...(opciones.headers ?? {}) },
        ...opciones,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
        const msg = data.error ?? `Error HTTP ${res.status}`;
        const err = new Error(msg);
        err.errores = data.errores ?? [msg];
        err.salida = data.salida ?? '';
        throw err;
    }
    return data;
}

const STORAGE_SCHEME = 'don-noel-admin-scheme';

function leerEsquemaInicial() {
    if (typeof localStorage === 'undefined') return 'dark';
    const guardado = localStorage.getItem(STORAGE_SCHEME);
    return guardado === 'light' || guardado === 'dark' ? guardado : 'dark';
}

function aplicarEsquema(esquema) {
    if (typeof document !== 'undefined') {
        document.documentElement.dataset.scheme = esquema;
    }
}

const esquemaInicial = leerEsquemaInicial();
aplicarEsquema(esquemaInicial);

export const adminStore = createStore({
    state: {
        productos: [],
        banners: [],
        ocasiones: [],
        presupuestos: [],
        actualizado: '',
        resumen: { total: 0, porEstado: {}, avisos: [] },

        esquema: esquemaInicial,
        tab: 'productos',      // 'productos' | 'banners' | 'ocasiones' | 'busquedas'
        busqueda: '',
        filtroEstado: '',
        filtroOcasion: '',

        busquedas: {
            total: 0,
            unicos: 0,
            sinResultadosTotal: 0,
            topTerminos: [],
            sinResultados: [],
            recientes: [],
        },
        favoritosResumen: {
            totalAgregados: 0,
            totalQuitados: 0,
            productosUnicos: 0,
            topFavoritos: [],
            recientes: [],
        },

        mlConfigurado: false,
        mlAbierto: false,
        mlCargando: false,
        mlError: '',
        mlResultados: [],

        modoEditor: '',        // '' | 'crear' | 'editar'
        editandoSlug: '',

        ocupado: false,
        avisoTipo: '',         // '' | 'success' | 'danger' | 'info'
        avisoTexto: '',
        avisoDetalle: '',
    },
    actions: {
        async cargar() {
            this.ocupado = true;
            try {
                const data = await apiFetch('/api/tienda');
                this.productos = data.productos ?? [];
                this.banners = data.banners ?? [];
                this.ocasiones = data.ocasiones ?? [];
                this.presupuestos = data.presupuestos ?? [];
                this.actualizado = data.actualizado ?? '';
                this.resumen = data.resumen ?? { total: this.productos.length, porEstado: {}, avisos: [] };
                await Promise.all([this.consultarEstadoMl(), this.cargarBusquedas()]);
            } catch (err) {
                this.mostrarAviso('danger', err.message);
            } finally {
                this.ocupado = false;
            }
        },

        seleccionarTab(tab) {
            this.tab = tab;
            if (tab === 'busquedas') this.cargarBusquedas();
        },

        async cargarBusquedas() {
            try {
                const [busq, favs] = await Promise.all([
                    apiFetch('/api/busquedas'),
                    apiFetch('/api/favoritos'),
                ]);
                this.busquedas = busq;
                this.favoritosResumen = favs;
            } catch {
                // sin errores bloqueantes si no hay búsquedas aún
            }
        },

        alternarEsquema() {
            const siguiente = this.esquema === 'dark' ? 'light' : 'dark';
            this.esquema = siguiente;
            aplicarEsquema(siguiente);
            if (typeof localStorage !== 'undefined') {
                localStorage.setItem(STORAGE_SCHEME, siguiente);
            }
        },

        abrirNuevo() {
            this.editandoSlug = '';
            this.modoEditor = 'crear';
        },

        abrirEditar(slug) {
            this.editandoSlug = slug;
            this.modoEditor = 'editar';
        },

        cerrarEditor() {
            this.modoEditor = '';
            this.editandoSlug = '';
        },

        async consultarEstadoMl() {
            try {
                const est = await apiFetch('/api/ml/estado');
                this.mlConfigurado = Boolean(est.configurado);
            } catch {
                this.mlConfigurado = false;
            }
        },

        alternarBuscadorMl() {
            this.mlAbierto = !this.mlAbierto;
        },

        async buscarEnMl(params) {
            this.mlCargando = true;
            this.mlError = '';
            try {
                const sp = new URLSearchParams({
                    q: params.q ?? '',
                    soloFull: String(Boolean(params.soloFull)),
                    soloLider: String(Boolean(params.soloLider)),
                    minStock: String(params.minStock ?? 10),
                    minRating: String(params.minRating ?? 4.5),
                    minOpiniones: String(params.minOpiniones ?? 5),
                });
                const data = await apiFetch(`/api/ml/buscar?${sp.toString()}`);
                this.mlResultados = data.resultados ?? [];
            } catch (err) {
                this.mlError = err.message;
                this.mlResultados = [];
            } finally {
                this.mlCargando = false;
            }
        },

        async importarDesdeMl(candidato) {
            const payload = {
                ...candidato,
                notas: [candidato.vendedor ? `Vendedor: ${candidato.vendedor}` : '', candidato.permalink ? `Original: ${candidato.permalink}` : ''].filter(Boolean).join(' · '),
            };
            const res = await this.guardarProducto(payload, '');
            if (!res.ok) {
                this.mostrarAviso('danger', (res.errores ?? ['No se pudo importar.']).join(' · '));
            }
        },

        productoPorSlug(slug) {
            return this.productos.find((p) => p.slug === slug) ?? null;
        },

        filtrados() {
            const q = normalizarTexto(this.busqueda).trim();
            return this.productos.filter((p) => {
                if (this.filtroEstado && p.estado !== this.filtroEstado) return false;
                if (this.filtroOcasion && !(p.ocasiones ?? []).includes(this.filtroOcasion)) return false;
                if (q) {
                    const pajar = normalizarTexto(`${p.titulo} ${p.slug} ${p.descripcion} ${p.notas}`);
                    if (!pajar.includes(q)) return false;
                }
                return true;
            });
        },

        async guardarProducto(payload, slugOriginal = '') {
            this.ocupado = true;
            try {
                if (slugOriginal) {
                    const data = await apiFetch(`/api/productos/${encodeURIComponent(slugOriginal)}`, {
                        method: 'PUT',
                        body: JSON.stringify(payload),
                    });
                    const idx = this.productos.findIndex((p) => p.slug === slugOriginal);
                    if (idx !== -1) {
                        const copia = [...this.productos];
                        copia[idx] = data.producto;
                        this.productos = copia;
                    }
                    this.resumen = data.resumen;
                    this.mostrarAviso('success', `Producto "${data.producto.titulo || data.producto.slug}" actualizado.`);
                } else {
                    const data = await apiFetch('/api/productos', {
                        method: 'POST',
                        body: JSON.stringify(payload),
                    });
                    this.productos = [...this.productos, data.producto];
                    this.resumen = data.resumen;
                    this.mostrarAviso('success', `Producto "${data.producto.titulo || data.producto.slug}" creado.`);
                }
                this.cerrarEditor();
                return { ok: true };
            } catch (err) {
                return { ok: false, errores: err.errores ?? [err.message] };
            } finally {
                this.ocupado = false;
            }
        },

        async eliminarProducto(slug) {
            this.ocupado = true;
            try {
                const data = await apiFetch(`/api/productos/${encodeURIComponent(slug)}`, {
                    method: 'DELETE',
                });
                this.productos = this.productos.filter((p) => p.slug !== slug);
                this.resumen = data.resumen;
                if (this.editandoSlug === slug) this.cerrarEditor();
                this.mostrarAviso('info', `Producto "${slug}" eliminado.`);
            } catch (err) {
                this.mostrarAviso('danger', err.message);
            } finally {
                this.ocupado = false;
            }
        },

        async subirImagen(slug, dataUrl) {
            const data = await apiFetch(`/api/productos/${encodeURIComponent(slug)}/imagen`, {
                method: 'POST',
                body: JSON.stringify({ dataUrl }),
            });
            const idx = this.productos.findIndex((p) => p.slug === slug);
            if (idx !== -1) {
                const copia = [...this.productos];
                copia[idx] = { ...copia[idx], imagen: data.imagen };
                this.productos = copia;
            }
            return data.imagen;
        },

        async exportarJson() {
            this.ocupado = true;
            try {
                const data = await apiFetch('/api/exportar', { method: 'POST' });
                this.mostrarAviso(
                    'success',
                    `Exportado ${data.archivo}: ${data.publicados} publicados (de ${data.total} totales).`,
                    data.avisos?.length ? data.avisos.map((a) => `· ${a.texto}`).join('\n') : '',
                );
            } catch (err) {
                this.mostrarAviso('danger', err.message, (err.errores ?? []).join('\n'));
            } finally {
                this.ocupado = false;
            }
        },

        async buildFrontend() {
            this.ocupado = true;
            try {
                const data = await apiFetch('/api/build-frontend', { method: 'POST' });
                this.mostrarAviso(
                    'success',
                    `JSON exportado (${data.exportacion.publicados} publicados) y build del frontend completado.`,
                    data.salida ?? '',
                );
            } catch (err) {
                this.mostrarAviso('danger', err.message, err.salida ?? (err.errores ?? []).join('\n'));
            } finally {
                this.ocupado = false;
            }
        },

        mostrarAviso(tipo, texto, detalle = '') {
            this.avisoTipo = tipo;
            this.avisoTexto = texto;
            this.avisoDetalle = detalle;
        },

        limpiarAviso() {
            this.avisoTipo = '';
            this.avisoTexto = '';
            this.avisoDetalle = '';
        },
    },
});

export default adminStore;
