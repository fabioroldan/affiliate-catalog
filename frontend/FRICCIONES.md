# Fricciones con OMNI_ENGINE (tienda Don Noel)

Lo que apareció al usar el framework en una app real. **No se tocó `OMNI_ENGINE`**: cada caso se resolvió desde la
app y acá queda el rodeo y una propuesta para corregirlo en el motor.

## 1. El Router no hidrata: descarta el HTML prerenderizado y vuelve a montar

- **Dónde:** `src/framework/view/Router.js`, `swap()` hace `this.root.innerHTML = ''` y monta con `Compiler.render`.
- **Efecto:** la página llega pintada (SEO y primera vista sin JS), pero al arrancar el cliente la borra y la vuelve
  a construir. Se duplica el trabajo y puede verse un parpadeo en celulares lentos.
- **Medido (2026-11-28, build, Edge, 1920×1080):** la imagen del banner llega a los ~0,4 s, pero el LCP se registra
  recién cuando el Router la vuelve a crear (1,1–2,5 s según la carga de la máquina), después de 2–4 tareas largas de
  50–90 ms del re-montaje. El LCP lo pone el `img` NUEVO, no el que pintó el prerender.
- **Rodeo:** ninguno; se acepta el re-montaje (el contenido es idéntico).
- **Propuesta:** `new Router(id, { hydrate: true })` que en la **primera** resolución use `HydrationRenderer` /
  `hydratePage()` sobre el contenido existente del outlet.

## 2. El título del cliente ignora el `meta()` de la vista

- **Dónde:** `Router.#afterNavigation` fija `document.title` sólo con `route.meta.title`, y lo hace **después** de
  montar. En cambio `createHandler` fusiona `{ ...route.meta, ...view.meta() }` (la vista gana).
- **Efecto:** el SSR sale con "Consola retro — Don Noel" y al navegar en el cliente queda "Regalo — Don Noel".
- **Rodeo:** `lib/titulo.js` registra un `addViewReadyHook` que, en una microtarea, pone `document.title` con el
  `meta().title` de la vista (sirve en los dos caminos de montaje; ver #7).
- **Propuesta:** que el Router use la misma fusión que el handler (`viewMetaOf`).

## 3. `omni static` no sirve para rutas con parámetro ni respeta el shell de la app

- **Dónde:** `bin/omni.mjs` `runStatic()` + `tools/omni/sitemap.mjs` `collectStaticPaths()`.
- **Efecto:** a) salta toda ruta con `:param` y no hay forma de pasarle la lista (las páginas importantes de una
  tienda son `/p/:slug`); b) escribe la página suelta en `<body>`, sin el `#page-outlet`, la cabecera/pie del
  `index.html` ni los assets con hash que deja Vite, así que el Router del cliente no encuentra su raíz.
- **Rodeo:** `scripts/prerender.mjs` usa el mismo `createHandler()` y mete su `<body>` y su metadata en el
  `dist/index.html` de Vite.
- **Propuesta:** un hook por ruta para enumerar los caminos (`route(':slug', P).paths(() => [...])`, como `entries` de
  SvelteKit) y que el adapter inyecte en el outlet del `index.html` del build (por ejemplo con un marcador `data-outlet`).

## 4. `tools/omni/*` no se puede importar desde una app

- **Dónde:** `package.json` → `exports` sólo publica `"./vite"` y `"./*": "./src/*"`.
- **Efecto:** `writeSitemapFiles`, `writeStaticSite` y `collectStaticPaths` no se pueden reutilizar
  (`omni-engine/tools/...` resuelve a `src/tools/...`).
- **Rodeo:** el sitemap se reescribió en `scripts/prerender.mjs` (15 líneas).
- **Propuesta:** exportar `"./tools/*": "./tools/omni/*"` o un `"./static"`.

## 5. Ruido del build en una app que sólo usa DOM

- **Efecto:** el build emite `Engine` (670 KB) y `Canvas2DRenderer` (316 KB). **No se descargan** (son imports
  dinámicos que sólo dispara un `<canvas @renderer>`), pero aparecen el aviso de chunks > 500 KB y tres
  `INEFFECTIVE_DYNAMIC_IMPORT`. El CSS completo del framework pesa 114 KB (21 KB comprimido) aunque la tienda usa
  sólo `card`, `badge`, `btn`, `input` y `breadcrumb`.
- **Propuesta:** un entry "sólo web" (o `sideEffects` / imports condicionales) que no arrastre el motor al grafo, y un
  CSS por componente.

## 6. Render compilado: `{{ derivado.campo }}` sale vacío si `derivado` es un `computed$`

- **Dónde:** `src/framework/compiler/runtime.js` → `readPath()`. Con un solo segmento (`producto`) lee por el
  controlador (`controllerOf(view, 'producto').value`); con varios (`producto.titulo`) lee `view['producto']` a pelo.
  `computed$('producto')` (en `ReactiveObject`) sólo define `$producto`, así que `view.producto` es `undefined`.
- **Efecto:** sólo en el **build** (el intérprete de dev lo resuelve bien, por eso no se ve con `npm run dev`).
  `@if (producto)` pasa pero título, precio, badges e imagen salen vacíos; en `/ocasion/reyes`,
  `@ocasion="ocasion.slug"` llega vacío y la página muestra **todo** el catálogo. Afecta cualquier carga directa (el
  link de un video).
- **Rodeo:** `lib/derivados.js` → `exponerDerivados(this, 'producto', …)` define `view.producto` como accesor de sólo
  lectura a `$producto`. Las pruebas corren también sobre los planes compilados (`tests/compilado.loader.mjs` aplica
  el mismo `omniVite` en un loader de Node) para que esto no vuelva a pasar desapercibido.
- **Propuesta:** en `readPath()`, resolver el **primer** segmento siempre por `controllerOf()` (como en el caso de un
  segmento); o que `computed$()` defina también el accesor plano de sólo lectura.

## 7. Render compilado: una página montada por el Router no corre su ciclo de vida

- **Dónde:** `src/framework/compiler/mounting.js` → `mountView()`, rama `isCompiledView`: llama `mountCompiled()` y
  los `viewReadyHooks`, pero nunca `init()`/`onInit()`/`enterTree()`/`ready()`. Los componentes compilados sí lo
  corren (`componentRuntime.js`), y el intérprete también (`Compiler.render`).
- **Efecto:** `onInit()`/`onReady()` de una vista de ruta funcionan en dev y **no** en el build (un `watch` o un
  `registerCleanup` en `onInit` de una página no se registraría nunca).
- **Rodeo:** las páginas de la tienda no usan ciclo de vida; lo que hacía falta (el título) va por
  `addViewReadyHook` (`lib/titulo.js`). `CatalogoLista` usa `onInit`, pero es un componente y ahí sí corre.
- **Propuesta:** la rama compilada de `mountView()` debería correr el mismo ciclo que `Compiler.render`.

## 8. Un componente con `<slot>` no tiene dónde enterarse de su contenido proyectado

- **Dónde:** `componentRuntime.js` / `Compiler` (`#mountComponent`): `ready()` corre **antes** de proyectar los
  hijos en el `<slot>` (en `onReady` la pista del carrusel todavía contiene el elemento `SLOT`). Además, un `@for`
  del padre llega envuelto en `nml-block` con `display: contents`, así que `element.children` no son los ítems.
- **Efecto:** un carrusel, unas pestañas o un acordeón (cualquier componente que cuente o recorra sus hijos) no
  puede hacerlo en `onReady`.
- **Rodeo:** `components/carousel/carousel.component.js` mide con un `MutationObserver` sobre la pista y atraviesa
  los envoltorios `display: contents`. Ojo: en jsdom `MutationObserver` sólo existe en `window`.
- **Propuesta:** un hook `onSlotChange()` (o correr `ready()` después de la proyección) y una API para leer los nodos
  proyectados sin envoltorios (como `slot.assignedElements()` de los web components).

## 9. La escala de luminosidad de las utilidades conserva el croma: no hay tintes suaves

- **Dónde:** `core/utilities.css` (generado): `.bg-<color>_N` = `oklch(from <color> calc(l ± 0.08·N) c h)`.
- **Efecto:** con un acento muy saturado (el dorado de la tienda, `c ≈ 0.16`), `_1` da colores fuera de gamut que el
  navegador recorta a pasteles chillones (cian, amarillo, menta) y `_2` llega a blanco. Un fondo suave (el crema del
  panel, el tinte detrás de una foto) no se alcanza con sufijos: el tema tuvo que derivar `--color-background` a mano
  (`oklch(from var(--color-accent) 0.96 0.02 h)`).
- **Propuesta:** que los pasos claros bajen también el croma (p. ej. `c * (1 - 0.35·N)`), o una escala de tintes aparte
  (`.bg-<color>_tint-N`), para llegar a cremas y pasteles desde el acento.

## 10. ✅ RESUELTO EN EL MOTOR · El SSR no proyectaba el `<slot>` de los componentes

- **Causa:** `Compiler.#mountComponent` y `#projectSlots` usaban API del DOM (`childNodes`, `removeChild`, `tagName`,
  `getAttribute`) que los `VirtualStringNode` del `StringRenderer` no tienen: en SSR no se desprendía el contenido del
  marcador, no se encontraban los `<slot>` y hasta se perdía el respaldo. El HTML prerenderizado traía el carrusel
  vacío.
- **Arreglo (2026-11-27, en `src/framework/compiler/Compiler.js`):** el desprendimiento de `children` y la proyección
  leen tag, atributos, texto e hijos de forma independiente del backend (DOM o `StringRenderer`). Prueba nueva:
  `tests/framework/server/SlotSSR.test.js` (slot por defecto, nombrado, respaldo, `@for` del padre, ámbito del padre).
  Suite completa del motor en verde (317 suites).

## 11. Menores

- `base.css` pinta el texto del `body` con `contrast-color(var(--color-background))` (negro o blanco puro): un tema no
  puede elegir una tinta propia (p. ej. un marrón) sin pisar `body` desde la app. La tienda usa el negro.
- No hay pipe de moneda/locale (`number` no agrupa miles al estilo es-AR): el precio llega preformateado
  (`precioTexto`) desde `scripts/datos.mjs`.
