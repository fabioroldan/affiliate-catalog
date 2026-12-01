import { View } from 'omni-engine/framework/view/View.js';

/**
 * Carrusel genérico: `<ui-carousel label="Destacados" autoplay="7000"> …diapositivas… </ui-carousel>`.
 *
 * Componente de OMNI_ENGINE (una `View` con `<slot>`) que por ahora vive en la tienda, hasta que el motor traiga
 * componentes incluidos. No sabe nada de la tienda: sus estilos (`carousel.css`) están en `@layer components` y usan
 * sólo tokens, así el tema activo lo pinta y lo ajusta como a `.card` o `.btn`.
 *
 * - **Diapositivas:** cada hijo directo que se le pasa (`<slot>`). Puede ser un `@for` del padre.
 * - **Desplazamiento nativo** (`scroll-snap`): se arrastra con el dedo, la rueda o el teclado sin JS; el JS sólo
 *   sincroniza los puntos y mueve con las flechas. Sin JS (el HTML prerenderizado) sigue siendo usable.
 * - **Props:** `label` (nombre accesible), `autoplay` (ms; 0 = sin avance automático). Se pausa con el puntero
 *   encima, con el foco adentro, con la pestaña oculta y con `prefers-reduced-motion`.
 *
 * Accesibilidad: patrón de carrusel de la APG (WAI-ARIA): región con `aria-roledescription`, cada diapositiva es un
 * `group` "n de m", y los puntos dicen a cuál llevan.
 */
export class Carousel extends View {
    #track = null;
    #timer = null;
    #pausas = new Set();
    #frame = 0;
    /** Mientras el carrusel se desplaza solo (`ir()`), el scroll no recalcula el punto: lo fija `ir()`. */
    #automatico = false;
    #finAutomatico = 0;

    constructor() {
        super('Carousel');
        this.$('label', 'Carrusel');
        this.$('autoplay', 0);
        this.$('cantidad', 0);
        this.$('actual', 0);
        this.$('indices', []);
    }

    onReady() {
        /* En el SSR también corre `onReady`, pero sobre nodos virtuales: el cableado del DOM es sólo del navegador. */
        const track = this.refs?.track;
        if (typeof window === 'undefined' || !track || typeof track.addEventListener !== 'function') return;
        this.#track = track;

        /* El `<slot>` se proyecta DESPUÉS de `onReady`, y un `@for` del padre puede sumar o quitar diapositivas en
           cualquier momento: se mide ahora y cada vez que cambia el contenido de la pista. */
        this.#medir();
        const Observador = window.MutationObserver;
        if (typeof Observador === 'function') {
            const observador = new Observador(() => this.#medir());
            observador.observe(track, { childList: true, subtree: true });
            this.registerCleanup(() => observador.disconnect());
        }

        const alDesplazar = () => {
            if (this.#automatico || this.#frame) return;
            this.#frame = requestAnimationFrame(() => { this.#frame = 0; this.#sincronizar(); });
        };
        track.addEventListener('scroll', alDesplazar, { passive: true });
        this.registerCleanup(() => track.removeEventListener('scroll', alDesplazar));

        this.#programarAutoplay();
    }

    /** Va a la diapositiva `indice` (da la vuelta en los extremos). */
    ir(indice) {
        const slides = this.#slides();
        if (!slides.length) return;
        const i = ((Number(indice) % slides.length) + slides.length) % slides.length;
        const left = slides[i].offsetLeft - slides[0].offsetLeft;
        if (typeof this.#track?.scrollTo === 'function') {
            /* Durante el desplazamiento suave el punto ya es el destino: sin esta guarda, cada cuadro del scroll
               recalculaba la diapositiva más cercana y el punto saltaba de ida y vuelta (medido en Edge). */
            this.#automatico = true;
            clearTimeout(this.#finAutomatico);
            const terminar = () => { this.#automatico = false; };
            this.#track.addEventListener('scrollend', terminar, { once: true });
            this.#finAutomatico = setTimeout(terminar, 900);   // navegadores sin `scrollend`
            try {
                this.#track.scrollTo({ left, behavior: movimientoPermitido() ? 'smooth' : 'auto' });
            } catch { /* jsdom: scrollTo sin implementar */ }
        }
        this.actual = i;
    }

    anterior() { this.ir(this.actual - 1); }

    siguiente() { this.ir(this.actual + 1); }

    /**
     * Diapositivas: los elementos proyectados en la pista. Se atraviesan los envoltorios sin caja (`<slot>` todavía
     * sin proyectar y los `nml-block` con `display: contents` que deja un `@for`).
     */
    #slides() {
        const juntar = (padre) => [...padre.children].flatMap((hijo) =>
            (hijo.tagName === 'SLOT' || hijo.style?.display === 'contents' ? juntar(hijo) : [hijo]));
        return this.#track ? juntar(this.#track) : [];
    }

    /** Cuenta las diapositivas, les pone su rol accesible y la clase `carousel-slide` (snap). */
    #medir() {
        const slides = this.#slides();
        slides.forEach((slide, i) => {
            slide.classList.add('carousel-slide');
            slide.setAttribute('role', 'group');
            slide.setAttribute('aria-roledescription', 'diapositiva');
            slide.setAttribute('aria-label', `${i + 1} de ${slides.length}`);
        });
        if (slides.length !== this.cantidad) {
            this.cantidad = slides.length;
            this.indices = slides.map((_, i) => i);
            if (this.actual >= slides.length) this.actual = 0;
        }
    }

    /** El punto activo sigue al desplazamiento manual (dedo, rueda, teclado). */
    #sincronizar() {
        const slides = this.#slides();
        if (!slides.length) return;
        const origen = this.#track.scrollLeft + slides[0].offsetLeft;
        let cercana = 0;
        slides.forEach((slide, i) => {
            if (Math.abs(slide.offsetLeft - origen) < Math.abs(slides[cercana].offsetLeft - origen)) cercana = i;
        });
        if (cercana !== this.actual) this.actual = cercana;
    }

    #programarAutoplay() {
        const intervalo = Number(this.autoplay) || 0;
        if (intervalo <= 0 || !movimientoPermitido() || typeof window === 'undefined') return;

        const raiz = this.element ?? this.#track;
        const pausar = (motivo) => () => this.#pausas.add(motivo);
        const seguir = (motivo) => () => this.#pausas.delete(motivo);
        const eventos = [
            ['pointerenter', pausar('puntero')], ['pointerleave', seguir('puntero')],
            ['focusin', pausar('foco')], ['focusout', seguir('foco')],
            ['touchstart', pausar('toque')],
        ];
        for (const [nombre, fn] of eventos) raiz.addEventListener(nombre, fn, { passive: true });

        /* Fuera de pantalla no avanza: si no, seguía desplazando la pista mientras se scrollea el resto de la
           página (trabajo de layout y pintura que no ve nadie). */
        let visor = null;
        if (typeof window.IntersectionObserver === 'function') {
            visor = new window.IntersectionObserver(([entrada]) => {
                if (entrada.isIntersecting) this.#pausas.delete('fuera');
                else this.#pausas.add('fuera');
            });
            visor.observe(raiz);
        }

        this.#timer = setInterval(() => {
            if (this.cantidad > 1 && this.#pausas.size === 0 && !document.hidden) this.siguiente();
        }, intervalo);

        this.registerCleanup(() => {
            clearInterval(this.#timer);
            clearTimeout(this.#finAutomatico);
            visor?.disconnect();
            for (const [nombre, fn] of eventos) raiz.removeEventListener(nombre, fn);
        });
    }

    onRender() {
        return `
            <section class="carousel" aria-roledescription="carrusel" @aria-label="label">
                <div class="carousel-track" @ref="track">
                    <slot></slot>
                </div>
                @if (cantidad > 1) {
                    <div class="carousel-controls">
                        <button class="carousel-arrow" type="button" aria-label="Anterior" @on-click="anterior()"><span class="icon icon-chevron-left" aria-hidden="true"></span></button>
                        <div class="carousel-dots">
                            @for (i in indices) {
                                <button class="carousel-dot" type="button"
                                        @class.carousel-dot-active="i === actual"
                                        @aria-current="i === actual"
                                        @aria-label="'Ir a la ' + (i + 1) + ' de ' + cantidad"
                                        @on-click="ir(i)"></button>
                            }
                        </div>
                        <button class="carousel-arrow" type="button" aria-label="Siguiente" @on-click="siguiente()"><span class="icon icon-chevron-right" aria-hidden="true"></span></button>
                    </div>
                }
            </section>
        `;
    }
}

function movimientoPermitido() {
    return typeof window === 'undefined' || typeof window.matchMedia !== 'function'
        || !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export default Carousel;
