// Plochy řezu: průnik prvků s rovinou kolmou na osu. Vrací plochy k vybarvení, obrysy a smyčky pro zamíření.
(function (root) {
'use strict';
const S = root.S3 || (typeof module !== 'undefined' ? require('./jadro.js') : {}), { abs, max, min, hypot } = Math;
// pořadí vrstev: co je dál, leží v řezu navrchu (trubka v betonu)
const PORADI = ['teren', 'okoli', 'izolace', 'strecha', 'podlahy', 'fasada', 'klempir', 'zaklady', 'stropy', 'steny', 'schody', 'pricky', 'vyplne', 'vybaveni', 'prostupy', 'prirady'];
const rank = v => { const i = PORADI.indexOf(v); return i < 0 ? PORADI.length : i; }, KROK = .0004;
const DNO = -5; // spodní okraj zeminy v řezu
const smycky = seg => { // úsečky na uzavřené smyčky
  const m = new Map(), k = p => p[0] + ',' + p[1], o = []; seg.forEach((s, i) => { for (const p of s) { const q = k(p); m.has(q) ? m.get(q).push(i) : m.set(q, [i]); } }); const uz = new Uint8Array(seg.length);
  for (let i = 0; i < seg.length; i++) { if (uz[i]) continue; uz[i] = 1; const p = [seg[i][0]]; let t = seg[i][1]; const z = k(seg[i][0]); for (let h = 0; h < seg.length && k(t) !== z; h++) { p.push(t); const j = (m.get(k(t)) || []).find(q => !uz[q]); if (j === undefined) break; uz[j] = 1; t = k(seg[j][0]) === k(t) ? seg[j][1] : seg[j][0]; } if (p.length > 2) o.push(p); }
  return o.map(p => p.filter((b, i) => { const a = p[(i + p.length - 1) % p.length], c = p[(i + 1) % p.length]; return abs((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])) > 1e-10; })).filter(p => p.length > 2 && abs(S.obsah(p)) > 1e-8).map(p => S.obsah(p) < 0 ? p.reverse() : p);
};
const teren = (t, os, s) => { // zemina pod terénem až po DNO
  const { xs, ys, z, dira } = t, n = xs.length, o = [], Z = (i, j) => z[j * n + i], podJamou = -2.75;
  if (os === 2) { if (s < DNO) return o; for (let j = 0; j + 1 < ys.length; j++) for (let i = 0; i + 1 < n; i++) { const r = [[xs[i], ys[j]], [xs[i + 1], ys[j]], [xs[i + 1], ys[j + 1]], [xs[i], ys[j + 1]]]; if (dira[j * n + i]) { if (s < podJamou) o.push(r); continue; } const h = [Z(i, j), Z(i + 1, j), Z(i + 1, j + 1), Z(i, j + 1)], p = []; r.forEach((a, k) => { const l = (k + 1) % 4, A = h[k] - s, B = h[l] - s; if (A >= 0) p.push(a); if (A > 0 && B < 0 || A < 0 && B > 0) { const q = A / (A - B); p.push([a[0] + (r[l][0] - a[0]) * q, a[1] + (r[l][1] - a[1]) * q]); } }); if (p.length > 2 && S.obsah(p) > 1e-9) o.push(p); } return o; }
  const A = os ? ys : xs, B = os ? xs : ys; let a = -1; for (let i = 0; i + 1 < A.length; i++) if (s >= A[i] && s < A[i + 1]) a = i; if (a < 0) return o; const f = (s - A[a]) / (A[a + 1] - A[a]), h = b => os ? Z(b, a) * (1 - f) + Z(b, a + 1) * f : Z(a, b) * (1 - f) + Z(a + 1, b) * f;
  for (let b = 0; b + 1 < B.length; b++) { const d = os ? dira[a * n + b] : dira[b * n + a]; o.push([[B[b], DNO], [B[b + 1], DNO], [B[b + 1], d ? podJamou : h(b + 1)], [B[b], d ? podJamou : h(b)]]); } return o;
};
// rez: [nx, ny, nz, w], zachovaná je část dot <= w. plati(i) říká, které prvky se řežou.
const plochyRezu = (prvky, rez, plati) => {
  const os = rez[0] ? 0 : rez[1] ? 1 : 2, sm = rez[os], s = rez[3] * sm + 1.3e-6, [U, V] = [[1, 2], [0, 2], [0, 1]][os], D = [], C = [], L = [], hrany = new Map();
  const bod = (u, v, r) => { const p = [0, 0, 0]; p[os] = rez[3] * sm + sm * r; p[U] = u; p[V] = v; return p; };
  prvky.forEach((e, i) => {
    if (!plati(i) || e.ram[os] > s || e.ram[os + 3] < s) return; const r = rank(e.v), sm2 = [];
    for (const t of e.t) {
      if (t.k === 'T') { sm2.push(...teren(t, os, s)); continue; }
      const casti = t.k === 'R' ? t.b.slice(1).map((q, j) => ({ k: 'R', b: [t.b[j], q], r: t.r })) : [t];
      for (const c of casti) { const R = S.ramTvaru(c); if (R[os] > s || R[os + 3] < s) continue; const seg = []; S.trojuhelniky(c, (a, b, d) => { const x = []; for (let [p, q] of [[a, b], [b, d], [d, a]]) { if (p[os] < s === q[os] < s) continue; if (p[0] > q[0] || p[0] === q[0] && (p[1] > q[1] || p[1] === q[1] && p[2] > q[2])) [p, q] = [q, p]; const k = (s - p[os]) / (q[os] - p[os]); x.push([+(p[U] + (q[U] - p[U]) * k).toFixed(6), +(p[V] + (q[V] - p[V]) * k).toFixed(6)]); } if (x.length === 2 && (x[0][0] !== x[1][0] || x[0][1] !== x[1][1])) seg.push(x); }); sm2.push(...smycky(seg)); }
    }
    if (!sm2.length) return; const m = S.matIndex ? S.matIndex(e.m === 'trava' ? 'zemina' : e.m) : 0; L.push({ i, r, p: sm2 });
    // monolit je jeden celek: hrany mezi jeho díly se nekreslí
    const sk = e.m === 'beton' && /^(zaklady|steny|stropy)$/.test(e.v) ? 'monolit' : e.v === 'teren' ? 'zemina' : e.id; if (!hrany.has(sk)) hrany.set(sk, { r, tl: r > 13 ? .0015 : .003, i, m: new Map() }); const H = hrany.get(sk); H.r = max(H.r, r);
    for (const p of sm2) {
      for (const q of S.usi(p)) for (const j of q) D.push(...bod(p[j][0], p[j][1], r * KROK), p[j][0], p[j][1], m, i);
      p.forEach((a, j) => { const b = p[(j + 1) % p.length], l = hypot(b[0] - a[0], b[1] - a[1]); if (l < 1e-6) return; let d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], z = 1; if (d[0] < -1e-6 || abs(d[0]) <= 1e-6 && d[1] < 0) { d = [-d[0], -d[1]]; z = -1; } const n = a[0] * -d[1] + a[1] * d[0], k = `${Math.round(d[0] * 2000)},${Math.round(d[1] * 2000)},${Math.round(n * 2000)}`; if (!H.m.has(k)) H.m.set(k, { d, n, u: [] }); const t0 = a[0] * d[0] + a[1] * d[1], t1 = b[0] * d[0] + b[1] * d[1]; H.m.get(k).u.push([min(t0, t1), z], [max(t0, t1), -z]); });
    }
  });
  for (const H of hrany.values()) for (const { d, n, u } of H.m.values()) { // protisměrné hrany sousedních dílů se vyruší
    u.sort((a, b) => a[0] - b[0]); let c = 0; for (let j = 0; j + 1 < u.length; j++) { c += u[j][1]; const a = u[j][0], b = u[j + 1][0]; if (!c || b - a < 1e-5) continue; const P = (t, o) => bod(d[0] * t - d[1] * (n + o), d[1] * t + d[0] * (n + o), (H.r + .6) * KROK), w = H.tl, q = [P(a - w, -w), P(b + w, -w), P(b + w, w), P(a - w, w)]; for (const k of [0, 1, 2, 0, 2, 3]) D.push(...q[k], 0, 0, -1, H.i); C.push(...P(a, 0), ...P(b, 0)); } }
  L.sort((a, b) => b.r - a.r); return { plochy: new Float32Array(D), cary: new Float32Array(C), smycky: L, os, U, V };
};
Object.assign(S, { plochyRezu }); if (typeof module !== 'undefined') module.exports = S;
})(typeof window !== 'undefined' ? window : globalThis);
