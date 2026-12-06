#!/usr/bin/env node
/**
 * Deploy escalonado a Cloudflare Pages (`don-noel`) para conexiones con subida lenta.
 *
 * Precalienta el caché de hashes de Cloudflare subiendo `dist/` en lotes chicos (~450 KB)
 * antes de disparar el deploy final de producción (`--branch main`).
 *
 *     node scripts/deploy-lento.mjs [--skip-build]
 */

import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readdirSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(RAIZ, 'dist');
const WRANGLER_BIN = join(RAIZ, 'node_modules', 'wrangler', 'bin', 'wrangler.js');
const MAX_LOTE_BYTES = 450 * 1024;
const SKIP_BUILD = process.argv.includes('--skip-build');
const desdeArg = process.argv.find((a) => a.startsWith('--desde='));
const DESDE = Math.max(1, Number(desdeArg ? desdeArg.split('=')[1] : 1) || 1);

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

function listarArchivos(dir, acc = []) {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const abs = join(dir, entry.name);
        if (entry.isDirectory()) {
            listarArchivos(abs, acc);
        } else if (entry.isFile()) {
            const rel = relative(DIST, abs).replace(/\\/g, '/');
            acc.push({ rel, abs, size: statSync(abs).size });
        }
    }
    return acc;
}

function agruparLotes(archivos) {
    const lotes = [];
    let actual = [];
    let bytes = 0;

    for (const f of archivos) {
        if (f.rel === '_headers') continue;
        if (actual.length > 0 && bytes + f.size > MAX_LOTE_BYTES) {
            lotes.push({ files: actual, bytes });
            actual = [];
            bytes = 0;
        }
        actual.push(f);
        bytes += f.size;
        if (bytes >= MAX_LOTE_BYTES) {
            lotes.push({ files: actual, bytes });
            actual = [];
            bytes = 0;
        }
    }
    if (actual.length > 0) lotes.push({ files: actual, bytes });
    return lotes;
}

function correrWrangler(args) {
    return spawnSync(process.execPath, [WRANGLER_BIN, ...args], {
        cwd: RAIZ,
        stdio: 'inherit',
    });
}

async function subirConReintentos(dir, branch, etiqueta) {
    const esperas = [0, 2000, 5000, 10000];
    for (let i = 0; i < esperas.length; i++) {
        if (esperas[i] > 0) {
            console.log(`[deploy-lento] Reintentando ${etiqueta} en ${esperas[i] / 1000}s...`);
            await esperar(esperas[i]);
        }
        const res = correrWrangler([
            'pages',
            'deploy',
            dir,
            '--project-name',
            'don-noel',
            '--branch',
            branch,
            '--commit-dirty=true',
        ]);
        if (res.status === 0) return;
    }
    throw new Error(`Falló ${etiqueta} luego de ${esperas.length} intentos.`);
}

async function main() {
    if (!SKIP_BUILD) {
        console.log('[deploy-lento] Generando build de producción...');
        const build = spawnSync('npm', ['run', 'build:prod'], {
            cwd: RAIZ,
            stdio: 'inherit',
            shell: true,
        });
        if (build.status !== 0) process.exit(build.status ?? 1);
    }

    const archivos = listarArchivos(DIST);
    const lotes = agruparLotes(archivos);
    const tempDir = join(tmpdir(), 'don-noel-cf-seed');
    console.log(`[deploy-lento] ${archivos.length} archivos en ${lotes.length} lote(s) (<= ${Math.round(MAX_LOTE_BYTES / 1024)} KB)`);

    for (let i = DESDE - 1; i < lotes.length; i++) {
        const lote = lotes[i];
        const kb = Math.max(1, Math.round(lote.bytes / 1024));
        console.log(`\n[deploy-lento] Lote ${i + 1}/${lotes.length} (${lote.files.length} archivos, ${kb} KB)...`);
        rmSync(tempDir, { recursive: true, force: true });
        try {
            mkdirSync(tempDir, { recursive: true });
            for (const f of lote.files) {
                const dest = join(tempDir, f.rel);
                mkdirSync(dirname(dest), { recursive: true });
                copyFileSync(f.abs, dest);
            }
            await subirConReintentos(tempDir, 'seed', `lote ${i + 1}/${lotes.length}`);
        } finally {
            rmSync(tempDir, { recursive: true, force: true });
        }
    }

    console.log('\n[deploy-lento] Publicando deploy final en producción (branch main)...');
    await subirConReintentos(DIST, 'main', 'deploy final main');
    console.log('\n[deploy-lento] ✅ Deploy completado.');
}

main().catch((err) => {
    console.error(`\n[deploy-lento] ❌ ${err.message}`);
    process.exit(1);
});
