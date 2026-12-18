#!/usr/bin/env node
/**
 * Fuente de productos (JSON generado por el Admin o CSV) → catálogo público + reporte de organización.
 *
 *     node scripts/datos.mjs [--json data/tienda.json] [--csv data/productos.csv] [--dias 7]
 *
 * 1. Si existe `data/tienda.json` (generado por el Admin, salvo que se pase `--csv`), lee `productos` de ahí;
 *    si no, lee `data/productos.csv`.
 * 2. Valida (slugs duplicados, ocasiones desconocidas, precios inválidos) y corta el build si hay errores.
 * 3. Escribe `data/catalogo.js` sólo con los productos en estado `publicado` y sólo con las columnas públicas:
 *    estado, ml_id, comision_pct, video y notas NUNCA llegan al sitio.
 * 4. Imprime el reporte: cuántos hay por estado, qué falta (link, imagen) y qué precios conviene revisar.
 */

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { OCASIONES, PRESUPUESTOS } from '../data/ocasiones.js';
import { actualizarSlugs, textoRedirects } from './slugs.mjs';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opcion = (nombre, defecto) => {
    const i = args.indexOf(nombre);
    return i === -1 ? defecto : args[i + 1];
};

const CSV_ARG = opcion('--csv', null);
const JSON_ARG = opcion('--json', null);
const JSON_DEFAULT = resolve(RAIZ, 'data/tienda.json');
const USA_JSON = !CSV_ARG && (Boolean(JSON_ARG) || existsSync(JSON_DEFAULT));
const FUENTE_PATH = USA_JSON
    ? resolve(RAIZ, JSON_ARG ?? 'data/tienda.json')
    : resolve(RAIZ, CSV_ARG ?? 'data/productos.csv');
const SALIDA = resolve(RAIZ, 'data/catalogo.js');
const SLUGS_PATH = resolve(RAIZ, 'data/slugs.json');
const REDIRECTS_PATH = resolve(RAIZ, 'public/_redirects');
const DIAS_REVISION = Number(opcion('--dias', '7'));

const ESTADOS = ['idea', 'link-pendiente', 'publicado', 'pausado', 'descartado'];
const COLUMNAS_OBLIGATORIAS = ['slug', 'estado', 'titulo', 'precio_aprox'];

/**
 * CSV RFC 4180 (comillas dobles, comas y saltos de línea dentro de comillas, `""` como comilla escapada).
 * @param {string} texto
 * @returns {string[][]}
 */
export function parseCsv(texto) {
    const filas = [];
    let fila = [];
    let campo = '';
    let entreComillas = false;
    const t = texto.replace(/^﻿/, '');   // BOM de Excel/Sheets
    for (let i = 0; i < t.length; i++) {
        const c = t[i];
        if (entreComillas) {
            if (c === '"' && t[i + 1] === '"') { campo += '"'; i++; }
            else if (c === '"') entreComillas = false;
            else campo += c;
        } else if (c === '"') entreComillas = true;
        else if (c === ',') { fila.push(campo); campo = ''; }
        else if (c === '\n' || c === '\r') {
            if (c === '\r' && t[i + 1] === '\n') i++;
            fila.push(campo); campo = '';
            if (fila.some((valor) => valor.trim() !== '')) filas.push(fila);
            fila = [];
        } else campo += c;
    }
    fila.push(campo);
    if (fila.some((valor) => valor.trim() !== '')) filas.push(fila);
    return filas;
}

const siNo = (valor) => /^(si|sí|true|1|x|yes)$/i.test(String(valor ?? '').trim());
const formatoPesos = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 });

/** `19.500`, `$19500`, `19500,00` → 19500 */
function aNumero(valor) {
    const limpio = String(valor ?? '').replace(/[$\s]/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.');
    return limpio === '' ? NaN : Number(limpio);
}

function presupuestoDe(precio) {
    return (PRESUPUESTOS.find((rango) => rango.hasta === null || precio <= rango.hasta) ?? PRESUPUESTOS.at(-1)).slug;
}

function diasDesde(fechaIso, hoy) {
    const fecha = new Date(`${fechaIso}T00:00:00`);
    return Number.isNaN(fecha.getTime()) ? Infinity : Math.floor((hoy - fecha) / 86_400_000);
}

function leerRegistrosDesdeJson(ruta) {
    const contenido = JSON.parse(readFileSync(ruta, 'utf8'));
    const lista = Array.isArray(contenido) ? contenido : (contenido.productos ?? []);
    if (!Array.isArray(lista)) {
        console.error(`[datos] ${ruta} no contiene una lista de productos.`);
        process.exit(1);
    }
    return lista.map((item, i) => ({
        _linea: i + 1,
        slug: String(item.slug ?? '').trim(),
        estado: String(item.estado ?? 'publicado').trim().toLowerCase(),
        titulo: String(item.titulo ?? '').trim(),
        descripcion: String(item.descripcion ?? '').trim(),
        ocasiones: Array.isArray(item.ocasiones) ? item.ocasiones.join('|') : String(item.ocasiones ?? '').trim(),
        precio_aprox: item.precio_aprox ?? '',
        emoji: String(item.emoji ?? '').trim(),
        imagen: String(item.imagen ?? '').trim(),
        link_afiliado: String(item.link_afiliado ?? '').trim(),
        full: item.full === true ? 'si' : item.full === false ? 'no' : String(item.full ?? ''),
        envio_gratis: item.envio_gratis === true ? 'si' : item.envio_gratis === false ? 'no' : String(item.envio_gratis ?? ''),
        industria_nacional: item.industria_nacional === true ? 'si' : item.industria_nacional === false ? 'no' : String(item.industria_nacional ?? ''),
        cuotas: String(item.cuotas ?? '').trim(),
        rating: item.rating ?? '',
        destacado: item.destacado === true ? 'si' : item.destacado === false ? 'no' : String(item.destacado ?? ''),
        comision_pct: item.comision_pct ?? '',
        revisado: String(item.revisado ?? '').trim(),
    }));
}

function leerRegistrosDesdeCsv(ruta) {
    const filas = parseCsv(readFileSync(ruta, 'utf8'));
    if (filas.length < 2) {
        console.error(`[datos] ${ruta} no tiene productos.`);
        process.exit(1);
    }
    const cabecera = filas[0].map((columna) => columna.trim().toLowerCase());
    const faltan = COLUMNAS_OBLIGATORIAS.filter((columna) => !cabecera.includes(columna));
    if (faltan.length > 0) {
        console.error(`[datos] faltan columnas en la planilla: ${faltan.join(', ')}`);
        process.exit(1);
    }
    return filas.slice(1).map((fila, i) => {
        const registro = { _linea: i + 2 };
        cabecera.forEach((columna, j) => { registro[columna] = (fila[j] ?? '').trim(); });
        return registro;
    });
}

function main() {
    const registros = USA_JSON ? leerRegistrosDesdeJson(FUENTE_PATH) : leerRegistrosDesdeCsv(FUENTE_PATH);

    const errores = [];
    const avisos = [];
    const slugs = new Set();
    const slugsOcasion = new Set(OCASIONES.map((ocasion) => ocasion.slug));
    const hoy = new Date(new Date().toISOString().slice(0, 10) + 'T00:00:00');

    for (const r of registros) {
        const donde = `línea ${r._linea} (${r.slug || 'sin slug'})`;
        if (!r.slug) errores.push(`${donde}: falta el slug`);
        else if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(r.slug)) errores.push(`${donde}: el slug sólo admite minúsculas, números y guiones`);
        else if (slugs.has(r.slug)) errores.push(`${donde}: slug repetido`);
        slugs.add(r.slug);

        r.estado = (r.estado || 'idea').toLowerCase();
        if (!ESTADOS.includes(r.estado)) errores.push(`${donde}: estado "${r.estado}" no es uno de ${ESTADOS.join(' / ')}`);

        r._ocasiones = (r.ocasiones || '').split('|').map((valor) => valor.trim()).filter(Boolean);
        for (const ocasion of r._ocasiones) {
            if (!slugsOcasion.has(ocasion)) errores.push(`${donde}: ocasión "${ocasion}" no existe (ver data/ocasiones.js)`);
        }

        r._precio = aNumero(r.precio_aprox);
        if (r.estado === 'publicado') {
            if (!Number.isFinite(r._precio) || r._precio <= 0) errores.push(`${donde}: precio_aprox inválido`);
            if (!r.titulo) errores.push(`${donde}: falta el título`);
            if (!r.link_afiliado) avisos.push(`${donde}: publicado SIN link de afiliado (se muestra "Link próximamente")`);
            else if (!/^https:\/\//.test(r.link_afiliado)) errores.push(`${donde}: el link de afiliado debe empezar con https://`);
            if (!r.imagen) avisos.push(`${donde}: sin imagen (se muestra el emoji)`);
            if (r._ocasiones.length === 0) avisos.push(`${donde}: sin ocasión (sólo aparece en "Todos")`);
            const dias = diasDesde(r.revisado, hoy);
            if (dias > DIAS_REVISION) {
                avisos.push(`${donde}: precio sin revisar ${dias === Infinity ? '(sin fecha)' : `hace ${dias} días`}`);
            }
        }
    }

    const publicados = registros
        .filter((r) => r.estado === 'publicado')
        .map((r) => ({
            slug: r.slug,
            titulo: r.titulo,
            descripcion: r.descripcion || '',
            ocasiones: r._ocasiones,
            precio: r._precio,
            precioTexto: formatoPesos.format(r._precio).replace(/\s/g, ''),
            presupuesto: presupuestoDe(r._precio),
            emoji: r.emoji || '🎁',
            imagen: r.imagen || '',
            link: r.link_afiliado || '',
            full: siNo(r.full),
            envioGratis: siNo(r.envio_gratis),
            industriaNacional: siNo(r.industria_nacional),
            cuotas: r.cuotas || '',
            rating: r.rating ? aNumero(r.rating) : null,
            destacado: siNo(r.destacado),
            revisado: r.revisado || '',
            revisadoTexto: r.revisado ? r.revisado.slice(8, 10) + '/' + r.revisado.slice(5, 7) : '',
        }))
        .sort((a, b) => Number(b.destacado) - Number(a.destacado) || a.precio - b.precio);

    if (errores.length > 0) {
        console.error('\n[datos] ❌ Errores en la planilla (no se generó el catálogo):');
        for (const error of errores) console.error(`  · ${error}`);
        process.exit(1);
    }

    const etiquetaFuente = USA_JSON ? (JSON_ARG ?? 'data/tienda.json') : (CSV_ARG ?? 'data/productos.csv');
    writeFileSync(SALIDA, [
        `/* ⚠️ ARCHIVO GENERADO por scripts/datos.mjs desde ${etiquetaFuente} — no editar a mano. */`,
        `export const GENERADO = ${JSON.stringify(new Date().toISOString().slice(0, 10))};`,
        `export const CATALOGO = ${JSON.stringify(publicados, null, 4)};`,
        '',
    ].join('\n'), 'utf8');

    /* ── Registro de slugs y redirecciones ───────────────────────── */
    const hoyIso = new Date().toISOString().slice(0, 10);
    const registroPrevio = existsSync(SLUGS_PATH) ? JSON.parse(readFileSync(SLUGS_PATH, 'utf8')).slugs : {};
    const slugsInfo = actualizarSlugs(registroPrevio, publicados, hoyIso);
    writeFileSync(SLUGS_PATH, JSON.stringify({ version: 1, slugs: slugsInfo.registro }, null, 4) + '\n', 'utf8');
    writeFileSync(REDIRECTS_PATH, textoRedirects(slugsInfo.redirecciones), 'utf8');
    for (const aviso of slugsInfo.avisos) avisos.push(aviso);

    /* ── Reporte ─────────────────────────────────────────────────── */
    const porEstado = Object.fromEntries(ESTADOS.map((estado) => [estado, 0]));
    for (const r of registros) porEstado[r.estado] = (porEstado[r.estado] ?? 0) + 1;

    console.log(`\n[datos] ✅ ${publicados.length} productos publicados → data/catalogo.js`);
    console.log(`[datos] Por estado: ${ESTADOS.map((estado) => `${estado} ${porEstado[estado]}`).join(' · ')}`);

    const porOcasion = OCASIONES.map((ocasion) => `${ocasion.emoji} ${publicados.filter((p) => p.ocasiones.includes(ocasion.slug)).length}`);
    console.log(`[datos] Por ocasión: ${porOcasion.join('  ')}`);

    const conComision = registros
        .filter((r) => r.estado === 'publicado' && Number.isFinite(r._precio) && r.comision_pct)
        .map((r) => ({ slug: r.slug, ganancia: Math.round(r._precio * aNumero(r.comision_pct) / 100) }))
        .sort((a, b) => b.ganancia - a.ganancia);
    if (conComision.length > 0) {
        console.log('[datos] Comisión estimada por venta (top 5):');
        for (const fila of conComision.slice(0, 5)) console.log(`  · ${fila.slug}: ${formatoPesos.format(fila.ganancia)}`);
    }

    if (avisos.length > 0) {
        console.log(`\n[datos] ⚠️  Pendientes (${avisos.length}):`);
        for (const aviso of avisos) console.log(`  · ${aviso}`);
    }
    console.log('');
}

main();
