# La Tienda de Don Noel

Catálogo de afiliados de Mercado Libre hecho con **OMNI_ENGINE**. No vende ni cobra: cada producto lleva a tu link de
afiliado. El sitio final es **100% estático** (HTML + JS + CSS en `dist/`), así que no necesita servidor ni base de datos.

## Flujo de trabajo

```
Google Sheets ──(descargar CSV)──► data/productos.csv ──npm run build──► dist/ ──► hosting
   (organizarte)                                       (valida + reporte + prerender)
```

1. **Planilla:** importá `data/productos.csv` en Google Sheets (Archivo → Importar) y trabajá ahí.
2. **Exportar:** Archivo → Descargar → CSV, y reemplazá `data/productos.csv`.
3. **Revisar:** `npm run datos` valida la planilla y muestra el reporte: cuántos productos hay por estado, la comisión
   estimada y lo que falta (links, imágenes, precios sin revisar hace más de 7 días).
4. **Compilar:** `npm run build` (o `SITE_URL=https://tudominio.com npm run build` para generar también `canonical`,
   `sitemap.xml` y `robots.txt`).
5. **Subir:** la carpeta `dist/` completa a cualquier hosting estático.

Para trabajar en local: `npm run dev` → http://localhost:5173. Ojo al medir rendimiento (Lighthouse, Web Vitals):
`npm run dev` sirve los módulos sueltos y compila las plantillas en el navegador; lo que ve un visitante es
`npm run build && npm run preview`. Pruebas: `npm run build && npm test` (recorren la tienda
dos veces, con el intérprete de dev y con los planes compilados del build, y abren una ficha y una ocasión directo).

## Tema e imágenes

- **Tema `don-noel`** (`themes/don-noel/don-noel.theme.css`): sigue el contrato de temas de OMNI_ENGINE. En color
  fija sólo `--color-accent` (el dorado del botón) y las dos superficies base (`--color-background` crema y
  `--color-default` blanco). El resto del color va en el marcado con las **utilidades** del framework, que salen del
  acento: `bg-success`, `bg-info`, `bg-accent_-2`, `bg-<armonía>_N`… Cambiando el acento, la tienda entera rota.
  Trae variante de noche, pero `index.html` fija `data-scheme="light"` como en el mockup; borrando ese atributo sigue
  la preferencia del sistema.
- **Layout** (cabecera, banners, ocasiones, tarjetas): `tienda.css`. Sólo layout: no define colores.
- **Estética:** la del mockup de escritorio en todos los tamaños (en el celular cambia la distribución, no el estilo).
- **Tarjetas compactas:** foto, una etiqueta, rating, precio y botón. "Ver detalle" despliega título, descripción y el
  resto de las etiquetas (acordeón `<details>` del framework, sin JS).
- **Carrusel** (`components/carousel/`): componente de OMNI_ENGINE (`View` + `<slot>`, estilos en
  `@layer components`) que hoy vive en la tienda hasta que el motor traiga componentes incluidos. Uso:
  `<ui-carousel label="…" autoplay="7000"> …diapositivas… </ui-carousel>`. Los banners de la portada se editan en
  `data/banners.js` (el color de un banner sin foto es una utilidad: `tono: 'analog-far-a_-1'` → `bg-analog-far-a_-1`).
- **Buscador**: está en la cabecera (fuera del Router, así conserva texto y foco). Escribir en una ficha lleva a la
  portada; mientras hay texto, la portada oculta banners y ocasiones para mostrar los resultados arriba.
- **Imágenes** en `public/img/` (se copian tal cual a `dist/img/`):

| Archivo (original → el que usa la página) | Dónde |
|---|---|
| `logo.png` → `logo.webp` | Cartel de la cabecera (en escritorio se sale del panel arriba a la izquierda) |
| `background.jpg` → `fondo-desenfocado.webp` | Fondo de la página en escritorio, detrás del panel. Desenfocado en el archivo (640 px, 6 KB), no con `filter: blur()`: una capa fija con filtro se vuelve a componer en cada cuadro del scroll |
| `background.jpg` → `banner-taller.webp` | Fondo del primer banner (se recorta con `object-fit: cover`) |
| `noel.png` → `noel.webp` | Don Noel y el duende, pegados abajo a la derecha del primer banner y más altos que él: la cabeza se sale del marco. La imagen ya trae la esquina redondeada |

  Los `.webp` salen de los originales (mismo tamaño, calidad 80–90; `noel.webp` pesa 23 KB contra 209 KB del PNG).
  Si cambiás un original, regenerá su `.webp`. Cuánto se salen los personajes del marco lo fijan `.hero-slide`
  (relleno superior) y `.hero-personajes` (alto) en `tienda.css`. Los banners 2 y 3 no tienen imagen (usan un emoji
  y un color de la armonía); se les puede poner `fondo` y `personajes` igual que al primero.
- **Íconos SVG** (`iconos/`): `<span class="icon icon-search" aria-hidden="true"></span>`. Son máscaras pintadas
  con `currentColor` (se colorean con `text-*`/`bg-*` y miden `1.25em`). Para sumar uno: el `.svg` en `iconos/svg/` y
  su línea `.icon-nombre { --icon: url(…) }` en `iconos/iconos.css`. Geometría de Feather Icons (MIT).
- **Íconos 3D de las ocasiones**: no son íconos sino ilustraciones a color → `public/img/<nombre>-icon.png`
  (cuadradas, 64×64 con transparencia) e `imagen: '/img/<nombre>-icon.png'` en `data/ocasiones.js`. Sin imagen,
  se muestra el emoji.
- **Texto sobre color:** los `bg-*` eligen blanco o negro solos (`contrast-color()`, sigue el modo). Si el automático
  no es el que querés, `text-on-dark` (blanco) o `text-on-light` (negro): `badge bg-success text-on-dark`.
- **Tipografía:** usa la redondeada que tenga el sistema (`ui-rounded`, Arial Rounded…). Si querés la del mockup en
  todos los equipos, se pueden alojar Fredoka y Nunito en `public/fonts/` (sin pedirlas a Google en cada visita).

## Columnas de la planilla

| Columna | ¿Pública? | Qué va |
|---|---|---|
| `slug` | sí | Identificador y URL: `/p/vaso-termico`. Minúsculas, números y guiones. **No lo cambies** una vez publicado (rompe links de videos viejos). |
| `estado` | no | `idea` · `link-pendiente` · `publicado` · `pausado` · `descartado`. **Sólo `publicado` sale en la web.** |
| `titulo` | sí | Corto y con el beneficio, no el título SEO de ML. |
| `descripcion` | sí | Una o dos frases con la voz de Don Noel. |
| `ocasiones` | sí | Separadas por `\|`: `amigo-invisible`, `reyes`, `verano`, `parrillero`, `parece-caro` (se definen en `data/ocasiones.js`). |
| `precio_aprox` | sí | En pesos (`19500` o `19.500`). Define el rango de presupuesto. |
| `emoji` | sí | Se muestra si no hay imagen. |
| `imagen` | sí | URL de la foto (puede ser la de la publicación de ML). |
| `link_afiliado` | sí | El link generado en la Central de Afiliados (debe empezar con `https://`). |
| `full`, `envio_gratis`, `destacado` | sí | `si` / `no`. Los destacados van primero. |
| `cuotas` | sí | Texto libre: `6 cuotas sin interés`. |
| `rating` | sí | `4.7` |
| `revisado` | sí | Fecha `AAAA-MM-DD` de la última vez que chequeaste precio y stock. |
| `ml_id`, `comision_pct`, `video`, `notas` | **no** | Para organizarte: nunca llegan al sitio. |

## Qué link poner en cada lugar

- **Video de un producto:** `tudominio.com/p/<slug>`. Al compartirlo muestra la foto y el título (Open Graph).
- **Bio / video temático:** `tudominio.com/ocasion/amigo-invisible` (o `reyes`, `verano`…).
- **Link general:** `tudominio.com/`.

## Estructura

```
data/productos.csv        ← la planilla (fuente de verdad)
data/ocasiones.js         ← ocasiones y rangos de presupuesto
data/catalogo.js          ← GENERADO por scripts/datos.mjs (sólo públicos)
themes/don-noel/          ← el tema (tokens + componentes del framework)
public/img/               ← imágenes del sitio
lib/                      ← rodeos a fricciones del motor (título desde meta(), derivados en plantillas compiladas)
store.js                  ← estado global (createStore): búsqueda, presupuesto, filtros
components/               ← producto-card, catalogo-lista (buscador + chips + grilla)
pages/                    ← inicio, ocasion/:slug, p/:slug, 404
routes.js                 ← árbol de rutas (lo usan el cliente y el prerender)
scripts/datos.mjs         ← CSV → catálogo + reporte
scripts/prerender.mjs     ← un HTML por ruta con contenido y metadata (SEO + vista previa al compartir)
tests/                    ← recorren la tienda sobre jsdom (cliente, carga directa, loader del render compilado)
```

## Hosting: lo que importa para elegir

- Son sólo archivos estáticos (~60 KB comprimidos por visita, más las imágenes, que se sirven desde Mercado Libre).
- Las URLs son carpetas (`/p/x/index.html`) y hay un `404.html`: funciona en cualquier hosting estático sin reglas de
  redirección.
- El framework se toma de `../../COREBASE/OMNI_ENGINE` (no está en npm): **compilá en tu máquina y subí `dist/`**.
  Un build en la nube no podría instalarlo.

Las limitaciones del framework que aparecieron al armar la tienda están en [FRICCIONES.md](FRICCIONES.md).
