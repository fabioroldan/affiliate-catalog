import './lib/titulo.js';   // título de la pestaña desde meta() de cada vista (ver el archivo)
/**
 * Rutas de la tienda. Un solo árbol: lo usan el cliente (`router.use(routesTree)`) y el prerender
 * (`scripts/prerender.mjs` → `createHandler({ routes })`).
 */

import { route } from 'omni-engine/framework/view/RouteNode.js';
import { InicioPage } from './pages/inicio.page.js';
import { OcasionPage } from './pages/ocasion.page.js';
import { ProductoPage } from './pages/producto.page.js';
import { NoEncontradaPage } from './pages/no-encontrada.page.js';

export const routesTree = route('/', InicioPage)
    .meta({
        title: 'La Tienda de Don Noel — regalos que no fallan',
        description: 'Regalos para Navidad, Reyes y amigo invisible elegidos uno por uno en Mercado Libre. '
            + 'Filtrá por ocasión y presupuesto.',
    })
    .addChildren(
        route('ocasion').addChildren(
            route(':slug', OcasionPage).meta({ title: 'Regalos por ocasión — Don Noel' }),
        ),
        route('p').addChildren(
            route(':slug', ProductoPage).meta({ title: 'Regalo — Don Noel' }),
        ),
        route('*', NoEncontradaPage).meta({ title: 'No encontrada — Don Noel', robots: 'noindex' }),
    );
