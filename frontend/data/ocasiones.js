/**
 * Ocasiones de compra ("por dolor", no por rubro) y rangos de presupuesto.
 *
 * Lo importan el cliente, el prerender y `scripts/datos.mjs`. El `slug` es el que va en la columna `ocasiones` de la
 * planilla (separados por `|`) y en la URL (`/ocasion/amigo-invisible`).
 *
 * `imagen`: el ícono 3D de la ocasión (es una ilustración a color, no un ícono SVG: va en `public/img/` (`<nombre>-icon.png`),
 * cuadrado, 64×64 px o más con transparencia). Mientras sea `null` se muestra el `emoji`.
 */

export const OCASIONES = [
    { slug: 'amigo-invisible', emoji: '🎁', imagen: '/img/gift-icon.png', nombre: 'Amigo invisible', bajada: 'Gastás poco y quedás como un rey.' },
    { slug: 'reyes', emoji: '👑', imagen: '/img/crown-icon.png', nombre: 'Cartita de Reyes', bajada: 'Juguetes virales que no fallan.' },
    { slug: 'verano', emoji: '🏖️', imagen: '/img/beach-icon.png', nombre: 'Verano y pileta', bajada: 'Diversión asegurada para enero.' },
    { slug: 'parrillero', emoji: '🥩', imagen: '/img/steak-icon.png', nombre: 'Para el parrillero', bajada: 'Para el que prende el fuego y el que trae la birra.' },
    { slug: 'parece-caro', emoji: '✨', imagen: '/img/stars-icon.png', nombre: 'Parece caro', bajada: 'Pero vale dos mangos.' },
];

/** Rangos de presupuesto, en orden. `hasta` en pesos; `null` = sin tope. */
export const PRESUPUESTOS = [
    { slug: 'hasta-15000', nombre: 'Hasta $15.000', hasta: 15000 },
    { slug: 'hasta-30000', nombre: 'Hasta $30.000', hasta: 30000 },
    { slug: 'hasta-60000', nombre: 'Hasta $60.000', hasta: 60000 },
    { slug: 'mas-60000', nombre: 'Más de $60.000', hasta: null },
];

/**
 * @param {string} slug
 * @returns {object|null}
 */
export function ocasionPorSlug(slug) {
    return OCASIONES.find((ocasion) => ocasion.slug === slug) ?? null;
}
