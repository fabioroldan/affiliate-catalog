/**
 * Loader de Node que aplica a los módulos de la app el MISMO plugin de Vite que el build (`omniVite`), así las pruebas
 * montan los planes compilados (`static compiled`) como en el navegador y no el intérprete de dev.
 *
 *     node --import ./tests/compilado.loader.mjs tests/carga-directa.test.mjs
 *
 * Sólo transforma archivos de la tienda (no `node_modules` ni el motor).
 */

import { register } from 'node:module';

if (!globalThis.__omniCompiladoRegistrado) {
    globalThis.__omniCompiladoRegistrado = true;
    register('./compilado.hooks.mjs', import.meta.url);
}
