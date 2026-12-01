/** Hooks del loader de `compilado.loader.mjs`: compila las plantillas `onRender()` de la app con `omniVite`. */

import { fileURLToPath } from 'node:url';
import { omniVite } from 'omni-engine/vite';

const raiz = fileURLToPath(new URL('..', import.meta.url)).replaceAll('\\', '/');
const plugin = omniVite({ runtime: 'omni-engine/framework/compiler/emit.js' });
plugin.configResolved?.({ command: 'build', root: raiz });

export async function load(url, context, nextLoad) {
    const resultado = await nextLoad(url, context);
    if (!url.startsWith('file:') || !url.endsWith('.js')) return resultado;
    const archivo = fileURLToPath(url).replaceAll('\\', '/');
    if (!archivo.startsWith(raiz) || archivo.includes('/node_modules/')) return resultado;

    const fuente = String(resultado.source);
    const salida = await plugin.transform.call({ warn: () => {} }, fuente, archivo);
    const codigo = typeof salida === 'string' ? salida : salida?.code;
    return codigo ? { ...resultado, source: codigo, shortCircuit: true } : resultado;
}
