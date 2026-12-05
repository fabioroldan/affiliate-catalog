import { omniVite } from 'omni-engine/vite';

export default {
    plugins: [omniVite({ runtime: 'omni-engine/framework/compiler/emit.js' })],
    server: {
        proxy: {
            '/api': 'http://127.0.0.1:5174',
        },
    },
    /* El CSS del motor usa `::picker`/`::checkmark`; lightningcss lo rechaza al minificar (ver AGENTS del motor). */
    build: { cssMinify: false },
};
