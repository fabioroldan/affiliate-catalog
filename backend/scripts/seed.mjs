#!/usr/bin/env node
import { existsSync } from 'node:fs';
import { DATA_FILE, sembrarDesdeFrontend } from '../api/repositorio.mjs';

const force = process.argv.includes('--force');

if (existsSync(DATA_FILE) && !force) {
    console.log(`[seed] Ya existe ${DATA_FILE}. Usá --force si querés sobrescribirlo desde el CSV.`);
    process.exit(0);
}

const datos = await sembrarDesdeFrontend(DATA_FILE);
console.log(`[seed] ✅ Generado ${DATA_FILE}: ${datos.productos.length} productos, ${datos.banners.length} banners, ${datos.ocasiones.length} ocasiones.`);
