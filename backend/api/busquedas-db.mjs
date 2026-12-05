import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { RAIZ_BACKEND } from './repositorio.mjs';

export const BUSQUEDAS_DB = resolve(RAIZ_BACKEND, 'data/busquedas.sqlite');

const tablasListas = new Set();

function normalizar(texto) {
    return String(texto ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

function conDb(dbPath = BUSQUEDAS_DB, fn) {
    mkdirSync(dirname(dbPath), { recursive: true });
    const db = new DatabaseSync(dbPath);
    try {
        if (!tablasListas.has(dbPath)) {
            db.exec(`
                CREATE TABLE IF NOT EXISTS busquedas (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    termino TEXT NOT NULL,
                    normalizado TEXT NOT NULL,
                    resultados INTEGER NOT NULL DEFAULT 0,
                    ocasion TEXT NOT NULL DEFAULT '',
                    creado_en TEXT NOT NULL DEFAULT (datetime('now'))
                );
                CREATE INDEX IF NOT EXISTS idx_busquedas_norm ON busquedas(normalizado);
                CREATE INDEX IF NOT EXISTS idx_busquedas_fecha ON busquedas(creado_en DESC);

                CREATE TABLE IF NOT EXISTS favoritos_eventos (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    slug TEXT NOT NULL,
                    titulo TEXT NOT NULL DEFAULT '',
                    accion TEXT NOT NULL,
                    creado_en TEXT NOT NULL DEFAULT (datetime('now'))
                );
                CREATE INDEX IF NOT EXISTS idx_favs_slug ON favoritos_eventos(slug);
                CREATE INDEX IF NOT EXISTS idx_favs_fecha ON favoritos_eventos(creado_en DESC);
            `);
            tablasListas.add(dbPath);
        }
        return fn(db);
    } finally {
        db.close();
    }
}

export function registrarBusqueda({ termino, resultados = 0, ocasion = '' } = {}, dbPath = BUSQUEDAS_DB) {
    const limpio = String(termino ?? '').trim().slice(0, 120);
    if (limpio.length < 2) {
        return { ok: false, motivo: 'término muy corto' };
    }
    const norm = normalizar(limpio);
    const cant = Math.max(0, Math.round(Number(resultados) || 0));
    const oc = String(ocasion ?? '').trim().slice(0, 64);

    return conDb(dbPath, (db) => {
        const stmt = db.prepare('INSERT INTO busquedas (termino, normalizado, resultados, ocasion) VALUES (?, ?, ?, ?)');
        const info = stmt.run(limpio, norm, cant, oc);
        return { ok: true, id: Number(info.lastInsertRowid) };
    });
}

export function resumenBusquedas(dbPath = BUSQUEDAS_DB) {
    return conDb(dbPath, (db) => {
        const totals = db.prepare(`
            SELECT
                COUNT(*) AS total,
                COUNT(DISTINCT normalizado) AS unicos,
                SUM(CASE WHEN resultados = 0 THEN 1 ELSE 0 END) AS sinResultadosTotal
            FROM busquedas
        `).get();

        const topTerminos = db.prepare(`
            SELECT
                MIN(termino) AS termino,
                normalizado,
                COUNT(*) AS veces,
                ROUND(AVG(resultados), 1) AS promedio_resultados,
                MAX(creado_en) AS ultima_vez
            FROM busquedas
            GROUP BY normalizado
            ORDER BY veces DESC, ultima_vez DESC
            LIMIT 20
        `).all();

        const sinResultados = db.prepare(`
            SELECT
                MIN(termino) AS termino,
                normalizado,
                COUNT(*) AS veces,
                MAX(creado_en) AS ultima_vez
            FROM busquedas
            WHERE resultados = 0
            GROUP BY normalizado
            ORDER BY veces DESC, ultima_vez DESC
            LIMIT 20
        `).all();

        const recientes = db.prepare(`
            SELECT id AS registro_id, termino, resultados, ocasion, creado_en
            FROM busquedas
            ORDER BY id DESC
            LIMIT 30
        `).all();

        return {
            total: Number(totals?.total ?? 0),
            unicos: Number(totals?.unicos ?? 0),
            sinResultadosTotal: Number(totals?.sinResultadosTotal ?? 0),
            topTerminos,
            sinResultados,
            recientes,
        };
    });
}

const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/**
 * Registra un evento de favorito ('agregar' o 'quitar') en SQLite.
 */
export function registrarFavorito({ slug, titulo = '', accion = 'agregar' } = {}, dbPath = BUSQUEDAS_DB) {
    const slugLimpio = String(slug ?? '').trim();
    const accionLimpia = String(accion ?? '').trim();
    if (!SLUG_RE.test(slugLimpio)) {
        return { ok: false, error: 'Slug inválido' };
    }
    if (accionLimpia !== 'agregar' && accionLimpia !== 'quitar') {
        return { ok: false, error: 'Acción inválida' };
    }
    const tituloLimpio = String(titulo ?? '').trim().slice(0, 180) || slugLimpio;

    return conDb(dbPath, (db) => {
        const res = db
            .prepare('INSERT INTO favoritos_eventos (slug, titulo, accion) VALUES (?, ?, ?)')
            .run(slugLimpio, tituloLimpio, accionLimpia);
        return { ok: true, id: Number(res.lastInsertRowid) };
    });
}

/**
 * Devuelve resumen de eventos y productos más guardados en favoritos.
 */
export function resumenFavoritos(dbPath = BUSQUEDAS_DB) {
    return conDb(dbPath, (db) => {
        const totals = db.prepare(`
            SELECT
                SUM(CASE WHEN accion = 'agregar' THEN 1 ELSE 0 END) AS totalAgregados,
                SUM(CASE WHEN accion = 'quitar' THEN 1 ELSE 0 END) AS totalQuitados,
                COUNT(DISTINCT CASE WHEN accion = 'agregar' THEN slug END) AS productosUnicos
            FROM favoritos_eventos
        `).get();

        const topFavoritos = db.prepare(`
            SELECT
                slug,
                COALESCE(MAX(NULLIF(titulo, '')), slug) AS titulo,
                SUM(CASE WHEN accion = 'agregar' THEN 1 ELSE 0 END) AS agregados,
                SUM(CASE WHEN accion = 'quitar' THEN 1 ELSE 0 END) AS quitados,
                SUM(CASE WHEN accion = 'agregar' THEN 1 WHEN accion = 'quitar' THEN -1 ELSE 0 END) AS neto,
                MAX(creado_en) AS ultima_vez
            FROM favoritos_eventos
            GROUP BY slug
            ORDER BY neto DESC, agregados DESC, ultima_vez DESC
            LIMIT 20
        `).all();

        const recientes = db.prepare(`
            SELECT id AS registro_id, slug, titulo, accion, creado_en
            FROM favoritos_eventos
            ORDER BY id DESC
            LIMIT 30
        `).all();

        return {
            totalAgregados: Number(totals?.totalAgregados ?? 0),
            totalQuitados: Number(totals?.totalQuitados ?? 0),
            productosUnicos: Number(totals?.productosUnicos ?? 0),
            topFavoritos,
            recientes,
        };
    });
}
