#!/usr/bin/env node
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { sembrarDesdeFrontend } from '../api/repositorio.mjs';
import { crearManejadorApi } from '../api/router.mjs';

const tempDir = mkdtempSync(join(tmpdir(), 'don-noel-admin-test-'));
const tempData = join(tempDir, 'tienda.json');
const tempExport = join(tempDir, 'frontend-tienda.json');
const tempBusquedas = join(tempDir, 'busquedas.sqlite');

await sembrarDesdeFrontend(tempData);

const server = createServer(crearManejadorApi({
    dataFile: tempData,
    frontendJson: tempExport,
    busquedasDb: tempBusquedas,
}));

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const { port } = server.address();
const base = `http://127.0.0.1:${port}`;

async function reqJson(path, options = {}) {
    const res = await fetch(`${base}${path}`, {
        headers: { 'Content-Type': 'application/json', ...(options.headers ?? {}) },
        ...options,
    });
    const data = await res.json();
    return { status: res.status, data };
}

try {
    // 1. GET /api/tienda + /api/ml/estado
    {
        const { status, data } = await reqJson('/api/tienda');
        assert.equal(status, 200);
        assert.equal(data.productos.length, 9);
        assert.equal(data.banners.length, 3);
        assert.equal(data.ocasiones.length, 5);

        const ml = await reqJson('/api/ml/estado');
        assert.equal(ml.status, 200);
        assert.equal(typeof ml.data.configurado, 'boolean');
        assert.ok(Array.isArray(ml.data.faltantes));
        console.log('  ✅ GET /api/tienda y /api/ml/estado responden correctamente');
    }

    // 2. POST /api/productos válido (con industria_nacional, rating bajo, vendedor, opiniones)
    {
        const { status, data } = await reqJson('/api/productos', {
            method: 'POST',
            body: JSON.stringify({
                slug: 'termo-mate-antartico',
                estado: 'publicado',
                titulo: 'Termo mate antártico 1L',
                descripcion: 'Mantiene el agua 24 hs aunque sople viento blanco.',
                ocasiones: ['parrillero', 'parece-caro'],
                precio_aprox: 42000,
                link_afiliado: 'https://mercadolibre.com.ar/termo-mate-antartico',
                full: true,
                industria_nacional: true,
                rating: 4.1,
                opiniones: 84,
                vendedor: 'Tienda Oficial · Platinum',
                comision_pct: 9,
                ml_id: 'MLA999999',
                notas: 'secreto interno',
                revisado: '2026-12-03',
            }),
        });
        assert.equal(status, 201);
        assert.equal(data.producto.slug, 'termo-mate-antartico');
        assert.equal(data.producto.industria_nacional, true);
        assert.equal(data.resumen.total, 10);
        assert.ok(data.resumen.avisos.some((a) => a.slug === 'termo-mate-antartico' && a.tipo === 'rating'));
        console.log('  ✅ POST /api/productos crea producto válido, guarda industria_nacional y alerta rating < 4.3');
    }

    // 3. Validaciones: slug inválido, duplicado, link no-https, precio 0 en publicado
    {
        const badSlug = await reqJson('/api/productos', {
            method: 'POST',
            body: JSON.stringify({ slug: 'Mal Slug!', estado: 'idea', titulo: 'X' }),
        });
        assert.equal(badSlug.status, 400);

        const dupSlug = await reqJson('/api/productos', {
            method: 'POST',
            body: JSON.stringify({ slug: 'termo-mate-antartico', estado: 'idea', titulo: 'Dup' }),
        });
        assert.equal(dupSlug.status, 400);

        const badLink = await reqJson('/api/productos', {
            method: 'POST',
            body: JSON.stringify({
                slug: 'prueba-link',
                estado: 'publicado',
                titulo: 'Prueba',
                precio_aprox: 1000,
                link_afiliado: 'http://inseguro.com',
            }),
        });
        assert.equal(badLink.status, 400);

        const badPrice = await reqJson('/api/productos', {
            method: 'POST',
            body: JSON.stringify({
                slug: 'prueba-precio',
                estado: 'publicado',
                titulo: 'Prueba',
                precio_aprox: 0,
            }),
        });
        assert.equal(badPrice.status, 400);
        console.log('  ✅ POST /api/productos rechaza slug inválido, duplicado, http:// y precio <= 0');
    }

    // 4. PUT /api/productos/:slug (actualiza y renombra slug)
    {
        const { status, data } = await reqJson('/api/productos/termo-mate-antartico', {
            method: 'PUT',
            body: JSON.stringify({
                slug: 'termo-don-noel',
                precio_aprox: 45000,
            }),
        });
        assert.equal(status, 200);
        assert.equal(data.producto.slug, 'termo-don-noel');
        assert.equal(data.producto.precio_aprox, 45000);
        console.log('  ✅ PUT /api/productos/:slug actualiza y permite renombrar slug');
    }

    // 5. POST /api/exportar filtra borradores y quita campos privados
    {
        const { status, data } = await reqJson('/api/exportar', { method: 'POST' });
        assert.equal(status, 200);
        assert.equal(data.publicados, 8);
        assert.equal(data.total, 10);

        const exportado = JSON.parse(readFileSync(tempExport, 'utf8'));
        assert.equal(exportado.productos.length, 8);
        const termo = exportado.productos.find((p) => p.slug === 'termo-don-noel');
        assert.ok(termo);
        assert.equal(termo.industria_nacional, true);
        assert.equal('ml_id' in termo, false);
        assert.equal('comision_pct' in termo, false);
        assert.equal('opiniones' in termo, false);
        assert.equal('vendedor' in termo, false);
        assert.equal('video' in termo, false);
        assert.equal('notas' in termo, false);
        assert.equal('estado' in termo, false);
        assert.equal(exportado.productos.some((p) => p.slug === 'airfryer'), false);
        console.log('  ✅ POST /api/exportar exporta solo publicados y omite campos privados');
    }

    // 6. DELETE /api/productos/:slug
    {
        const { status, data } = await reqJson('/api/productos/termo-don-noel', {
            method: 'DELETE',
        });
        assert.equal(status, 200);
        assert.equal(data.resumen.total, 9);
        console.log('  ✅ DELETE /api/productos/:slug elimina el producto');
    }

    // 7. POST & GET /api/busquedas (SQLite)
    {
        const corto = await reqJson('/api/busquedas', {
            method: 'POST',
            body: JSON.stringify({ termino: 'a', resultados: 5 }),
        });
        assert.equal(corto.data.ok, false);

        const ok1 = await reqJson('/api/busquedas', {
            method: 'POST',
            body: JSON.stringify({ termino: 'Termo Stanley', resultados: 3 }),
        });
        assert.equal(ok1.status, 201);

        const ok2 = await reqJson('/api/busquedas', {
            method: 'POST',
            body: JSON.stringify({ termino: 'auriculares gamer', resultados: 0 }),
        });
        assert.equal(ok2.status, 201);

        const resumen = await reqJson('/api/busquedas');
        assert.equal(resumen.status, 200);
        assert.equal(resumen.data.total, 2);
        assert.equal(resumen.data.sinResultadosTotal, 1);
        assert.equal(resumen.data.sinResultados[0].termino, 'auriculares gamer');
        assert.equal(resumen.data.recientes.length, 2);
        console.log('  ✅ POST y GET /api/busquedas registran y agregan búsquedas en SQLite');

        // 8. Analítica de favoritos (SQLite)
        const favInvalido = await reqJson('/api/favoritos', {
            method: 'POST',
            body: JSON.stringify({ slug: 'Slug Inválido!', accion: 'agregar' }),
        });
        assert.equal(favInvalido.status, 400);

        const fav1 = await reqJson('/api/favoritos', {
            method: 'POST',
            body: JSON.stringify({ slug: 'termo-stanley-mate', titulo: 'Termo Stanley', accion: 'agregar' }),
        });
        assert.equal(fav1.status, 201);
        assert.equal(fav1.data.ok, true);

        const fav2 = await reqJson('/api/favoritos', {
            method: 'POST',
            body: JSON.stringify({ slug: 'auriculares-jbl', titulo: 'Auriculares JBL', accion: 'agregar' }),
        });
        assert.equal(fav2.status, 201);

        const fav3 = await reqJson('/api/favoritos', {
            method: 'POST',
            body: JSON.stringify({ slug: 'termo-stanley-mate', titulo: 'Termo Stanley', accion: 'quitar' }),
        });
        assert.equal(fav3.status, 201);

        const favResumen = await reqJson('/api/favoritos');
        assert.equal(favResumen.status, 200);
        assert.equal(favResumen.data.totalAgregados, 2);
        assert.equal(favResumen.data.totalQuitados, 1);
        assert.equal(favResumen.data.productosUnicos, 2);
        const termoRow = favResumen.data.topFavoritos.find((f) => f.slug === 'termo-stanley-mate');
        assert.equal(termoRow.agregados, 1);
        assert.equal(termoRow.quitados, 1);
        assert.equal(termoRow.neto, 0);
        const jblRow = favResumen.data.topFavoritos.find((f) => f.slug === 'auriculares-jbl');
        assert.equal(jblRow.neto, 1);
        assert.equal(favResumen.data.recientes.length, 3);
        console.log('  ✅ POST y GET /api/favoritos registran y agregan favoritos en SQLite');
    }

    console.log('\n✅ API Admin: 8/8 pruebas ok · 0 fallas\n');
} finally {
    server.close();
    rmSync(tempDir, { recursive: true, force: true });
}
