import { exec } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { extname, resolve, sep } from 'node:path';
import { promisify } from 'node:util';
import {
    DATA_FILE,
    FRONTEND_DIR,
    FRONTEND_IMG_DIR,
    FRONTEND_JSON,
    calcularAvisos,
    cargarTienda,
    exportarParaFrontend,
    guardarImagenProducto,
    guardarTienda,
    normalizarProducto,
    validarProducto,
} from './repositorio.mjs';
import { buscarCandidatosMl, estadoCredencialesMl } from './mercadolibre.mjs';
import { BUSQUEDAS_DB, registrarBusqueda, resumenBusquedas, registrarFavorito, resumenFavoritos } from './busquedas-db.mjs';

const execAsync = promisify(exec);

const MIME = {
    '.webp': 'image/webp',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.svg': 'image/svg+xml',
    '.gif': 'image/gif',
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
};

const CORS_HEADERS = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
};

function enviarJson(res, status, data, extraHeaders = {}) {
    const body = JSON.stringify(data, null, 2);
    res.writeHead(status, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
        ...extraHeaders,
    });
    res.end(body);
}

async function leerJsonBody(req, limiteBytes = 12 * 1024 * 1024) {
    const chunks = [];
    let total = 0;
    for await (const chunk of req) {
        total += chunk.length;
        if (total > limiteBytes) throw Object.assign(new Error('Payload demasiado grande.'), { status: 413 });
        chunks.push(chunk);
    }
    const texto = Buffer.concat(chunks).toString('utf8').trim();
    if (!texto) return {};
    try {
        return JSON.parse(texto);
    } catch {
        throw Object.assign(new Error('JSON inválido en el cuerpo de la petición.'), { status: 400 });
    }
}

function servirArchivoSeguro(res, baseDir, relPath) {
    const limpio = decodeURIComponent(relPath).replace(/^\/+/, '');
    const fullPath = resolve(baseDir, limpio);
    const prefijo = baseDir.endsWith(sep) ? baseDir : `${baseDir}${sep}`;
    if (fullPath !== baseDir && !fullPath.startsWith(prefijo)) {
        res.writeHead(403);
        res.end('Forbidden');
        return true;
    }
    if (!existsSync(fullPath)) return false;
    const ext = extname(fullPath).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME[ext] ?? 'application/octet-stream' });
    res.end(readFileSync(fullPath));
    return true;
}

/**
 * Middleware HTTP para Vite dev server o servidor Node standalone.
 * @param {object} [opciones]
 * @param {string} [opciones.dataFile]
 * @param {string} [opciones.frontendJson]
 * @param {string} [opciones.imgDir]
 */
export function crearManejadorApi(opciones = {}) {
    const dataFile = opciones.dataFile ?? DATA_FILE;
    const frontendJson = opciones.frontendJson ?? FRONTEND_JSON;
    const imgDir = opciones.imgDir ?? FRONTEND_IMG_DIR;
    const busquedasDb = opciones.busquedasDb ?? BUSQUEDAS_DB;

    return async function manejarApi(req, res, next) {
        const url = new URL(req.url ?? '/', 'http://localhost');
        const pathname = url.pathname;
        const method = (req.method ?? 'GET').toUpperCase();

        // Imágenes públicas compartidas desde frontend/public/img/
        if (method === 'GET' && pathname.startsWith('/img/')) {
            const servido = servirArchivoSeguro(res, imgDir, pathname.slice('/img/'.length));
            if (servido) return;
            if (next) return next();
            res.writeHead(404);
            res.end('Not found');
            return;
        }

        if (!pathname.startsWith('/api/')) {
            if (next) return next();
            res.writeHead(404);
            res.end('Not found');
            return;
        }

        try {
            // /api/busquedas (CORS abierto para la tienda pública)
            if (pathname === '/api/busquedas') {
                if (method === 'OPTIONS') {
                    res.writeHead(204, CORS_HEADERS);
                    res.end();
                    return;
                }
                if (method === 'GET') {
                    return enviarJson(res, 200, resumenBusquedas(busquedasDb), CORS_HEADERS);
                }
                if (method === 'POST') {
                    const body = await leerJsonBody(req, 16 * 1024);
                    const resDb = registrarBusqueda(body, busquedasDb);
                    return enviarJson(res, resDb.ok ? 201 : 200, resDb, CORS_HEADERS);
                }
            }

            // /api/favoritos (CORS abierto para la tienda pública)
            if (pathname === '/api/favoritos') {
                if (method === 'OPTIONS') {
                    res.writeHead(204, CORS_HEADERS);
                    res.end();
                    return;
                }
                if (method === 'GET') {
                    return enviarJson(res, 200, resumenFavoritos(busquedasDb), CORS_HEADERS);
                }
                if (method === 'POST') {
                    const body = await leerJsonBody(req, 16 * 1024);
                    const resDb = registrarFavorito(body, busquedasDb);
                    return enviarJson(res, resDb.ok ? 201 : 400, resDb, CORS_HEADERS);
                }
            }

            // GET /api/tienda
            if (method === 'GET' && pathname === '/api/tienda') {
                const datos = await cargarTienda(dataFile);
                return enviarJson(res, 200, {
                    ...datos,
                    resumen: calcularAvisos(datos),
                });
            }

            // GET /api/ml/estado
            if (method === 'GET' && pathname === '/api/ml/estado') {
                return enviarJson(res, 200, estadoCredencialesMl());
            }

            // GET /api/ml/buscar
            if (method === 'GET' && pathname === '/api/ml/buscar') {
                const q = url.searchParams.get('q') ?? '';
                const resultados = await buscarCandidatosMl({
                    q,
                    soloFull: url.searchParams.get('soloFull') !== 'false',
                    soloLider: url.searchParams.get('soloLider') !== 'false',
                    minStock: Number(url.searchParams.get('minStock') ?? 10),
                    minRating: Number(url.searchParams.get('minRating') ?? 4.5),
                    minOpiniones: Number(url.searchParams.get('minOpiniones') ?? 5),
                });
                return enviarJson(res, 200, { resultados });
            }

            // POST /api/productos
            if (method === 'POST' && pathname === '/api/productos') {
                const body = await leerJsonBody(req);
                const datos = await cargarTienda(dataFile);
                const ocasionesValidas = (datos.ocasiones ?? []).map((o) => o.slug);
                const prod = normalizarProducto(body);
                const errores = validarProducto(prod, datos.productos, ocasionesValidas, null);
                if (errores.length > 0) return enviarJson(res, 400, { error: errores[0], errores });

                datos.productos.push(prod);
                const guardado = guardarTienda(datos, dataFile);
                return enviarJson(res, 201, {
                    producto: prod,
                    resumen: calcularAvisos(guardado),
                });
            }

            // POST /api/productos/:slug/imagen
            const matchImg = /^\/api\/productos\/([^/]+)\/imagen$/.exec(pathname);
            if (method === 'POST' && matchImg) {
                const slug = decodeURIComponent(matchImg[1]);
                const body = await leerJsonBody(req);
                const resultado = await guardarImagenProducto(slug, body.dataUrl);
                const datos = await cargarTienda(dataFile);
                const existente = datos.productos.find((p) => p.slug === slug);
                if (existente) {
                    existente.imagen = resultado.imagen;
                    guardarTienda(datos, dataFile);
                }
                return enviarJson(res, 200, resultado);
            }

            // PUT /api/productos/:slug
            const matchProd = /^\/api\/productos\/([^/]+)$/.exec(pathname);
            if (method === 'PUT' && matchProd) {
                const slugOriginal = decodeURIComponent(matchProd[1]);
                const body = await leerJsonBody(req);
                const datos = await cargarTienda(dataFile);
                const idx = datos.productos.findIndex((p) => p.slug === slugOriginal);
                if (idx === -1) return enviarJson(res, 404, { error: `No se encontró el producto "${slugOriginal}".` });

                const ocasionesValidas = (datos.ocasiones ?? []).map((o) => o.slug);
                const prod = normalizarProducto({ ...datos.productos[idx], ...body });
                const errores = validarProducto(prod, datos.productos, ocasionesValidas, slugOriginal);
                if (errores.length > 0) return enviarJson(res, 400, { error: errores[0], errores });

                datos.productos[idx] = prod;
                const guardado = guardarTienda(datos, dataFile);
                return enviarJson(res, 200, {
                    producto: prod,
                    resumen: calcularAvisos(guardado),
                });
            }

            // DELETE /api/productos/:slug
            if (method === 'DELETE' && matchProd) {
                const slug = decodeURIComponent(matchProd[1]);
                const datos = await cargarTienda(dataFile);
                const idx = datos.productos.findIndex((p) => p.slug === slug);
                if (idx === -1) return enviarJson(res, 404, { error: `No se encontró el producto "${slug}".` });

                datos.productos.splice(idx, 1);
                const guardado = guardarTienda(datos, dataFile);
                return enviarJson(res, 200, {
                    ok: true,
                    slug,
                    resumen: calcularAvisos(guardado),
                });
            }

            // POST /api/exportar
            if (method === 'POST' && pathname === '/api/exportar') {
                const exportacion = await exportarParaFrontend(dataFile, frontendJson);
                return enviarJson(res, 200, exportacion);
            }

            // POST /api/build-frontend
            if (method === 'POST' && pathname === '/api/build-frontend') {
                const exportacion = await exportarParaFrontend(dataFile, frontendJson);
                try {
                    const { stdout, stderr } = await execAsync('npm run build', {
                        cwd: FRONTEND_DIR,
                        timeout: 120000,
                    });
                    return enviarJson(res, 200, {
                        ok: true,
                        exportacion,
                        salida: [stdout, stderr].filter(Boolean).join('\n').trim(),
                    });
                } catch (err) {
                    return enviarJson(res, 500, {
                        error: 'Falló el build del frontend.',
                        exportacion,
                        salida: [err.stdout, err.stderr, err.message].filter(Boolean).join('\n').trim(),
                    });
                }
            }

            return enviarJson(res, 404, { error: `Endpoint desconocido: ${method} ${pathname}` });
        } catch (err) {
            if (Array.isArray(err.errores)) {
                return enviarJson(res, 400, { error: err.message, errores: err.errores });
            }
            return enviarJson(res, err.status ?? 500, { error: err.message ?? 'Error interno en el servidor.' });
        }
    };
}
