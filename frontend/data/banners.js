/**
 * Diapositivas del carrusel de la portada (estilo Mercado Libre: imágenes puras, sin HTML adentro).
 *
 * Cada banner tiene dos imágenes WebP en `public/img/`:
 *   · `desktop`: 1600×520 (se muestra desde `48rem` en adelante).
 *   · `mobile`: 800×560 (se muestra en pantallas angostas).
 *   · `alt`: texto accesible con el mensaje completo del banner.
 *   · `href`: destino al tocar el banner (`null` si el banner no es un link).
 */
export const BANNERS = [
    {
        id: 'don-noel',
        desktop: '/img/banner-don-noel-desktop.webp',
        mobile: '/img/banner-don-noel-mobile.webp',
        alt: 'Los regalos que no fallan, elegidos por Don Noel. En Mercado Libre, con envío FULL.',
        href: null,
    },
    {
        id: 'reyes',
        desktop: '/img/banner-reyes-desktop.webp',
        mobile: '/img/banner-reyes-mobile.webp',
        alt: 'La cartita de Reyes, resuelta. Ver la cartita.',
        href: '/ocasion/reyes',
    },
    {
        id: 'verano',
        desktop: '/img/banner-verano-desktop.webp',
        mobile: '/img/banner-verano-mobile.webp',
        alt: 'Verano y pileta, para toda la familia. Ver ideas de verano.',
        href: '/ocasion/verano',
    },
];
