/**
 * Registro no bloqueante de analítica en la API / SQLite del backend (`/api/busquedas` y `/api/favoritos`).
 * En dev Vite redirige `/api` a `http://127.0.0.1:5174`. En producción estática puede configurarse `VITE_API_URL`.
 */
let timer = null;
let ultimoEnviado = '';

function normalizarTexto(texto) {
    return String(texto ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

function endpointApi(ruta) {
    const base = String(import.meta.env?.VITE_API_URL ?? '').trim().replace(/\/+$/, '');
    if (base) return `${base}${ruta}`;
    const host = typeof location !== 'undefined' ? location.hostname : '';
    if (import.meta.env?.DEV || host === 'localhost' || host === '127.0.0.1') return ruta;
    return '';
}

function entornoNavegadorOk() {
    if (typeof window === 'undefined' || typeof fetch !== 'function') return false;
    if (typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent ?? '')) return false;
    return true;
}

function postSilencioso(ruta, payload) {
    if (!entornoNavegadorOk()) return;
    const url = endpointApi(ruta);
    if (!url) return;
    fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        keepalive: true,
    }).catch(() => {});
}

export function enviarLogBusqueda(termino, resultados, ocasion = '') {
    const limpio = String(termino ?? '').trim();
    if (!entornoNavegadorOk() || limpio.length < 2) return;
    const clave = `${normalizarTexto(limpio)}|${ocasion}`;
    if (clave === ultimoEnviado) return;
    ultimoEnviado = clave;

    clearTimeout(timer);
    postSilencioso('/api/busquedas', {
        termino: limpio,
        resultados: Number(resultados) || 0,
        ocasion: String(ocasion ?? ''),
    });
}

export function programarLogBusqueda(termino, resultados, ocasion = '') {
    clearTimeout(timer);
    const limpio = String(termino ?? '').trim();
    if (!entornoNavegadorOk() || limpio.length < 2) return;
    timer = setTimeout(() => enviarLogBusqueda(limpio, resultados, ocasion), 900);
}

export function enviarLogFavorito(slug, titulo = '', accion = 'agregar') {
    const slugLimpio = String(slug ?? '').trim();
    if (!slugLimpio) return;
    if (accion !== 'agregar' && accion !== 'quitar') return;
    postSilencioso('/api/favoritos', {
        slug: slugLimpio,
        titulo: String(titulo ?? '').trim() || slugLimpio,
        accion,
    });
}
