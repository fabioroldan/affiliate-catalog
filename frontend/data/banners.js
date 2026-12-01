/**
 * Diapositivas del carrusel de la portada.
 *
 * Imágenes (en `public/img/`, ver README → "Tema e imágenes"):
 *   · `fondo`: el fondo del banner, ocupa todo el marco (se recorta con `object-fit: cover`, anclado a la derecha).
 *   · `personajes`: PNG/WebP con TRANSPARENCIA, anclado abajo a la derecha; es más alto que el banner, así que la
 *     cabeza "se sale del marco". Mientras no exista, dejá `null` (el fondo provisorio ya trae a Don Noel pintado).
 *   · `emoji`: lo que se muestra a la derecha cuando no hay `personajes`.
 *   · `tono`: color del banner cuando no tiene `fondo`, como utilidad del framework (`bg-<tono>`).
 *
 * `href` null = el banner no es un link (el principal).
 */
export const BANNERS = [
    {
        id: 'don-noel',
        titulo: 'Los regalos que no fallan,',
        acento: 'elegidos por Don Noel',
        pastillas: [
            { texto: 'En Mercado Libre', clase: 'bg-accent', icono: 'shopping-bag' },
            { texto: 'Envío FULL', clase: 'bg-info', icono: 'zap' },
        ],
        fondo: '/img/banner-taller.webp',
        personajes: '/img/noel.webp',
        emoji: '',
        tono: 'analog-a_-2',
        href: null,
        cta: '',
    },
    {
        id: 'reyes',
        titulo: 'La cartita de Reyes,',
        acento: 'resuelta',
        pastillas: [],
        fondo: '/img/banner-reyes.jpg',
        personajes: '',
        emoji: '',
        tono: 'analog-far-a_-1',
        href: '/ocasion/reyes',
        cta: 'Ver la cartita',
    },
    {
        id: 'verano',
        titulo: 'Verano y pileta,',
        acento: 'para toda la familia',
        pastillas: [],
        fondo: '',
        personajes: null,
        emoji: '🏖️',
        tono: 'split-a_-1',
        href: '/ocasion/verano',
        cta: 'Ver ideas de verano',
    },
];
