/**
 * Registro de slugs: una vez publicado, un slug nunca deja de responder.
 *
 * `data/slugs.json` guarda cada slug que alguna vez estuvo publicado (lo completa `datos.mjs` solo),
 * con sus ocasiones de ese momento. A mano se pueden agregar:
 *   - `reemplazo`: slug publicado al que se manda a la gente si este producto ya no está.
 *   - `videos`: códigos de los videos o posteos que enlazan a este slug (sólo para tener el registro).
 *
 * Si un slug registrado no está publicado, se genera una redirección en `public/_redirects`
 * (Cloudflare Pages): al reemplazo, o si no hay, a su primera ocasión, o si no, a la portada.
 */

/**
 * @param {Record<string, {alta?: string, ocasiones?: string[], reemplazo?: string, videos?: string[]}>} registro
 * @param {{slug: string, ocasiones: string[]}[]} publicados
 * @param {string} hoy  fecha ISO (YYYY-MM-DD)
 * @returns {{registro: object, redirecciones: {desde: string, hacia: string, motivo: string}[], avisos: string[]}}
 */
export function actualizarSlugs(registro, publicados, hoy) {
    const nuevo = structuredClone(registro ?? {});
    const activos = new Map(publicados.map((p) => [p.slug, p]));
    const avisos = [];

    for (const p of publicados) {
        const previo = nuevo[p.slug] ?? { alta: hoy };
        nuevo[p.slug] = { ...previo, ocasiones: [...p.ocasiones] };
    }

    const redirecciones = [];
    for (const [slug, dato] of Object.entries(nuevo)) {
        if (activos.has(slug)) {
            if (dato.reemplazo) avisos.push(`slug "${slug}" está publicado: se ignora su reemplazo "${dato.reemplazo}"`);
            continue;
        }
        let hacia = '/';
        let motivo = 'portada';
        const reemplazo = dato.reemplazo;
        if (reemplazo && activos.has(reemplazo)) {
            hacia = `/p/${reemplazo}/`;
            motivo = `reemplazo ${reemplazo}`;
        } else {
            if (reemplazo) avisos.push(`slug "${slug}": el reemplazo "${reemplazo}" no está publicado, se usa su ocasión`);
            const ocasion = (dato.ocasiones ?? [])[0];
            if (ocasion) {
                hacia = `/ocasion/${ocasion}/`;
                motivo = `ocasión ${ocasion}`;
            }
        }
        redirecciones.push({ desde: slug, hacia, motivo });
    }

    const ordenado = Object.fromEntries(Object.keys(nuevo).sort().map((k) => [k, nuevo[k]]));
    return { registro: ordenado, redirecciones, avisos };
}

/** Contenido de `_redirects` para Cloudflare Pages (302: el producto puede volver). */
export function textoRedirects(redirecciones) {
    const lineas = ['# ARCHIVO GENERADO por scripts/datos.mjs desde data/slugs.json: no editar a mano.'];
    for (const r of redirecciones) {
        lineas.push(`/p/${r.desde} ${r.hacia} 302`);
        lineas.push(`/p/${r.desde}/ ${r.hacia} 302`);
    }
    return lineas.join('\n') + '\n';
}
