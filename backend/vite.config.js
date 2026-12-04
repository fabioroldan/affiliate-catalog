import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { omniVite } from 'omni-engine/vite';
import { crearManejadorApi } from './api/router.mjs';

const RAIZ = dirname(fileURLToPath(import.meta.url));

function adminApiPlugin() {
    const api = crearManejadorApi();
    return {
        name: 'don-noel-admin-api',
        configureServer(server) {
            server.middlewares.use(api);
        },
    };
}

export default {
    plugins: [
        omniVite({ runtime: 'omni-engine/framework/compiler/emit.js' }),
        adminApiPlugin(),
    ],
    server: {
        port: 5174,
        fs: {
            allow: [resolve(RAIZ, '..'), resolve(RAIZ, '../../../COREBASE/OMNI_ENGINE')],
        },
    },
    /* El CSS del motor usa `::picker`/`::checkmark`; lightningcss lo rechaza al minificar. */
    build: { cssMinify: false },
};
