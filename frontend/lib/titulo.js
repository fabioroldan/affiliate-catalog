/**
 * Título de la pestaña desde el `meta()` de la vista, igual que el SSR (`createHandler` fusiona
 * `{ ...route.meta, ...view.meta() }`).
 *
 * Se cuelga de `addViewReadyHook`, el único punto que el motor llama tras montar una vista en los DOS caminos: el
 * intérprete (dev) y el plan compilado (build). `onReady()` no sirve: el montaje compilado de una página no corre su
 * ciclo de vida (FRICCIONES.md #7). La microtarea es porque el Router fija `document.title` con el de la RUTA después
 * de montar (FRICCIONES.md #2).
 */

import { addViewReadyHook } from 'omni-engine/framework/compiler/mounting.js';

addViewReadyHook((vista) => {
    if (typeof document === 'undefined' || typeof vista?.meta !== 'function') return;
    queueMicrotask(() => {
        const titulo = vista.meta()?.title;
        if (titulo) document.title = titulo;
    });
});
