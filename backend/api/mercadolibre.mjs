import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { RAIZ_BACKEND, hoyISO } from './repositorio.mjs';

const ENV_FILE = resolve(RAIZ_BACKEND, '.env');

function leerEnvLocal() {
    const vars = {};
    if (!existsSync(ENV_FILE)) return vars;
    const texto = readFileSync(ENV_FILE, 'utf8');
    for (const linea of texto.split(/\r?\n/)) {
        const limpia = linea.trim();
        if (!limpia || limpia.startsWith('#')) continue;
        const eq = limpia.indexOf('=');
        if (eq === -1) continue;
        const clave = limpia.slice(0, eq).trim();
        let valor = limpia.slice(eq + 1).trim();
        if ((valor.startsWith('"') && valor.endsWith('"')) || (valor.startsWith("'") && valor.endsWith("'"))) {
            valor = valor.slice(1, -1);
        }
        vars[clave] = valor;
    }
    return vars;
}

function leerConfigMl() {
    const fileEnv = leerEnvLocal();
    const get = (k) => String(process.env[k] ?? fileEnv[k] ?? '').trim();
    return {
        accessToken: get('ML_ACCESS_TOKEN'),
        clientId: get('ML_CLIENT_ID'),
        clientSecret: get('ML_CLIENT_SECRET'),
        refreshToken: get('ML_REFRESH_TOKEN'),
    };
}

let tokenCache = { token: '', expiraEn: 0 };

export function estadoCredencialesMl() {
    const cfg = leerConfigMl();
    const tieneRefresh = Boolean(cfg.clientId && cfg.clientSecret && cfg.refreshToken);
    const configurado = Boolean(cfg.accessToken || tieneRefresh);
    const faltantes = [];
    if (!configurado) {
        faltantes.push('ML_ACCESS_TOKEN (o ML_CLIENT_ID + ML_CLIENT_SECRET + ML_REFRESH_TOKEN)');
    }
    return { configurado, tieneRefresh, faltantes };
}

export async function obtenerTokenMl() {
    const cfg = leerConfigMl();
    const ahora = Date.now();
    if (tokenCache.token && tokenCache.expiraEn > ahora + 60_000) {
        return tokenCache.token;
    }
    if (cfg.clientId && cfg.clientSecret && cfg.refreshToken) {
        const body = new URLSearchParams({
            grant_type: 'refresh_token',
            client_id: cfg.clientId,
            client_secret: cfg.clientSecret,
            refresh_token: cfg.refreshToken,
        });
        const res = await fetch('https://api.mercadolibre.com/oauth/token', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body,
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.access_token) {
            throw new Error(data.message ?? 'No se pudo renovar el token OAuth de Mercado Libre.');
        }
        tokenCache = {
            token: data.access_token,
            expiraEn: ahora + Number(data.expires_in ?? 21600) * 1000,
        };
        return tokenCache.token;
    }
    if (cfg.accessToken) return cfg.accessToken;
    throw Object.assign(new Error('Faltan credenciales de Mercado Libre en tienda/backend/.env.'), { status: 400 });
}

function slugSimple(texto) {
    return String(texto ?? '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 64);
}

async function fetchJsonMl(url, token) {
    const res = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
        throw Object.assign(
            new Error(data.message ?? `Error de Mercado Libre API (${res.status})`),
            { status: res.status },
        );
    }
    return data;
}

/**
 * Busca candidatos en Mercado Libre Argentina filtrando FULL, vendedor sólido, stock, no-supermercado y calificación.
 */
export async function buscarCandidatosMl({
    q,
    limit = 30,
    soloFull = true,
    soloLider = true,
    minStock = 10,
    minRating = 4.5,
    minOpiniones = 5,
    excluirSupermercado = true,
} = {}) {
    const consulta = String(q ?? '').trim();
    if (!consulta) throw Object.assign(new Error('Indicá una búsqueda para consultar Mercado Libre.'), { status: 400 });

    const token = await obtenerTokenMl();
    const url = new URL('https://api.mercadolibre.com/sites/MLA/search');
    url.searchParams.set('q', consulta);
    url.searchParams.set('limit', String(Math.min(50, Math.max(10, Number(limit) || 30))));
    if (soloFull) url.searchParams.set('shipping', 'fulfillment');

    const busqueda = await fetchJsonMl(url.toString(), token);
    const items = Array.isArray(busqueda.results) ? busqueda.results : [];

    const prefiltrados = items.filter((item) => {
        if (excluirSupermercado) {
            const tags = item.tags ?? [];
            if (tags.includes('supermarket') || String(item.domain_id ?? '').includes('SUPERMARKET')) {
                return false;
            }
        }
        if (soloFull && item.shipping?.logistic_type !== 'fulfillment') return false;
        if (Number(item.available_quantity ?? 0) < Number(minStock)) return false;

        if (soloLider) {
            const rep = item.seller?.seller_reputation;
            const nivelVerde = rep?.level_id === '5_green';
            const lider = rep?.power_seller_status === 'platinum' || rep?.power_seller_status === 'gold';
            const tiendaOficial = Boolean(item.official_store_id);
            if (!tiendaOficial && !(nivelVerde && lider)) return false;
        }
        return true;
    }).slice(0, 12);

    const evaluados = await Promise.all(prefiltrados.map(async (item) => {
        let rating = null;
        let opiniones = null;
        try {
            const rev = await fetchJsonMl(`https://api.mercadolibre.com/reviews/item/${encodeURIComponent(item.id)}`, token);
            if (typeof rev.rating_average === 'number') rating = Math.round(rev.rating_average * 10) / 10;
            if (typeof rev.paging?.total === 'number') opiniones = rev.paging.total;
        } catch {
            // Algunos ítems no tienen endpoint de reviews accesible; quedan sin calificación.
        }

        const rep = item.seller?.seller_reputation;
        const lider = item.official_store_id
            ? `Tienda Oficial (${item.official_store_name ?? 'Verificada'})`
            : [item.seller?.nickname, rep?.power_seller_status].filter(Boolean).join(' · ');

        const cuotas = item.installments?.quantity && item.installments?.rate === 0
            ? `${item.installments.quantity} cuotas sin interés`
            : '';

        return {
            slug: slugSimple(item.title),
            estado: 'link-pendiente',
            titulo: item.title ?? '',
            descripcion: '',
            ocasiones: [],
            precio_aprox: Math.round(Number(item.price ?? 0)),
            emoji: '🎁',
            imagen: String(item.thumbnail ?? '').replace(/^http:\/\//, 'https://').replace(/-I\.jpg$/, '-O.jpg'),
            link_afiliado: '',
            permalink: item.permalink ?? '',
            full: item.shipping?.logistic_type === 'fulfillment',
            envio_gratis: Boolean(item.shipping?.free_shipping),
            industria_nacional: false,
            cuotas,
            rating,
            opiniones,
            destacado: false,
            ml_id: item.id ?? '',
            vendedor: lider,
            stock: Number(item.available_quantity ?? 0),
            revisado: hoyISO(),
        };
    }));

    return evaluados.filter((c) => {
        if (Number(minRating) > 0 && c.rating !== null && c.rating < Number(minRating)) return false;
        if (Number(minOpiniones) > 0 && c.opiniones !== null && c.opiniones < Number(minOpiniones)) return false;
        return true;
    });
}
