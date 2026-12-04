import {
    existsSync,
    mkdirSync,
    readFileSync,
    renameSync,
    unlinkSync,
    writeFileSync,
} from 'node:fs';
import { execFile } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export const RAIZ_BACKEND = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const DATA_FILE = resolve(RAIZ_BACKEND, 'data/tienda.json');
export const FRONTEND_DIR = resolve(RAIZ_BACKEND, '../frontend');
export const FRONTEND_JSON = resolve(FRONTEND_DIR, 'data/tienda.json');
export const FRONTEND_CSV = resolve(FRONTEND_DIR, 'data/productos.csv');
export const FRONTEND_BANNERS_JS = resolve(FRONTEND_DIR, 'data/banners.js');
export const FRONTEND_OCASIONES_JS = resolve(FRONTEND_DIR, 'data/ocasiones.js');
export const FRONTEND_IMG_DIR = resolve(FRONTEND_DIR, 'public/img');
export const FRONTEND_PROD_IMG_DIR = resolve(FRONTEND_IMG_DIR, 'productos');

export const ESTADOS = ['idea', 'link-pendiente', 'publicado', 'pausado', 'descartado'];
export const DIAS_REVISION = 7;

const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const DATA_URL_RE = /^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=\s]+)$/;
const MAX_IMG_BYTES = 8 * 1024 * 1024;

export function hoyISO() {
    return new Date().toISOString().slice(0, 10);
}

/**
 * CSV RFC 4180 (comillas dobles, comas y saltos de línea dentro de comillas, `""` como comilla escapada).
 * @param {string} texto
 * @returns {string[][]}
 */
export function parseCsv(texto) {
    const filas = [];
    let fila = [];
    let campo = '';
    let entreComillas = false;
    const t = String(texto ?? '').replace(/^\uFEFF/, '');
    for (let i = 0; i < t.length; i++) {
        const c = t[i];
        if (entreComillas) {
            if (c === '"' && t[i + 1] === '"') { campo += '"'; i++; }
            else if (c === '"') entreComillas = false;
            else campo += c;
        } else if (c === '"') entreComillas = true;
        else if (c === ',') { fila.push(campo); campo = ''; }
        else if (c === '\n' || c === '\r') {
            if (c === '\r' && t[i + 1] === '\n') i++;
            fila.push(campo); campo = '';
            if (fila.some((valor) => valor.trim() !== '')) filas.push(fila);
            fila = [];
        } else campo += c;
    }
    fila.push(campo);
    if (fila.some((valor) => valor.trim() !== '')) filas.push(fila);
    return filas;
}

const siNo = (valor) => typeof valor === 'boolean'
    ? valor
    : /^(si|sí|true|1|x|yes)$/i.test(String(valor ?? '').trim());

function aNumero(valor) {
    if (typeof valor === 'number') return valor;
    const limpio = String(valor ?? '')
        .replace(/[$\s]/g, '')
        .replace(/\.(?=\d{3}(\D|$))/g, '')
        .replace(',', '.');
    return limpio === '' ? NaN : Number(limpio);
}

function escribirAtomicoJson(archivo, data) {
    mkdirSync(dirname(archivo), { recursive: true });
    const tmp = `${archivo}.${process.pid}.tmp`;
    writeFileSync(tmp, JSON.stringify(data, null, 2) + '\n', 'utf8');
    renameSync(tmp, archivo);
}

/**
 * Coerciona y limpia un objeto de producto desde CSV, formulario o JSON.
 * @param {object} entrada
 * @returns {object}
 */
export function normalizarProducto(entrada = {}) {
    const ocasionesRaw = Array.isArray(entrada.ocasiones)
        ? entrada.ocasiones
        : String(entrada.ocasiones ?? '').split('|');
    const ocasiones = [...new Set(ocasionesRaw.map((o) => String(o ?? '').trim()).filter(Boolean))];

    const precioNum = aNumero(entrada.precio_aprox);
    const ratingNum = entrada.rating === '' || entrada.rating === null || entrada.rating === undefined
        ? null
        : aNumero(entrada.rating);
    const opinionesNum = entrada.opiniones === '' || entrada.opiniones === null || entrada.opiniones === undefined
        ? null
        : aNumero(entrada.opiniones);
    const comisionNum = entrada.comision_pct === '' || entrada.comision_pct === null || entrada.comision_pct === undefined
        ? null
        : aNumero(entrada.comision_pct);

    return {
        slug: String(entrada.slug ?? '').trim().toLowerCase(),
        estado: String(entrada.estado ?? 'idea').trim().toLowerCase() || 'idea',
        titulo: String(entrada.titulo ?? '').trim(),
        descripcion: String(entrada.descripcion ?? '').trim(),
        ocasiones,
        precio_aprox: Number.isFinite(precioNum) ? Math.round(precioNum * 100) / 100 : 0,
        emoji: String(entrada.emoji ?? '').trim() || '🎁',
        imagen: String(entrada.imagen ?? '').trim(),
        link_afiliado: String(entrada.link_afiliado ?? '').trim(),
        full: siNo(entrada.full),
        envio_gratis: siNo(entrada.envio_gratis),
        industria_nacional: siNo(entrada.industria_nacional),
        cuotas: String(entrada.cuotas ?? '').trim(),
        rating: ratingNum !== null && Number.isFinite(ratingNum) ? Math.round(ratingNum * 10) / 10 : null,
        opiniones: opinionesNum !== null && Number.isFinite(opinionesNum) ? Math.max(0, Math.round(opinionesNum)) : null,
        destacado: siNo(entrada.destacado),
        ml_id: String(entrada.ml_id ?? '').trim(),
        vendedor: String(entrada.vendedor ?? '').trim(),
        comision_pct: comisionNum !== null && Number.isFinite(comisionNum) ? Math.round(comisionNum * 100) / 100 : null,
        video: String(entrada.video ?? '').trim(),
        revisado: String(entrada.revisado ?? '').trim(),
        notas: String(entrada.notas ?? '').trim(),
    };
}

/**
 * Importa la semilla inicial desde `frontend/data/` (`productos.csv`, `banners.js`, `ocasiones.js`).
 */
export async function sembrarDesdeFrontend(archivoDestino = DATA_FILE) {
    const productos = [];
    if (existsSync(FRONTEND_CSV)) {
        const filas = parseCsv(readFileSync(FRONTEND_CSV, 'utf8'));
        if (filas.length >= 2) {
            const cabecera = filas[0].map((c) => c.trim().toLowerCase());
            for (const fila of filas.slice(1)) {
                const raw = {};
                cabecera.forEach((col, i) => { raw[col] = (fila[i] ?? '').trim(); });
                if (raw.slug) productos.push(normalizarProducto(raw));
            }
        }
    }

    const bannersMod = existsSync(FRONTEND_BANNERS_JS)
        ? await import(`${pathToFileURL(FRONTEND_BANNERS_JS).href}?v=${Date.now()}`)
        : { BANNERS: [] };
    const ocasionesMod = existsSync(FRONTEND_OCASIONES_JS)
        ? await import(`${pathToFileURL(FRONTEND_OCASIONES_JS).href}?v=${Date.now()}`)
        : { OCASIONES: [], PRESUPUESTOS: [] };

    const datos = {
        version: 1,
        actualizado: hoyISO(),
        productos,
        banners: structuredClone(bannersMod.BANNERS ?? []),
        ocasiones: structuredClone(ocasionesMod.OCASIONES ?? []),
        presupuestos: structuredClone(ocasionesMod.PRESUPUESTOS ?? []),
    };

    escribirAtomicoJson(archivoDestino, datos);
    return datos;
}

export async function cargarTienda(archivo = DATA_FILE) {
    if (!existsSync(archivo)) {
        if (archivo === DATA_FILE) return sembrarDesdeFrontend(archivo);
        throw new Error(`No existe el archivo de datos: ${archivo}`);
    }
    const raw = JSON.parse(readFileSync(archivo, 'utf8'));
    return {
        version: raw.version ?? 1,
        actualizado: raw.actualizado ?? hoyISO(),
        productos: Array.isArray(raw.productos) ? raw.productos.map(normalizarProducto) : [],
        banners: Array.isArray(raw.banners) ? raw.banners : [],
        ocasiones: Array.isArray(raw.ocasiones) ? raw.ocasiones : [],
        presupuestos: Array.isArray(raw.presupuestos) ? raw.presupuestos : [],
    };
}

export function guardarTienda(datos, archivo = DATA_FILE) {
    const limpio = {
        version: datos.version ?? 1,
        actualizado: hoyISO(),
        productos: (datos.productos ?? []).map(normalizarProducto),
        banners: datos.banners ?? [],
        ocasiones: datos.ocasiones ?? [],
        presupuestos: datos.presupuestos ?? [],
    };
    escribirAtomicoJson(archivo, limpio);
    return limpio;
}

/**
 * Valida un producto normalizado contra la lista actual y las ocasiones válidas.
 * @returns {string[]}
 */
export function validarProducto(prod, existentes = [], ocasionesValidas = [], slugOriginal = null) {
    const errores = [];
    if (!prod.slug) {
        errores.push('Falta el slug.');
    } else if (!SLUG_RE.test(prod.slug)) {
        errores.push('El slug solo admite minúsculas, números y guiones (ej: vaso-termico).');
    } else {
        const duplicado = existentes.some((p) => p.slug === prod.slug && p.slug !== slugOriginal);
        if (duplicado) errores.push(`Ya existe otro producto con el slug "${prod.slug}".`);
    }

    if (!ESTADOS.includes(prod.estado)) {
        errores.push(`Estado inválido "${prod.estado}". Debe ser uno de: ${ESTADOS.join(', ')}.`);
    }

    if (ocasionesValidas.length > 0) {
        const validas = new Set(ocasionesValidas);
        for (const oc of prod.ocasiones) {
            if (!validas.has(oc)) errores.push(`La ocasión "${oc}" no existe.`);
        }
    }

    if (prod.estado === 'publicado') {
        if (!prod.titulo) errores.push('Falta el título (obligatorio para productos publicados).');
        if (!Number.isFinite(prod.precio_aprox) || prod.precio_aprox <= 0) {
            errores.push('El precio aproximado debe ser mayor a 0 para productos publicados.');
        }
    } else if (Number.isNaN(prod.precio_aprox) || prod.precio_aprox < 0) {
        errores.push('El precio aproximado no puede ser negativo.');
    }

    if (prod.link_afiliado && !/^https:\/\//.test(prod.link_afiliado)) {
        errores.push('El link de afiliado debe empezar con https://.');
    }

    if (prod.rating !== null && (!Number.isFinite(prod.rating) || prod.rating < 0 || prod.rating > 5)) {
        errores.push('El rating debe estar entre 0 y 5.');
    }

    if (prod.comision_pct !== null && (!Number.isFinite(prod.comision_pct) || prod.comision_pct < 0 || prod.comision_pct > 100)) {
        errores.push('La comisión (%) debe estar entre 0 y 100.');
    }

    return errores;
}

function diasDesde(fechaIso, hoy) {
    if (!fechaIso) return Infinity;
    const fecha = new Date(`${fechaIso}T00:00:00`);
    return Number.isNaN(fecha.getTime()) ? Infinity : Math.floor((hoy - fecha) / 86_400_000);
}

export function calcularAvisos(datos) {
    const porEstado = Object.fromEntries(ESTADOS.map((e) => [e, 0]));
    const avisos = [];
    const hoy = new Date(`${hoyISO()}T00:00:00`);

    for (const p of datos.productos ?? []) {
        porEstado[p.estado] = (porEstado[p.estado] ?? 0) + 1;
        if (p.estado !== 'publicado') continue;
        if (!p.link_afiliado) avisos.push({ slug: p.slug, tipo: 'link', texto: `${p.slug}: publicado sin link de afiliado` });
        if (!p.imagen) avisos.push({ slug: p.slug, tipo: 'imagen', texto: `${p.slug}: sin imagen (muestra emoji)` });
        if (p.ocasiones.length === 0) avisos.push({ slug: p.slug, tipo: 'ocasion', texto: `${p.slug}: sin ocasión asignada` });
        if (p.rating !== null && p.rating < 4.3) {
            avisos.push({ slug: p.slug, tipo: 'rating', texto: `${p.slug}: calificación baja (${p.rating}/5)` });
        }
        const dias = diasDesde(p.revisado, hoy);
        if (dias > DIAS_REVISION) {
            avisos.push({
                slug: p.slug,
                tipo: 'precio',
                texto: `${p.slug}: precio sin revisar ${dias === Infinity ? '(sin fecha)' : `hace ${dias} días`}`,
            });
        }
    }

    return {
        total: (datos.productos ?? []).length,
        porEstado,
        avisos,
    };
}

/**
 * Valida todo y exporta `frontend/data/tienda.json` únicamente con productos `publicado` y columnas públicas.
 */
export async function exportarParaFrontend(archivoFuente = DATA_FILE, archivoDestino = FRONTEND_JSON) {
    const datos = await cargarTienda(archivoFuente);
    const ocasionesValidas = (datos.ocasiones ?? []).map((o) => o.slug);
    const errores = [];

    for (const prod of datos.productos) {
        const e = validarProducto(prod, datos.productos, ocasionesValidas, prod.slug);
        for (const msg of e) errores.push(`${prod.slug || 'sin-slug'}: ${msg}`);
    }

    if (errores.length > 0) {
        const err = new Error('Hay errores de validación antes de exportar.');
        err.errores = errores;
        throw err;
    }

    const publicados = datos.productos
        .filter((p) => p.estado === 'publicado')
        .map((p) => ({
            slug: p.slug,
            titulo: p.titulo,
            descripcion: p.descripcion,
            ocasiones: p.ocasiones,
            precio_aprox: p.precio_aprox,
            emoji: p.emoji || '🎁',
            imagen: p.imagen,
            link_afiliado: p.link_afiliado,
            full: p.full,
            envio_gratis: p.envio_gratis,
            industria_nacional: p.industria_nacional,
            cuotas: p.cuotas,
            rating: p.rating,
            destacado: p.destacado,
            revisado: p.revisado,
        }));

    const salida = {
        version: 1,
        generado: hoyISO(),
        productos: publicados,
        banners: datos.banners ?? [],
        ocasiones: datos.ocasiones ?? [],
        presupuestos: datos.presupuestos ?? [],
    };

    escribirAtomicoJson(archivoDestino, salida);
    const resumen = calcularAvisos(datos);

    return {
        ok: true,
        archivo: 'frontend/data/tienda.json',
        generado: salida.generado,
        publicados: publicados.length,
        total: datos.productos.length,
        porEstado: resumen.porEstado,
        avisos: resumen.avisos,
    };
}

async function convertirAWebpConPython(srcPath, destPath) {
    const script = [
        'import sys',
        'from PIL import Image, ImageOps',
        'src, dst = sys.argv[1], sys.argv[2]',
        'with Image.open(src) as im:',
        '    im = ImageOps.exif_transpose(im)',
        '    im.thumbnail((800, 800))',
        '    if im.mode not in ("RGB", "RGBA"): im = im.convert("RGBA" if "A" in im.getbands() else "RGB")',
        '    im.save(dst, "WEBP", quality=85, method=6)',
    ].join('\n');

    const candidatos = ['C:\\Python312\\python.exe', 'python', 'python3'];
    for (const exe of candidatos) {
        try {
            await execFileAsync(exe, ['-c', script, srcPath, destPath], { timeout: 15000 });
            if (existsSync(destPath)) return true;
        } catch {
            // probar el siguiente intérprete
        }
    }
    return false;
}

/**
 * Guarda una imagen subida como Data URL en `frontend/public/img/productos/` (optimizada a WebP si Pillow está disponible).
 */
export async function guardarImagenProducto(slug, dataUrl) {
    if (!SLUG_RE.test(slug)) {
        throw new Error('Slug inválido para guardar la imagen.');
    }
    const match = DATA_URL_RE.exec(String(dataUrl ?? '').trim());
    if (!match) {
        throw new Error('Formato de imagen inválido. Usá PNG, JPG o WEBP.');
    }
    const extOriginal = match[1] === 'jpeg' ? 'jpg' : match[1];
    const base64 = match[2].replace(/\s+/g, '');
    const buffer = Buffer.from(base64, 'base64');
    if (buffer.length === 0 || buffer.length > MAX_IMG_BYTES) {
        throw new Error('La imagen supera el máximo permitido de 8 MB o está vacía.');
    }

    mkdirSync(FRONTEND_PROD_IMG_DIR, { recursive: true });
    const tmpFile = resolve(FRONTEND_PROD_IMG_DIR, `${slug}.upload.${extOriginal}`);
    const webpFile = resolve(FRONTEND_PROD_IMG_DIR, `${slug}.webp`);
    writeFileSync(tmpFile, buffer);

    const convertido = await convertirAWebpConPython(tmpFile, webpFile);
    if (convertido) {
        try { unlinkSync(tmpFile); } catch { /* noop */ }
        return { imagen: `/img/productos/${slug}.webp` };
    }

    const fallbackFile = resolve(FRONTEND_PROD_IMG_DIR, `${slug}.${extOriginal}`);
    renameSync(tmpFile, fallbackFile);
    return { imagen: `/img/productos/${slug}.${extOriginal}` };
}
