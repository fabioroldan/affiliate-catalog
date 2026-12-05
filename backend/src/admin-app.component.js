import { View } from 'omni-engine/framework/view/View.js';
import { Compiler } from 'omni-engine/framework/compiler/Compiler.js';
import { adminStore } from './store.js';
import { ProductoForm } from './components/producto-form.component.js';
import { ProductosPanel } from './components/productos-panel.component.js';
import { ProximamentePanel } from './components/proximamente-panel.component.js';
import { BusquedasPanel } from './components/busquedas-panel.component.js';
import { exponerDerivados } from './lib/derivados.js';

Compiler.register('producto-form', ProductoForm);
Compiler.register('productos-panel', ProductosPanel);
Compiler.register('proximamente-panel', ProximamentePanel);
Compiler.register('busquedas-panel', BusquedasPanel);

export class AdminApp extends View {
    constructor() {
        super('AdminApp');
        this.adminStore = adminStore;
        this.computed$('avisoClase', () => {
            if (adminStore.avisoTipo === 'danger') return 'bg-danger text-on-dark';
            if (adminStore.avisoTipo === 'success') return 'bg-success text-on-dark';
            return 'bg-info';
        });
        exponerDerivados(this, 'avisoClase');
    }

    onRender() {
        return `
            <div class="admin-shell p_5 grid gap_5">
                <header class="card p_4 admin-header">
                    <div class="admin-brand">
                        <img class="admin-brand-logo" src="/img/logo.webp" alt="Don Noel" width="322" height="141" />
                        <div>
                            <h1 class="admin-brand-title">Admin · Don Noel</h1>
                            <p class="admin-brand-sub">
                                Catálogo JSON @if (adminStore.actualizado) { · actualizado {{ adminStore.actualizado }} }
                            </p>
                        </div>
                    </div>

                    <nav class="admin-nav" aria-label="Secciones del administrador">
                        <button type="button" class="admin-tab py_2 px_4 rounded_full"
                                @class.bg-accent="adminStore.tab === 'productos'"
                                @class.bg-default="adminStore.tab !== 'productos'"
                                @on-click="adminStore.seleccionarTab('productos')">
                            Productos ({{ adminStore.productos.length }})
                        </button>
                        <button type="button" class="admin-tab py_2 px_4 rounded_full"
                                @class.bg-accent="adminStore.tab === 'banners'"
                                @class.bg-default="adminStore.tab !== 'banners'"
                                @on-click="adminStore.seleccionarTab('banners')">
                            Banners ({{ adminStore.banners.length }})
                        </button>
                        <button type="button" class="admin-tab py_2 px_4 rounded_full"
                                @class.bg-accent="adminStore.tab === 'ocasiones'"
                                @class.bg-default="adminStore.tab !== 'ocasiones'"
                                @on-click="adminStore.seleccionarTab('ocasiones')">
                            Ocasiones ({{ adminStore.ocasiones.length }})
                        </button>
                        <button type="button" class="admin-tab py_2 px_4 rounded_full"
                                @class.bg-accent="adminStore.tab === 'busquedas'"
                                @class.bg-default="adminStore.tab !== 'busquedas'"
                                @on-click="adminStore.seleccionarTab('busquedas')">
                            Búsquedas y Favs
                        </button>
                    </nav>

                    <div class="admin-actions">
                        <button class="btn btn-ghost btn-sm" type="button" @on-click="adminStore.alternarEsquema()">
                            @if (adminStore.esquema === 'dark') { ☀️ Claro } @else { 🌙 Oscuro }
                        </button>
                        <button class="btn btn-outline" type="button" @disabled="adminStore.ocupado" @on-click="adminStore.exportarJson()">
                            Generar JSON para build
                        </button>
                        <button class="btn btn-glow" type="button" @disabled="adminStore.ocupado" @on-click="adminStore.buildFrontend()">
                            Exportar + Build tienda
                        </button>
                    </div>
                </header>

                @if (adminStore.avisoTexto) {
                    <section class="card p_4 grid gap_2" role="status">
                        <div class="flex flex-wrap items-center justify-between gap_3">
                            <div class="flex flex-wrap items-center gap_2">
                                <span class="badge {{ avisoClase }}">Aviso</span>
                                <strong>{{ adminStore.avisoTexto }}</strong>
                            </div>
                            <button class="btn btn-ghost btn-sm" type="button" @on-click="adminStore.limpiarAviso()">Ocultar</button>
                        </div>
                        @if (adminStore.avisoDetalle) {
                            <pre class="build-log">{{ adminStore.avisoDetalle }}</pre>
                        }
                    </section>
                }

                @if (adminStore.tab === 'productos') {
                    <productos-panel></productos-panel>
                } @else {
                    @if (adminStore.tab === 'busquedas') {
                        <busquedas-panel></busquedas-panel>
                    } @else {
                        <proximamente-panel @tipo="adminStore.tab"></proximamente-panel>
                    }
                }
            </div>
        `;
    }
}

export default AdminApp;
