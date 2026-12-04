/**
 * Expone cada `computed$('x')` también como `vista.x` (sólo lectura).
 * Ver `tienda/frontend/FRICCIONES.md` #6.
 */
export function exponerDerivados(vista, ...nombres) {
    for (const nombre of nombres) {
        Object.defineProperty(vista, nombre, {
            get: () => vista[`$${nombre}`],
            enumerable: false,
            configurable: true,
        });
    }
}
