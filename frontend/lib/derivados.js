/**
 * Expone cada `computed$('x')` también como `vista.x` (sólo lectura).
 *
 * Por qué: en el render COMPILADO (el del build), `readPath()` de `compiler/runtime.js` resuelve un camino de un solo
 * segmento (`producto`) por el controlador del derivado, pero uno de varios (`producto.titulo`) lee `vista.producto`
 * a pelo, y `computed$()` sólo define `$producto`. Resultado: `@if (producto)` pasa y `{{ producto.titulo }}` sale
 * vacío. Ver FRICCIONES.md #6. Cuando el motor lo corrija, este helper sobra.
 *
 * @param {object} vista
 * @param {...string} nombres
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
