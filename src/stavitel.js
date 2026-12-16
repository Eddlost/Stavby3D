// Stavitel: krátký zápis modelu. Půdorys v milimetrech jako ve výkresu (posunutý o počátek), výšky v metrech od ±0,000.
(function (root) {
'use strict';
const S = root.S3 || (typeof module !== 'undefined' ? require('./jadro.js') : {}), { abs, max, min } = Math;
class Stavba {
  constructor(o) { Object.assign(this, { nazev: '', x0: 0, y0: 0, prvky: [], mista: [], popisky: [], nalezy: [] }, o); this.poc = {}; this.vych = {}; this.dvereV = {}; }
  x(v) { return (v - this.x0) / 1000; } y(v) { return (v - this.y0) / 1000; }
  // Výchozí vrstva, materiál, fáze a zdroj pro prvky, které následují
  sada(o) { this.vych = { ...o }; return this; }
  pridej(n, tvary, o = {}) { const q = { ...this.vych, ...o }, v = q.v; if (!q.alt) this.poc[v] = (this.poc[v] || 0) + 1; const e = { id: q.alt || `${v}-${this.poc[v]}`, n, v, m: q.m, f: q.f, s: q.s || '', z: q.z || '', t: [].concat(tvary) }; if (q.volny) e.volny = true; if (q.kolem) e.kolem = q.kolem; if (q.konec) e.konec = true; if (q.pripoj) e.pripoj = true; if (q.dv) { e.dv = q.dv; e.zav = !!q.zav; } this.prvky.push(e); return e; }
  K(x0, y0, x1, y1, z0, z1) { return { k: 'K', b: [this.x(min(x0, x1)), this.y(min(y0, y1)), min(z0, z1), this.x(max(x0, x1)), this.y(max(y0, y1)), max(z0, z1)] }; }
  H(p, d, h) { return { k: 'H', p: p.map(q => [this.x(q[0]), this.y(q[1])]), d, h }; }
  X(p, od, po) { return { k: 'X', p: p.map(q => [this.y(q[0]), q[1]]), od: this.x(min(od, po)), do: this.x(max(od, po)) }; } // profil [y, z] podél X
  Y(p, od, po) { return { k: 'Y', p: p.map(q => [this.x(q[0]), q[1]]), od: this.y(min(od, po)), do: this.y(max(od, po)) }; } // profil [x, z] podél Y
  R(b, dn) { return { k: 'R', b: b.map(q => [this.x(q[0]), this.y(q[1]), q[2]]), r: dn / 2000 }; }
  kvadr(n, x0, y0, x1, y1, z0, z1, o) { return this.pridej(n, this.K(x0, y0, x1, y1, z0, z1), o); }
  trubka(n, b, dn, o) { return this.pridej(n, this.R(b, dn), o); }
  // Dveře mají dva prvky se stejným klíčem dv: otevřené křídlo (neblokuje chůzi) a zavřené
  dvere(klic, n, otevrene, zavrene, o, zavrit = false) { this.dvereV[klic] = zavrit; const z = { ...o, dv: klic }, a = (alt, zav) => this.pridej(n, zav ? zavrene : otevrene, { ...z, zav, volny: !zav, ...(alt ? { alt: `${klic}-${n}` } : {}) }); a(false, zavrit); a(true, !zavrit); }
  // Stěna podél osy ('x' nebo 'y') od–do, líce l0–l1, otvory [{ a, b, z0, z1 }]
  kusy(osa, l0, l1, od, po, z0, z1, otv = []) {
    const t = [], o = otv.filter(q => q.b > od && q.a < po && q.z1 > z0 && q.z0 < z1), r = [...new Set([od, po, ...o.flatMap(q => [max(od, q.a), min(po, q.b)])])].sort((a, b) => a - b);
    for (let i = 0; i + 1 < r.length; i++) { const a = r[i], b = r[i + 1], s = (a + b) / 2; if (b - a < 1) continue; let z = z0; for (const q of o.filter(q => q.a < s && q.b > s).sort((a, b) => a.z0 - b.z0)) { if (q.z0 - z > .001) t.push(osa === 'x' ? this.K(a, l0, b, l1, z, q.z0) : this.K(l0, a, l1, b, z, q.z0)); z = max(z, q.z1); } if (z1 - z > .001) t.push(osa === 'x' ? this.K(a, l0, b, l1, z, z1) : this.K(l0, a, l1, b, z, z1)); }
    return t;
  }
  stena(n, osa, l0, l1, od, po, z0, z1, otv, o) { const t = this.kusy(osa, l0, l1, od, po, z0, z1, otv); return t.length ? this.pridej(n, t, o) : null; }
  // Plocha spádovaná 2 % k bodu V (úžlabí pod 45°): vrací díly obdélníku s výškami v rozích
  spad(R, V, sklon = .02) {
    const rez = (p, f) => { const o = []; p.forEach((a, i) => { const b = p[(i + 1) % p.length], A = f(a), B = f(b); if (A >= 0) o.push(a); if (A > 0 && B < 0 || A < 0 && B > 0) { const k = A / (A - B); o.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]); } }); return o; }, [a, b, c, d] = R, r = [[a, b], [c, b], [c, d], [a, d]], u = q => q[0] - V[0], w = q => q[1] - V[1];
    return [[q => u(q) - w(q), q => u(q) + w(q)], [q => w(q) - u(q), q => -u(q) - w(q)], [q => w(q) - u(q), q => u(q) + w(q)], [q => u(q) - w(q), q => -u(q) - w(q)]].map(([f, g]) => rez(rez(r, f), g)).filter(p => p.length > 2 && abs(S.obsah(p)) > 100).map(p => ({ p, z: p.map(q => max(abs(u(q)), abs(w(q))) / 1000 * sklon) }));
  }
  vrstva(n, dily, d, h, o) { return this.pridej(n, dily.map(q => this.H(q.p, Array.isArray(d) || typeof d === 'number' ? q.z.map(() => d) : q.z.map(d), q.z.map(h))), o); }
  // Had podlahového topení v obdélníku
  had(R, z, roz = 150, okraj = 130) { const [a, b, c, d] = [R[0] + okraj, R[1] + okraj, R[2] - okraj, R[3] - okraj], p = []; let s = false; if (c - a >= d - b) for (let y = b; y <= d; y += roz) { p.push(s ? [c, y, z] : [a, y, z], s ? [a, y, z] : [c, y, z]); s = !s; } else for (let x = a; x <= c; x += roz) { p.push(s ? [x, d, z] : [x, b, z], s ? [x, b, z] : [x, d, z]); s = !s; } return p; }
  misto(n, x, y, z, smer = 0, sklon = 0, q = {}) { this.mista.push({ n, p: [this.x(x), this.y(y), z], smer, sklon, ...q }); }
  popisek(n, x, y, z) { this.popisky.push({ n, p: [this.x(x), this.y(y), z] }); }
  nalez(n, text, x, y, z) { this.nalezy.push({ n, text, p: [this.x(x), this.y(y), z] }); }
}
S.Stavba = Stavba; if (typeof module !== 'undefined') module.exports = S;
})(typeof window !== 'undefined' ? window : globalThis);
