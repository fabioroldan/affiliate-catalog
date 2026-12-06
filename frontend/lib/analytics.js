/**
 * Medición liviana con Google Analytics 4 / Google Tag (`VITE_GA_ID=G-...` o `GTM-...`).
 *
 * - Solo se activa en navegador real fuera de `localhost`/`jsdom` y cuando `VITE_GA_ID` tiene formato válido.
 * - Reutiliza el `<script>` y `window.gtag` ya inyectados en el `<head>` prerenderizado (si existen) sin duplicarlos.
 * - Mide cambios de ruta (`page_view`) tras `lib/titulo.js` y clics salientes (`clic_mercadolibre`).
 */

import { addViewReadyHook } from 'omni-engine/framework/compiler/mounting.js';

const GA_ID = String(import.meta.env?.VITE_GA_ID ?? '').trim();

let inicializado = false;
let ultimaRuta = '';

function puedeMedir() {
    if (typeof window === 'undefined' || typeof document === 'undefined') return false;
    if (typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent ?? '')) return false;
    const host = typeof location !== 'undefined' ? location.hostname : '';
    if (!host || host === 'localhost' || host === '127.0.0.1') return false;
    return /^(G|GTM)-[A-Z0-9]+$/i.test(GA_ID);
}

export function eventoAnalytics(nombre, params = {}) {
    if (!inicializado || typeof window === 'undefined' || typeof window.gtag !== 'function') return;
    try {
        window.gtag('event', nombre, params);
    } catch {
        // analítica nunca debe romper la navegación
    }
}

function registrarVistaActual() {
    if (typeof location === 'undefined' || typeof document === 'undefined') return;
    const path = `${location.pathname}${location.search}`;
    if (path === ultimaRuta) return;
    ultimaRuta = path;
    eventoAnalytics('page_view', {
        page_path: path,
        page_title: document.title,
        page_location: location.href,
    });
}

export function iniciarAnalytics() {
    if (inicializado || !puedeMedir()) return;
    inicializado = true;

    const esGtm = GA_ID.toUpperCase().startsWith('GTM-');
    window.dataLayer = window.dataLayer || [];
    if (typeof window.gtag !== 'function') {
        window.gtag = function gtag() {
            window.dataLayer.push(arguments);
        };
        window.gtag('js', new Date());
        if (!esGtm) {
            window.gtag('config', GA_ID, { send_page_view: false });
        }
    }

    if (!document.querySelector('script[src*="googletagmanager.com/"]')) {
        const script = document.createElement('script');
        script.async = true;
        script.src = esGtm
            ? `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(GA_ID)}`
            : `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_ID)}`;
        document.head.appendChild(script);
    }

    addViewReadyHook(() => {
        queueMicrotask(registrarVistaActual);
    });

    document.addEventListener('click', (event) => {
        const link = event.target?.closest?.('a[rel~="sponsored"]');
        if (!link) return;
        const slug = link.dataset?.slug || '';
        const titulo = link.dataset?.titulo || '';
        const precio = Number(link.dataset?.precio) || 0;
        const origen = link.dataset?.origen || 'tienda';
        eventoAnalytics('clic_mercadolibre', {
            item_id: slug,
            item_name: titulo,
            value: precio,
            currency: 'ARS',
            origen,
            link_url: link.href || '',
        });
    });

    queueMicrotask(registrarVistaActual);
}
