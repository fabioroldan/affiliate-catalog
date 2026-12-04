#!/usr/bin/env node
import { createServer } from 'node:http';
import { existsSync, readFileSync } from 'node:fs';
import { extname, resolve, sep } from 'node:path';
import { RAIZ_BACKEND } from './repositorio.mjs';
import { crearManejadorApi } from './router.mjs';

const DIST_DIR = resolve(RAIZ_BACKEND, 'dist');
const PORT = Number(process.env.PORT ?? 3001);
const api = crearManejadorApi();

const MIME = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.webp': 'image/webp',
};

const server = createServer((req, res) => {
    api(req, res, () => {
        if (!existsSync(DIST_DIR)) {
            res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
            res.end('API de Don Noel activa. Corré `npm run dev` en tienda/backend para abrir el Admin.');
            return;
        }
        const url = new URL(req.url ?? '/', 'http://localhost');
        const rel = url.pathname === '/' ? 'index.html' : url.pathname.replace(/^\/+/, '');
        let archivo = resolve(DIST_DIR, rel);
        if (!archivo.startsWith(`${DIST_DIR}${sep}`) || !existsSync(archivo)) {
            archivo = resolve(DIST_DIR, 'index.html');
        }
        const ext = extname(archivo).toLowerCase();
        res.writeHead(200, { 'Content-Type': MIME[ext] ?? 'application/octet-stream' });
        res.end(readFileSync(archivo));
    });
});

server.listen(PORT, '127.0.0.1', () => {
    console.log(`[admin-api] Escuchando en http://127.0.0.1:${PORT}`);
});
