// Tvary, trojúhelníky a hledání kolizí. Osa X na východ, Y na sever, Z nahoru, všechno v metrech.
// Tvary: K kvádr | H hranol nad půdorysem | X, Y profil vytažený po ose X nebo Y | R trubka | T terén
(function (root) {
'use strict';
const { abs, max, min, hypot, PI, cos, sin, sqrt, ceil, floor } = Math, S = root.S3 = root.S3 || {};
const obsah = p => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2;
const uvnitr2 = (p, x, y) => { let v = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const a = p[i], b = p[j]; if (a[1] > y !== b[1] > y && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) v = !v; } return v; };
const usi = p => { // trojúhelníky mnohoúhelníku (ořezávání uší), vrací trojice indexů proti směru hodin
  const ix = p.map((_, i) => i); if (obsah(p) < 0) ix.reverse(); const t = [], kr = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  for (let hl = 0; ix.length > 3 && hl < 5000; hl++) { let nic = true; for (let i = 0; i < ix.length; i++) { const A = ix[(i + ix.length - 1) % ix.length], B = ix[i], C = ix[(i + 1) % ix.length], a = p[A], b = p[B], c = p[C], k = kr(a, b, c); if (k < -1e-12) continue; if (k > 1e-12 && ix.some(q => q !== A && q !== B && q !== C && kr(a, b, p[q]) >= -1e-12 && kr(b, c, p[q]) >= -1e-12 && kr(c, a, p[q]) >= -1e-12 && !(hypot(p[q][0] - a[0], p[q][1] - a[1]) < 1e-9 || hypot(p[q][0] - c[0], p[q][1] - c[1]) < 1e-9))) continue; if (k > 1e-12) t.push([A, B, C]); ix.splice(i, 1); nic = false; break; } if (nic) break; }
  if (ix.length === 3) t.push(ix.slice()); return t;
};
const zv = (z, i) => Array.isArray(z) ? z[i] : z;
// Hranol jako seznam stěn: { b: body, n: normála } + hrany pro obrys
const steny = t => {
  const V = [], H = [];
  if (t.k === 'K') { const [a, b, c, d, e, f] = t.b, r = [[a, b], [d, b], [d, e], [a, e]]; return steny({ k: 'H', p: r, d: c, h: f }); }
  let hor, dol, p;
  if (t.k === 'H') { p = t.p; if (obsah(p) < 0) { const n = p.length, o = z => Array.isArray(z) ? z.slice().reverse() : z; return steny({ ...t, p: p.slice().reverse(), d: o(t.d), h: o(t.h) }); } hor = p.map((q, i) => [q[0], q[1], zv(t.h, i)]); dol = p.map((q, i) => [q[0], q[1], zv(t.d, i)]); }
  else if (t.k === 'X' || t.k === 'Y') { p = obsah(t.p) < 0 ? t.p.slice().reverse() : t.p; const na = s => p.map(q => t.k === 'X' ? [s, q[0], q[1]] : [q[0], s, q[1]]); const ot = t.k === 'Y'; hor = na(ot ? t.od : t.do); dol = na(ot ? t.do : t.od); }
  const tr = usi(p); for (const q of tr) { V.push([hor[q[0]], hor[q[1]], hor[q[2]]]); V.push([dol[q[0]], dol[q[2]], dol[q[1]]]); }
  for (let i = 0; i < p.length; i++) { const j = (i + 1) % p.length; V.push([dol[i], dol[j], hor[j]], [dol[i], hor[j], hor[i]]); H.push([hor[i], hor[j]], [dol[i], dol[j]], [dol[i], hor[i]]); }
  return { V, H };
};
const norm = (a, b, c) => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = hypot(...n) || 1; return [n[0] / l, n[1] / l, n[2] / l]; };
// Vydá trojúhelníky tvaru: vydej(bod, bod, bod, n1, n2, n3), hrana(bod, bod)
const trojuhelniky = (t, vydej, hrana) => {
  if (t.k === 'R') {
    const N = t.r > .04 ? 12 : t.r > .015 ? 8 : 5, kr = (c, u, w) => Array.from({ length: N }, (_, i) => { const a = i / N * 2 * PI, n = [0, 1, 2].map(k => u[k] * cos(a) + w[k] * sin(a)); return [[c[0] + n[0] * t.r, c[1] + n[1] * t.r, c[2] + n[2] * t.r], n]; });
    const ram = d => { const p = abs(d[2]) > .9 ? [1, 0, 0] : [0, 0, 1], u = [d[1] * p[2] - d[2] * p[1], d[2] * p[0] - d[0] * p[2], d[0] * p[1] - d[1] * p[0]], l = hypot(...u); u.forEach((_, i) => { u[i] /= l; }); return [u, [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]]]; };
    for (let i = 0; i + 1 < t.b.length; i++) { // koleno: přesah o poloměr a zaslepení, styk vypadá plný
      const a = t.b[i].slice(), b = t.b[i + 1].slice(), l = hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); if (l < 1e-6) continue; const d = [0, 1, 2].map(k => (b[k] - a[k]) / l); if (i) d.forEach((q, k) => { a[k] -= q * t.r * .7; }); if (i + 2 < t.b.length) d.forEach((q, k) => { b[k] += q * t.r * .7; });
      const [u, w] = ram(d), A = kr(a, u, w), B = kr(b, u, w), z = d.map(q => -q); for (let j = 0; j < N; j++) { const m = (j + 1) % N; vydej(A[j][0], A[m][0], B[m][0], A[j][1], A[m][1], B[m][1]); vydej(A[j][0], B[m][0], B[j][0], A[j][1], B[m][1], B[j][1]); vydej(a, A[m][0], A[j][0], z, z, z); vydej(b, B[j][0], B[m][0], d, d, d); }
    } return;
  }
  if (t.k === 'T') { const { xs, ys, z, dira, dno } = t, n = xs.length, P = (i, j) => [xs[i], ys[j], z[j * n + i]], je = (i, j) => i >= 0 && j >= 0 && i < n - 1 && j < ys.length - 1 && !dira[j * n + i];
    const N = (i, j) => { const a = P(max(0, i - 1), j), b = P(min(n - 1, i + 1), j), c = P(i, max(0, j - 1)), d = P(i, min(ys.length - 1, j + 1)); return norm([0, 0, 0], [b[0] - a[0], 0, b[2] - a[2]], [0, d[1] - c[1], d[2] - c[2]]); };
    for (let j = 0; j < ys.length - 1; j++) for (let i = 0; i < n - 1; i++) { if (!je(i, j)) continue; const a = P(i, j), b = P(i + 1, j), c = P(i + 1, j + 1), d = P(i, j + 1), na = N(i, j), nb = N(i + 1, j), nc = N(i + 1, j + 1), nd = N(i, j + 1); vydej(a, b, c, na, nb, nc); vydej(a, c, d, na, nc, nd); if (dno === undefined) continue;
      for (const [x, y, p, q, m] of [[i - 1, j, d, a, [-1, 0, 0]], [i + 1, j, b, c, [1, 0, 0]], [i, j - 1, a, b, [0, -1, 0]], [i, j + 1, c, d, [0, 1, 0]]]) if (!je(x, y)) { const D = x < 0 || y < 0 || x >= n - 1 || y >= ys.length - 1 ? dno : t.dnoDiry, pd = [p[0], p[1], D], qd = [q[0], q[1], D]; vydej(p, pd, qd, m, m, m); vydej(p, qd, q, m, m, m); } }
    return; }
  const { V, H } = steny(t); for (const [a, b, c] of V) { const n = norm(a, b, c); vydej(a, b, c, n, n, n); } if (hrana) for (const [a, b] of H) hrana(a, b);
};
const ramTvaru = t => { const o = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9], p = (x, y, z) => { o[0] = min(o[0], x); o[1] = min(o[1], y); o[2] = min(o[2], z); o[3] = max(o[3], x); o[4] = max(o[4], y); o[5] = max(o[5], z); };
  if (t.k === 'K') { p(t.b[0], t.b[1], t.b[2]); p(t.b[3], t.b[4], t.b[5]); } else if (t.k === 'H') t.p.forEach((q, i) => { p(q[0], q[1], zv(t.d, i)); p(q[0], q[1], zv(t.h, i)); }); else if (t.k === 'X') t.p.forEach(q => { p(t.od, q[0], q[1]); p(t.do, q[0], q[1]); }); else if (t.k === 'Y') t.p.forEach(q => { p(q[0], t.od, q[1]); p(q[0], t.do, q[1]); }); else if (t.k === 'R') t.b.forEach(q => { p(q[0] - t.r, q[1] - t.r, q[2] - t.r); p(q[0] + t.r, q[1] + t.r, q[2] + t.r); }); else if (t.k === 'T') { p(t.xs[0], t.ys[0], min(...t.z)); p(t.xs.at(-1), t.ys.at(-1), max(...t.z)); }
  return o; };
const rovina = (p, z, x, y) => { if (!Array.isArray(z)) return z; const a = p[0]; for (let i = 1; i + 1 < p.length; i++) { const b = p[i], c = p[i + 1], D = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); if (abs(D) < 1e-9) continue; const u = ((x - a[0]) * (c[1] - a[1]) - (y - a[1]) * (c[0] - a[0])) / D, v = ((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0])) / D; return z[0] + u * (z[i] - z[0]) + v * (z[i + 1] - z[0]); } return z[0]; };
const obsahuje = (t, x, y, z) => t.k === 'K' ? x > t.b[0] && y > t.b[1] && z > t.b[2] && x < t.b[3] && y < t.b[4] && z < t.b[5] : t.k === 'H' ? uvnitr2(t.p, x, y) && z > rovina(t.p, t.d, x, y) && z < rovina(t.p, t.h, x, y) : t.k === 'X' ? x > t.od && x < t.do && uvnitr2(t.p, y, z) : t.k === 'Y' ? y > t.od && y < t.do && uvnitr2(t.p, x, z) : false;
// Kolize: trubka v pevné konstrukci bez prostupu. pevne(e) a trubka(e) vybírají prvky, prostup = kvádr, ve kterém trubka smí být.
const kolize = (prvky, { pevne, trubka, prostup }, krok = .04) => {
  const P = prvky.filter(pevne).flatMap(e => e.t.map(t => ({ e, t, o: ramTvaru(t) }))), R = prvky.filter(prostup).flatMap(e => e.t.map(t => ({ t, o: ramTvaru(t) }))), v = new Map();
  const v6 = (o, x, y, z, r) => x > o[0] - r && y > o[1] - r && z > o[2] - r && x < o[3] + r && y < o[4] + r && z < o[5] + r;
  for (const e of prvky.filter(trubka)) for (const t of e.t) { if (t.k !== 'R') continue; const o = ramTvaru(t), bl = P.filter(q => q.o[0] < o[3] && q.o[3] > o[0] && q.o[1] < o[4] && q.o[4] > o[1] && q.o[2] < o[5] && q.o[5] > o[2]); if (!bl.length) continue;
    for (let i = 0; i + 1 < t.b.length; i++) { const a = t.b[i], b = t.b[i + 1], l = hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = max(1, ceil(l / krok)), s = hypot(b[0] - a[0], b[1] - a[1]) / (l || 1), r = t.r * .9;
      for (let j = 0; j <= n; j++) { const k = j / n, x = a[0] + (b[0] - a[0]) * k, y = a[1] + (b[1] - a[1]) * k, z = a[2] + (b[2] - a[2]) * k; if (R.some(q => v6(q.o, x, y, z, 0))) continue;
        for (const q of bl) if (v6(q.o, x, y, z, r) && (s > .3 ? [[0, 0, 0], [0, 0, r], [0, 0, -r]] : [[0, 0, 0], [r, 0, 0], [-r, 0, 0], [0, r, 0], [0, -r, 0]]).some(d => obsahuje(q.t, x + d[0], y + d[1], z + d[2]))) { const kl = e.id + '|' + q.e.id; const w = v.get(kl); if (w) w.delka += l / n; else v.set(kl, { trubka: e, pevny: q.e, bod: [x, y, z], delka: l / n }); } } } }
  return [...v.values()];
};
Object.assign(S, { obsah, uvnitr2, usi, trojuhelniky, ramTvaru, obsahuje, kolize, rovina, norm });
if (typeof module !== 'undefined') module.exports = S;
})(typeof window !== 'undefined' ? window : globalThis);
