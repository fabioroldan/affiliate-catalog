// Registro de slugs: ningún slug publicado alguna vez puede quedar sin destino.
import assert from 'node:assert/strict';
import { actualizarSlugs, textoRedirects } from '../scripts/slugs.mjs';

const publicados = [{ slug: 'a', ocasiones: ['verano'] }, { slug: 'b', ocasiones: [] }];
const previo = {
    viejo: { alta: '2026-12-01', ocasiones: ['parrillero'], reemplazo: 'a' },
    'sin-reemplazo': { alta: '2026-12-01', ocasiones: ['reyes'] },
    'reemplazo-caido': { alta: '2026-12-01', ocasiones: ['verano'], reemplazo: 'no-existe' },
    huerfano: { alta: '2026-12-01' },
    a: { alta: '2026-12-02', ocasiones: [], videos: ['PUB09'] },
};
const { registro, redirecciones, avisos } = actualizarSlugs(previo, publicados, '2026-12-18');
const hacia = Object.fromEntries(redirecciones.map((r) => [r.desde, r.hacia]));

assert.equal(registro.b.alta, '2026-12-18', 'un slug nuevo se registra con la fecha de hoy');
assert.equal(registro.a.alta, '2026-12-02', 'la fecha de alta no cambia');
assert.deepEqual(registro.a.videos, ['PUB09'], 'se conservan los videos anotados a mano');
assert.deepEqual(registro.a.ocasiones, ['verano'], 'se actualizan las ocasiones');
assert.equal(hacia.viejo, '/p/a/', 'con reemplazo publicado va al reemplazo');
assert.equal(hacia['sin-reemplazo'], '/ocasion/reyes/', 'sin reemplazo va a su ocasión');
assert.equal(hacia['reemplazo-caido'], '/ocasion/verano/', 'si el reemplazo no está, va a su ocasión');
assert.equal(hacia.huerfano, '/', 'sin ocasión va a la portada');
assert.ok(!('a' in hacia) && !('b' in hacia), 'los publicados no se redirigen');
assert.ok(avisos.some((a) => a.includes('reemplazo-caido')), 'avisa del reemplazo caído');
assert.match(textoRedirects(redirecciones), /^\/p\/viejo\/ \/p\/a\/ 302$/m);
console.log('✅ registro de slugs: 11 ok');
