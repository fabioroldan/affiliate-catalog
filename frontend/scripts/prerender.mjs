#!/usr/bin/env node
/**
 * Prerender de la tienda: un HTML por ruta, con el contenido ya pintado y la metadata (título, descripción, Open
 * Graph) en el `<head>`. Corre DESPUÉS de `vite build`.
 *
 *     node scripts/prerender.mjs [--base-url https://midominio.com]   (o variable de entorno SITE_URL)
 *
 * Por qué no `omni static`:
 *   1. `collectStaticPaths()` salta las rutas con `:param`, y acá las importantes son `/p/:slug` y `/ocasion/:slug`.
 *   2. El handler escribe la página suelta en `<body>`; el Router del cliente necesita `#page-outlet` y el shell
 *      (cabecera, pie con el aviso de afiliación, CSS y JS con hash). Acá se usa el MISMO `createHandler()` del SSR
 *      y su HTML se inyecta en el `dist/index.html` que dejó Vite.
 *
 * Con `--base-url` además emite `canonical`, `og:url`, `sitemap.xml` y `robots.txt` (necesitan URL absoluta).
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHandler } from 'omni-engine/framework/server/handler.js';
import { routesTree } from '../routes.js';
import { CATALOGO } from '../data/catalogo.js';
import { OCASIONES, ocasionPorSlug } from '../data/ocasiones.js';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(RAIZ, 'dist');
const args = process.argv.slice(2);
const baseArg = args.indexOf('--base-url') === -1 ? '' : args[args.indexOf('--base-url') + 1];
const BASE_URL = String(baseArg || process.env.SITE_URL || '').replace(/\/+$/, '');

function leerEnvOpcional(nombre) {
    if (process.env[nombre]) return String(process.env[nombre]).trim();
    for (const archivo of ['.env.production.local', '.env.production', '.env.local', '.env']) {
        const ruta = join(RAIZ, archivo);
        if (!existsSync(ruta)) continue;
        for (const linea of readFileSync(ruta, 'utf8').split(/\r?\n/)) {
            const match = linea.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
            if (match && match[1] === nombre) {
                return match[2].replace(/^['"]|['"]$/g, '').trim();
            }
        }
    }
    return '';
}

const GOOGLE_SITE_VERIFICATION = leerEnvOpcional('GOOGLE_SITE_VERIFICATION');
const GA_ID = leerEnvOpcional('VITE_GA_ID');

function tagsAnalytics() {
    if (!BASE_URL || !/^(G|GTM)-[A-Z0-9]+$/i.test(GA_ID)) return [];
    const idSeguro = escapar(GA_ID);
    const esGtm = GA_ID.toUpperCase().startsWith('GTM-');
    if (esGtm) {
        return [
            `<script async src="https://www.googletagmanager.com/gtm.js?id=${idSeguro}"></script>`,
            '<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag(\'js\',new Date());</script>',
        ];
    }
    return [
        `<script async src="https://www.googletagmanager.com/gtag/js?id=${idSeguro}"></script>`,
        `<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${idSeguro}',{send_page_view:false});</script>`,
    ];
}

function datosEstructuradosDe(ruta) {
    if (!BASE_URL || ruta === RUTA_404) return null;
    if (ruta === '/') {
        return {
            '@context': 'https://schema.org',
            '@graph': [
                {
                    '@type': 'Organization',
                    name: 'Don Noel',
                    url: `${BASE_URL}/`,
                    logo: `${BASE_URL}/img/logo.webp`,
                    sameAs: [
                        'https://www.tiktok.com/@soydonnoel',
                        'https://www.instagram.com/soydonnoel/',
                        'https://www.facebook.com/soydonnoel',
                        'https://www.youtube.com/@soydonnoel',
                        'https://x.com/soydonnoel',
                        'https://www.threads.com/@soydonnoel',
                    ],
                },
                {
                    '@type': 'WebSite',
                    name: 'La Tienda de Don Noel',
                    url: `${BASE_URL}/`,
                    inLanguage: 'es-AR',
                },
            ],
        };
    }
    if (ruta.startsWith('/p/')) {
        const slug = ruta.slice(3);
        const prod = CATALOGO.find((p) => p.slug === slug);
        if (!prod) return null;
        const url = `${BASE_URL}${ruta}`;
        const imagen = prod.imagen ? `${BASE_URL}${prod.imagen}` : `${BASE_URL}/img/banner-don-noel-desktop.webp`;
        return {
            '@context': 'https://schema.org',
            '@graph': [
                {
                    '@type': 'Product',
                    name: prod.titulo,
                    description: prod.descripcion,
                    image: imagen,
                    url,
                    offers: {
                        '@type': 'Offer',
                        priceCurrency: 'ARS',
                        price: Number(prod.precio) || 0,
                        availability: 'https://schema.org/InStock',
                        url: prod.link || url,
                    },
                },
                {
                    '@type': 'BreadcrumbList',
                    itemListElement: [
                        { '@type': 'ListItem', position: 1, name: 'Inicio', item: `${BASE_URL}/` },
                        { '@type': 'ListItem', position: 2, name: prod.titulo, item: url },
                    ],
                },
            ],
        };
    }
    if (ruta.startsWith('/ocasion/')) {
        const slug = ruta.slice(9);
        const ocasion = ocasionPorSlug(slug);
        if (!ocasion) return null;
        const url = `${BASE_URL}${ruta}`;
        return {
            '@context': 'https://schema.org',
            '@graph': [
                {
                    '@type': 'CollectionPage',
                    name: `${ocasion.nombre} — Don Noel`,
                    description: ocasion.bajada,
                    url,
                    inLanguage: 'es-AR',
                },
                {
                    '@type': 'BreadcrumbList',
                    itemListElement: [
                        { '@type': 'ListItem', position: 1, name: 'Inicio', item: `${BASE_URL}/` },
                        { '@type': 'ListItem', position: 2, name: ocasion.nombre, item: url },
                    ],
                },
            ],
        };
    }
    return null;
}

const RUTA_404 = '/__404';
const escapar = (texto) => String(texto).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** `/` → dist/index.html · `/p/x` → dist/p/x/index.html · 404 → dist/404.html */
function archivoDe(ruta) {
    if (ruta === RUTA_404) return join(DIST, '404.html');
    if (ruta === '/') return join(DIST, 'index.html');
    return join(DIST, ...ruta.split('/').filter(Boolean), 'index.html');
}

/**
 * Parte el documento del SSR en lo que el shell necesita: título, etiquetas del `<head>` y cuerpo.
 * @param {string} documento
 */
function partesDe(documento) {
    const titulo = /<title>([\s\S]*?)<\/title>/i.exec(documento)?.[1] ?? '';
    const head = /<head>([\s\S]*?)<\/head>/i.exec(documento)?.[1] ?? '';
    const etiquetas = head.split('\n')
        .map((linea) => linea.trim())
        .filter((linea) => linea && !/charset=|name="viewport"|<title>/i.test(linea));
    const cuerpo = (/<body>([\s\S]*?)<\/body>/i.exec(documento)?.[1] ?? '')
        .replace(/<script\b[\s\S]*?<\/script>/gi, '')
        .trim();
    return { titulo, etiquetas, cuerpo };
}

async function main() {
    let shell;
    try {
        shell = readFileSync(join(DIST, 'index.html'), 'utf8');
    } catch {
        console.error('[prerender] falta dist/index.html: corré `vite build` primero.');
        process.exit(1);
    }
    if (!shell.includes('<!--omni:head-->') || !/<main id="page-outlet"[^>]*>[\s\S]*?<\/main>/.test(shell)) {
        console.error('[prerender] el shell no tiene <!--omni:head--> o <main id="page-outlet">.');
        process.exit(1);
    }

    const handler = createHandler({ routes: routesTree, lang: 'es-AR' });
    const rutas = [
        '/',
        ...OCASIONES.map((ocasion) => `/ocasion/${ocasion.slug}`),
        ...CATALOGO.map((producto) => `/p/${producto.slug}`),
    ];

    let errores = 0;
    for (const ruta of [...rutas, RUTA_404]) {
        const respuesta = await handler(new Request(`http://localhost${ruta}`));
        const documento = await respuesta.text();
        if (!respuesta.ok) {
            console.error(`[prerender] ❌ ${ruta} → HTTP ${respuesta.status}`);
            errores++;
            continue;
        }
        const { titulo, etiquetas, cuerpo } = partesDe(documento);
        if (BASE_URL && ruta !== RUTA_404) {
            for (let i = 0; i < etiquetas.length; i++) {
                if (/(property="og:image"|name="twitter:image")/i.test(etiquetas[i])) {
                    etiquetas[i] = etiquetas[i].replace(/content="\/([^"]*)"/i, (_, p) => `content="${escapar(`${BASE_URL}/${p}`)}"`);
                }
            }
            if (!etiquetas.some((tag) => /property="og:image"/i.test(tag))) {
                const imgDefault = escapar(`${BASE_URL}/img/banner-don-noel-desktop.webp`);
                etiquetas.push(
                    `<meta property="og:image" content="${imgDefault}">`,
                    '<meta name="twitter:card" content="summary_large_image">',
                    `<meta name="twitter:image" content="${imgDefault}">`,
                );
            }
            const url = `${BASE_URL}${ruta === '/' ? '/' : ruta}`;
            etiquetas.push(`<link rel="canonical" href="${escapar(url)}">`, `<meta property="og:url" content="${escapar(url)}">`);
        }
        etiquetas.push('<meta property="og:site_name" content="La Tienda de Don Noel">', '<meta property="og:locale" content="es_AR">');
        etiquetas.push(...tagsAnalytics());
        if (GOOGLE_SITE_VERIFICATION && ruta !== RUTA_404) {
            etiquetas.push(`<meta name="google-site-verification" content="${escapar(GOOGLE_SITE_VERIFICATION)}">`);
        }
        const jsonLd = datosEstructuradosDe(ruta);
        if (jsonLd) {
            etiquetas.push(`<script type="application/ld+json">${JSON.stringify(jsonLd).replace(/</g, '\\u003c')}</script>`);
        }

        /* Reemplazos con FUNCIÓN: con un string, un precio como "$27.000" se leería como el patrón `$2`. */
        const html = shell
            .replace(/<title>[\s\S]*?<\/title>/i, () => `<title>${titulo}</title>`)
            .replace('<!--omni:head-->', () => etiquetas.join('\n    '))
            /* Lo que haya en el outlet (el esqueleto de carga de `index.html`) se reemplaza por la página. */
            .replace(/(<main id="page-outlet"[^>]*>)[\s\S]*?(<\/main>)/, (_, abre, cierra) => `${abre}\n${cuerpo}\n${cierra}`);

        const archivo = archivoDe(ruta);
        mkdirSync(dirname(archivo), { recursive: true });
        writeFileSync(archivo, html, 'utf8');
    }

    if (BASE_URL) {
        const hoy = new Date().toISOString().slice(0, 10);
        const urls = rutas.map((ruta) => `  <url><loc>${escapar(BASE_URL + ruta)}</loc><lastmod>${hoy}</lastmod></url>`);
        writeFileSync(join(DIST, 'sitemap.xml'),
            `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`);
        writeFileSync(join(DIST, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${BASE_URL}/sitemap.xml\n`);
    }

    console.log(`[prerender] ${rutas.length + 1 - errores} páginas en dist/ (${rutas.length} rutas + 404.html)`
        + (BASE_URL ? ' + sitemap.xml + robots.txt' : ' · sin --base-url: no se generan canonical ni sitemap'));
    if (errores > 0) process.exit(1);
}

main();
