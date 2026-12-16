// node test/konce.js   volné konce trubek: konec musí ležet u jiné trubky, zařízení, prostupu nebo nad střechou
'use strict'; const S = require('../src/stavitel.js'); globalThis.S3 = S; require('../modely/cernolice-tzb.js'); require('../modely/cernolice.js');
const TZB = /^(kanalizace|dest|voda|topeni|chlazeni|vzt|elektro|prirady)$/, TOL = .035, { hypot, max, min } = Math;
const usecka = (p, a, b) => { const d = [0, 1, 2].map(k => b[k] - a[k]), l = d[0] ** 2 + d[1] ** 2 + d[2] ** 2, t = l ? max(0, min(1, [0, 1, 2].reduce((s, k) => s + (p[k] - a[k]) * d[k], 0) / l)) : 0; return hypot(...[0, 1, 2].map(k => p[k] - a[k] - d[k] * t)); };
const volne = b => { const cile = b.prvky.filter(e => TZB.test(e.v) || e.v === 'vybaveni' || e.v === 'prostupy' || e.pripoj), o = [];
  const u = (p, t, r) => t.k === 'R' ? t.b.some((q, i) => i && usecka(p, t.b[i - 1], q) < t.r + r + TOL) : (R => [0, 1, 2].every(k => p[k] > R[k] - r - TOL && p[k] < R[k + 3] + r + TOL))(S.ramTvaru(t));
  for (const e of b.prvky.filter(e => TZB.test(e.v) && e.t.length === 1 && e.t[0].k === 'R')) for (const [n, p] of [['začátek', e.t[0].b[0]], ['konec', e.t[0].b.at(-1)]]) { if (e.konec || p[2] > 6.9) continue; if (!cile.some(c => c !== e && c.v !== 'prostupy' && c.t.some(t => (t.k !== 'R' || c.v === e.v || c.v === 'prirady' || e.v === 'prirady' || c.v === 'vybaveni' || c.m === 'zdroj') && u(p, t, e.t[0].r)))) o.push({ e, n, p }); }
  return o; };
module.exports = { volne };
if (require.main === module) { const b = S.model(), L = volne(b); for (const q of L) console.log(`${q.e.n}: ${q.n} (${Math.round(q.p[0] * 1000 + b.x0)}, ${Math.round(q.p[1] * 1000 + b.y0)}; ${q.p[2].toFixed(2)})`); console.log(`Volné konce: ${L.length}`); }
