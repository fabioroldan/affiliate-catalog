import { View } from 'omni-engine/framework/view/View.js';

/** Comodín `*`: también se prerenderiza como `dist/404.html` (lo usan Netlify, Cloudflare Pages y GitHub Pages). */
export class NoEncontradaPage extends View {
    constructor() {
        super('NoEncontradaPage');
    }

    onRender() {
        return `
            <div class="pagina flex flex-col gap_5">
                <section class="hero hero-chico">
                    <h1>Jo jo jo… esta página no existe 🎅</h1>
                    <p class="hero-bajada"><a href="/" data-link>Volver a los regalos</a></p>
                </section>
            </div>
        `;
    }
}

export default NoEncontradaPage;
