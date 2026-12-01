import { omniVite } from 'omni-engine/vite';

export default {
    plugins: [omniVite({ runtime: 'omni-engine/framework/compiler/emit.js' })],
    /* El CSS del motor usa `::picker`/`::checkmark`; lightningcss lo rechaza al minificar (ver AGENTS del motor). */
    build: { cssMinify: false },
};
