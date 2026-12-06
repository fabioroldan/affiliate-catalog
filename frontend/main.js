/* El CSS se enlaza en `index.html` (`estilos.css`), no se importa acá: ver el comentario de `estilos.css`. */
import { Router } from 'omni-engine/framework/view/Router.js';
import { routesTree } from './routes.js';
import { montarCabecera } from './cabecera.js';
import { iniciarAnalytics } from './lib/analytics.js';

/*
 * El HTML de cada ruta ya viene prerenderizado dentro de #page-outlet (scripts/prerender.mjs): se ve y se indexa
 * sin JS. El Router todavía no hidrata, así que al arrancar vuelve a montar la misma página encima (ver FRICCIONES.md).
 */
iniciarAnalytics();
const router = new Router('page-outlet');
router.use(routesTree);
router.start();
montarCabecera(router);
