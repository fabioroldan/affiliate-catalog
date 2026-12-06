/**
 * Medición liviana con Google Analytics 4 (`VITE_GA_ID=G-XXXXXXXXXX`).
 *
 * - Solo se activa en navegador real fuera de `localhost`/`jsdom` y cuando `VITE_GA_ID` tiene formato `G-...`.
 * - Mide vistas al cambiar de ruta (`page_view`) después de que `lib/titulo.js` actualiza `document.title`,
 *   y clics salientes en enlaces de afiliado (`rel~="sponsored"`) como evento `clic_mercadolibre`.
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
    return /^G-[A-Z0-9]+$/i.test(GA_ID);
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

    window.dataLayer = window.dataLayer || [];
    window.gtag = function gtag() {
        window.dataLayer.push(arguments);
    };
    window.gtag('js', new Date());
    window.gtag('config', GA_ID, { send_page_view: false });

    const script = document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_ID)}`;
    document.head.appendChild(script);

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
