// Objem stavby: hmoty v podlažích, bilance a odstupy. Bez prohlížeče, rozšiřuje Model z jadro.js.
// Hmota = obdélník + počet podlaží + posun podlahy v násobcích konstrukční výšky (−0,5 = o půl patra níž).
(function (G) {
  'use strict';
  const { Model, Teren } = G.OpenStavby, RAM = 300;

  // mm; nula = výška ±0,000 v souřadnicích modelu; zaklad = konstrukce pod podlahou
  const novyProjekt = () => ({ nazev: '', typ: 'rodinný dům', nula: 0, kv: 2850, kvPosledni: 2850, atika: 500, zaklad: 800,
    limity: { zastavenost: null, zastavenaMax: null, nezpevnene: null, vyska: null, odstup: null, podlazi: null, zdroj: '' } });

  const rohy = p => { const c = Math.cos(p.u), s = Math.sin(p.u); return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [p.x + (a * p.l * c - b * p.w * s) / 2, p.y + (a * p.l * s + b * p.w * c) / 2]); };
  const uvnitr = (R, x, y) => { let v = false; for (const r of R) for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) v = !v; return v; };
  const naUsecku = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1))); return [a[0] + dx * t, a[1] + dy * t]; };
  const kriz = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const protina = (a, b, c, d) => kriz(a, b, c) * kriz(a, b, d) < 0 && kriz(c, d, a) * kriz(c, d, b) < 0;
  // Nejkratší spojnice dvou úseček: [vzdálenost, bod na první, bod na druhé]
  function spojnice(a, b, c, d) {
    if (protina(a, b, c, d)) { const k = kriz(c, d, a) / (kriz(c, d, a) - kriz(c, d, b)), p = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; return [0, p, p]; }
    return [[a, naUsecku(a, c, d)], [b, naUsecku(b, c, d)], [naUsecku(c, a, b), c], [naUsecku(d, a, b), d]].map(([p, q]) => [Math.hypot(p[0] - q[0], p[1] - q[1]), p, q]).reduce((m, v) => v[0] < m[0] ? v : m);
  }

  Object.assign(Model.prototype, {
    hmoty() { return [...this.seznamHmot.values()].sort((a, b) => a.id - b.id); },
    // z = podlaha prvního podlaží, h = po horní líc nosné desky střechy, vrch = koruna atiky
    vyskyHmoty(p) { const P = this.projekt, z = P.nula + p.posun * P.kv, h = (p.n - 1) * P.kv + P.kvPosledni; return { z, h, strecha: z + h, vrch: z + h + P.atika }; },
    rohyHmoty: rohy,
    telesaHmoty(p) {
      const P = this.projekt, { z, h } = this.vyskyHmoty(p), T = [], pr = this.hmotyPruhledne;
      const kus = (dx, dy, l, w, z0, v, barva) => { if (v < 1 || l < 1 || w < 1) return; const c = Math.cos(p.u), s = Math.sin(p.u); T.push({ x: p.x + dx * c - dy * s, y: p.y + dx * s + dy * c, z: z0 + v / 2, l, w, h: v, u: p.u, barva: [...barva, pr ? 60 : 255], vzor: 0, sklo: pr, vypln: true }); };
      for (let i = 0; i < p.n; i++) kus(0, 0, p.l, p.w, z + i * P.kv, i < p.n - 1 ? P.kv : P.kvPosledni, i % 2 ? [229, 224, 215] : [240, 236, 228]);
      const A = [206, 200, 190], r = Math.min(RAM, p.l / 4, p.w / 4);
      for (const q of [-1, 1]) {
        for (const [a, b] of this.usekyAtiky(p, 1, q, r)) kus((a + b) / 2, q * (p.w - r) / 2, b - a, r, z + h, P.atika, A);
        for (const [a, b] of this.usekyAtiky(p, 0, q, r)) kus(q * (p.l - r) / 2, (a + b) / 2, r, b - a, z + h, P.atika, A);
      }
      kus(0, 0, p.l, p.w, z - P.zaklad, P.zaklad, [150, 141, 130]);
      return T;
    },

    // Překrývající se hmoty se stejnou střechou jsou jeden dům (tvar L, T): atika uvnitř překryvu se vynechá. Dotýkající se hmoty si atiku nechají.
    usekyAtiky(p, osa, zn, r) {
      const D = osa ? p.l : p.w, od = osa ? -D / 2 : -D / 2 + r, po = -od, s = this.vyskyHmoty(p).strecha, c = Math.cos(p.u), n = Math.sin(p.u), J = this.hmoty().filter(q => q.id !== p.id && Math.abs(this.vyskyHmoty(q).strecha - s) < 1).map(rohy); if (!J.length) return [[od, po]];
      const bod = (t, v) => { const X = osa ? t : zn * (p.l / 2 + v), Y = osa ? zn * (p.w / 2 + v) : t; return [p.x + X * c - Y * n, p.y + X * n + Y * c]; }, V = [], K = 10; let zac = null;
      for (let t = od; t <= po + K; t += K) {
        const m = Math.min(t + K / 2, po - .01), a = bod(m, 50), b = bod(m, -50), volno = t < po && !J.some(q => uvnitr([q], ...a) && uvnitr([q], ...b));
        if (volno && zac === null) zac = t; else if (!volno && zac !== null) { V.push([Math.max(od, zac - (zac > od ? r : 0)), Math.min(po, t + (t < po ? r : 0))]); zac = null; }
      }
      return V;
    },

    hmota(r) { const p = { id: this.dalsi++, druh: 'hmota', typ: 'hmota', ...r }; return this.proved([{ co: 'prvek', po: p }]) && p.id; },
    upravHmotu(id, zmena) { const p = this.prvky.get(id); return p && p.druh === 'hmota' ? this.proved([{ co: 'prvek', pred: p, po: { ...p, ...zmena } }]) : false; },
    nastavProjekt(zmena) { const po = { ...this.projekt, ...zmena, limity: { ...this.projekt.limity, ...(zmena.limity || {}) } }; return JSON.stringify(po) !== JSON.stringify(this.projekt) && this.proved([{ co: 'projekt', pred: this.projekt, po }]); },
    prepocitejHmoty(zm) { zm.hmoty = true; for (const p of this.hmoty()) { this.vyjmi(p.id); this.vloz(p); zm.smazane.push(p.id); zm.pridane.push(p.id); } },
    obnovHmoty() { const zm = { pridane: [], smazane: [], bunky: [], cary: false }; this.prepocitejHmoty(zm); this.naZmenu(zm); },

    // Tažení stěny hmoty: osa 0 = délka, 1 = šířka; protější stěna zůstane na místě
    tahStrany(p, osa, zn, rozmer) {
      const k = osa ? 'w' : 'l', d = (rozmer - p[k]) / 2 * zn, c = Math.cos(p.u), s = Math.sin(p.u);
      return { [k]: rozmer, x: p.x + (osa ? -s : c) * d, y: p.y + (osa ? c : s) * d };
    },

    // Hranice vlastního pozemku; společné hranice mezi vlastními parcelami se vynechají
    hranice() {
      if (!this.pozemek) return { R: [], usecky: [] };
      if (this._hr && this._hr.p === this.pozemek) return this._hr;
      const R = this.pozemek.parcely.filter(p => p.moje).flatMap(p => p.rings), usecky = [];
      for (const r of R) r.forEach((a, i) => { const b = r[(i + 1) % r.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1) return; const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, nx = -(b[1] - a[1]) / L * 100, ny = (b[0] - a[0]) / L * 100; if (!(uvnitr(R, mx + nx, my + ny) && uvnitr(R, mx - nx, my - ny))) usecky.push([a, b]); });
      return this._hr = { p: this.pozemek, R, usecky };
    },
    // Nejkratší odstup od každého úseku hranice, bez opakování stejného bodu hranice
    odstupy(dosah = 20000, H = this.hmoty().map(rohy)) {
      const V = [];
      for (const [c, d] of this.hranice().usecky) { let m = null; for (const r of H) r.forEach((a, i) => { const s = spojnice(a, r[(i + 1) % 4], c, d); if (!m || s[0] < m[0]) m = s; }); if (m && m[0] <= dosah) V.push({ d: m[0], a: m[1], b: m[2] }); }
      V.sort((a, b) => a.d - b.d); const W = [];
      for (const v of V) if (!W.some(w => Math.hypot(w.b[0] - v.b[0], w.b[1] - v.b[1]) < 1500 || Math.hypot(w.a[0] - v.a[0], w.a[1] - v.a[1]) < 10 && Math.hypot(w.b[0] - v.b[0], w.b[1] - v.b[1]) < 6000)) W.push(v);
      return W;
    },

    // Sjednocené plochy a objemy: překrývající se hmoty se nepočítají dvakrát
    bilance() {
      const P = this.projekt, H = this.hmoty().map(p => ({ p, ...this.vyskyHmoty(p), r: rohy(p) })), V = { hmot: H.length, zastavena: 0, hpp: 0, objem: 0, vyska: 0, podlazi: 0, presah: false, odstup: null, vykop: 0, pomer: null, presne: true };
      if (!H.length) return V;
      const u0 = H[0].p.u, q = Math.PI / 2, rovne = H.every(h => { const d = ((h.p.u - u0) % q + q) % q; return d < 1e-6 || q - d < 1e-6; }), c = Math.cos(u0), s = Math.sin(u0); V.presne = rovne;
      const O = H.map(h => { const X = h.r.map(([x, y]) => rovne ? x * c + y * s : x), Y = h.r.map(([x, y]) => rovne ? -x * s + y * c : y); return [Math.min(...X), Math.max(...X), Math.min(...Y), Math.max(...Y)]; });
      const deleni = i => { const S = O.flatMap(o => [o[i], o[i + 1]]).sort((a, b) => a - b); if (rovne) return S.filter((v, k) => !k || v - S[k - 1] > 1e-3); const a = S[0], n = Math.ceil((S[S.length - 1] - a) / 100); return Array.from({ length: n + 1 }, (_, k) => a + k * 100); };
      const X = deleni(0), Y = deleni(2);
      for (let i = 0; i + 1 < X.length; i++) for (let j = 0; j + 1 < Y.length; j++) {
        const x = (X[i] + X[i + 1]) / 2, y = (Y[j] + Y[j + 1]) / 2, N = H.filter((h, k) => rovne ? x > O[k][0] && x < O[k][1] && y > O[k][2] && y < O[k][3] : uvnitr([h.r], x, y)); if (!N.length) continue;
        const A = (X[i + 1] - X[i]) * (Y[j + 1] - Y[j]) / 1e6, pod = new Set(); V.zastavena += A;
        let h = 0, konec = -Infinity; for (const n of N.sort((a, b) => a.z - b.z)) { if (n.strecha > konec) { h += n.strecha - Math.max(n.z, konec); konec = n.strecha; } for (let k = 0; k < n.p.n; k++) pod.add(Math.round(n.z + k * P.kv)); }
        V.objem += A * h / 1000; V.hpp += A * pod.size;
      }
      V.podlazi = Math.max(...H.map(h => h.p.n));
      for (const h of H) h.r.forEach((a, i) => { const b = h.r[(i + 1) % 4], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 250); for (let k = 0; k <= n; k++) { const t = this.teren.vyska(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n, true); if (t === t) V.vyska = Math.max(V.vyska, h.vrch - t); } });
      const dno = new Map(); for (const h of H) for (const o of this.teren.bunkyV(h.p.x, h.p.y, h.p.l, h.p.w, h.p.u)) dno.set(o, Math.min(h.z - P.zaklad, dno.has(o) ? dno.get(o) : Infinity));
      for (const [o, z] of dno) V.vykop += Math.max(0, this.teren.puvodni(o) - z) * this.teren.krok ** 2 / 1e9;
      if (this.pozemek) {
        const { R, usecky } = this.hranice(); V.pomer = V.zastavena / this.pozemek.vymera * 100; V.odstup = Infinity;
        for (const h of H) h.r.forEach((a, i) => { if (!uvnitr(R, a[0], a[1])) V.presah = true; for (const [p, d] of usecky) { const v = spojnice(a, h.r[(i + 1) % 4], p, d)[0]; if (v < V.odstup) V.odstup = v; } });
        if (V.odstup < 1 || V.presah) V.odstup = 0;
      }
      return V;
    }
  });
  Object.assign(G.OpenStavby, { novyProjekt });
})(globalThis);
