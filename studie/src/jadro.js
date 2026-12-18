// Jádro: model stavby bez prohlížeče a bez závislostí. Jednotky: mm, x východ, y sever, z nahoru.
(function (G) {
  'use strict';
  const BUNKA = 4000; // hrana buňky prostorového indexu

  // ---------- Terén: výšková síť, do které se kope ----------
  class Teren {
    // pozemek = výšky po 1 m ze skutečného terénu; bez něj vznikne ukázkový kopec 60 × 60 m
    constructor(pozemek) {
      const S = pozemek ? pozemek.strana : 60, krok = 250, n = S * 4; this.max = -Infinity;
      this.n = n; this.krok = krok; this.pul = n * krok / 2;
      this.vrch = new Float32Array((n + 1) * (n + 1));
      this.dno = new Float32Array(n * n).fill(NaN); // NaN = nekopáno
      this.vykop = 0; // mm3
      const metr = pozemek ? (i, j) => pozemek.vysky[j * (S + 1) + i]
        : (i, j) => { const x = i - S / 2, y = j - S / 2; return 1000 * (x * 0.022 + y * 0.03 + Math.sin(x * 0.11) * 0.22 + Math.cos(y * 0.13 + x * 0.05) * 0.2); };
      for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
        const a = Math.min(S - 1, i >> 2), b = Math.min(S - 1, j >> 2), u = i / 4 - a, v = j / 4 - b;
        const z = (metr(a, b) * (1 - u) + metr(a + 1, b) * u) * (1 - v) + (metr(a, b + 1) * (1 - u) + metr(a + 1, b + 1) * u) * v;
        this.vrch[j * (n + 1) + i] = z; if (z > this.max) this.max = z;
      }
    }
    rohy(i, j) {
      const d = this.dno[j * this.n + i];
      if (d === d) return [d, d, d, d];
      const m = this.n + 1, o = j * m + i, v = this.vrch;
      return [v[o], v[o + 1], v[o + m + 1], v[o + m]];
    }
    puvodni(k) {
      const i = k % this.n, j = (k / this.n) | 0, m = this.n + 1, o = j * m + i, v = this.vrch;
      return (v[o] + v[o + 1] + v[o + m] + v[o + m + 1]) / 4;
    }
    // puvodni = výška před výkopy
    vyska(x, y, puvodni) {
      const fx = (x + this.pul) / this.krok, fy = (y + this.pul) / this.krok, i = Math.floor(fx), j = Math.floor(fy);
      if (i < 0 || j < 0 || i >= this.n || j >= this.n) return NaN;
      const m = this.n + 1, o = j * m + i, v = this.vrch, r = puvodni ? [v[o], v[o + 1], v[o + m + 1], v[o + m]] : this.rohy(i, j), a = fx - i, b = fy - j;
      return (r[0] * (1 - a) + r[1] * a) * (1 - b) + (r[3] * (1 - a) + r[2] * a) * b;
    }
    // Buňky, jejichž střed leží v obdélníku
    bunkyV(cx, cy, l, w, u) {
      const B = [], c = Math.cos(u), s = Math.sin(u), R = Math.hypot(l, w) / 2, k = this.krok;
      const od = v => Math.max(0, Math.floor((v - R + this.pul) / k)), po = v => Math.min(this.n - 1, Math.floor((v + R + this.pul) / k));
      for (let j = od(cy); j <= po(cy); j++) for (let i = od(cx); i <= po(cx); i++) {
        const dx = (i + 0.5) * k - this.pul - cx, dy = (j + 0.5) * k - this.pul - cy;
        if (Math.abs(dx * c + dy * s) > l / 2 || Math.abs(-dx * s + dy * c) > w / 2) continue;
        B.push(j * this.n + i);
      }
      return B;
    }
    stred(o) { return [((o % this.n) + 0.5) * this.krok - this.pul, (((o / this.n) | 0) + 0.5) * this.krok - this.pul]; }
    // Změny terénu jsou [buňka, předtím, potom]; NaN = původní terén
    navrhVykopu(cx, cy, l, w, u, z) {
      const zm = [];
      for (const o of this.bunkyV(cx, cy, l, w, u)) { const d = this.dno[o]; if ((d === d ? d : this.puvodni(o)) > z) zm.push([o, d, z]); }
      return zm;
    }
    navrhZasypu(cx, cy, l, w, u, z) {
      const zm = [];
      for (const o of this.bunkyV(cx, cy, l, w, u)) { const d = this.dno[o]; if (d === d && d < z) zm.push([o, d, z >= this.puvodni(o) - 1 ? NaN : z]); }
      return zm;
    }
    objemZmen(zm) {
      let v = 0;
      for (const [o, pred, po] of zm) v += (pred === pred ? pred : this.puvodni(o)) - (po === po ? po : this.puvodni(o));
      return v * this.krok * this.krok;
    }
    pouzij(zm, zpet) {
      const v = this.objemZmen(zm);
      this.vykop += zpet ? -v : v;
      for (const z of zm) this.dno[z[0]] = zpet ? z[1] : z[2];
    }
    paprsek(o, d, max) {
      let p = null, krok = 60;
      for (let t = 0; t <= max; t += krok) {
        const x = o[0] + d[0] * t, y = o[1] + d[1] * t, z = o[2] + d[2] * t, h = this.vyska(x, y);
        if (h === h && z <= h) {
          if (p === null) return null; // kamera je pod terénem
          let a = p, b = t;
          for (let i = 0; i < 16; i++) {
            const m = (a + b) / 2;
            if (o[2] + d[2] * m <= this.vyska(o[0] + d[0] * m, o[1] + d[1] * m)) b = m; else a = m;
          }
          const X = o[0] + d[0] * a, Y = o[1] + d[1] * a, hh = this.vyska(X, Y);
          return { t: a, x: X, y: Y, z: hh === hh ? hh : h };
        }
        p = t; krok = h === h ? Math.max(60, Math.min(2000, (z - h) * .4)) : 250; // vysoko nad terénem delší kroky
      }
      return null;
    }
  }

  // ---------- Geometrie prvků ----------
  // Liniový prvek: vztažná čára a→b, tloušťka na stranu `strana` (+1 vlevo, −1 vpravo)
  function osy(p) {
    const dx = p.b[0] - p.a[0], dy = p.b[1] - p.a[1], L = Math.hypot(dx, dy) || 1;
    const d = [dx / L, dy / L];
    return { L, d, n: [-d[1] * p.strana, d[0] * p.strana], u: Math.atan2(dy, dx) };
  }

  function telesaLinie(p, typ, otvory, posun) {
    const { L, d, n, u } = osy(p), od = p.zkrat[0], konec = L - p.zkrat[1], T = [];
    const kus = (s, e, z0, z1, navic) => {
      if (e - s < 0.5 || z1 - z0 < 0.5) return;
      const m = (s + e) / 2, o = (navic && navic.hl) || p.t, k = p.t / 2;
      T.push(Object.assign({ x: p.a[0] + d[0] * m + n[0] * k, y: p.a[1] + d[1] * m + n[1] * k, z: p.z + (z0 + z1) / 2,
        l: e - s, w: o, h: z1 - z0, u, barva: typ.barva, vzor: typ.vzor || 0 }, navic));
    };
    const ot = otvory.map((o, i) => ({ ...o, i, s: o.od - posun })).sort((a, b) => a.s - b.s);
    let x = od;
    for (const o of ot) {
      const s = Math.max(o.s, od), e = Math.min(o.s + o.sirka, konec);
      if (e <= s) continue;
      kus(x, s, 0, p.v); kus(s, e, 0, o.parapet); kus(s, e, o.parapet + o.vyska, p.v);
      x = e;
      if (p.rodic) continue;
      const r = 70, z0 = o.parapet, z1 = z0 + o.vyska, ram = { hl: 80, barva: o.barva, vzor: 0, otvor: o.i, vypln: true };
      kus(s, s + r, z0, z1, ram); kus(e - r, e, z0, z1, ram); kus(s + r, e - r, z1 - r, z1, ram);
      if (o.sklo) kus(s + r, e - r, z0, z0 + r, ram);
      kus(s + r, e - r, z0 + (o.sklo ? r : 0), z1 - r, o.sklo
        ? { hl: 30, barva: [150, 200, 225, 90], vzor: 0, sklo: true, otvor: o.i, vypln: true }
        : { hl: 45, barva: o.barva, vzor: 0, otvor: o.i, vypln: true });
    }
    kus(x, konec, 0, p.v);
    return T;
  }

  class Model {
    constructor() {
      this.typy = new Map(); this.naZmenu = () => {};
      this.vycisti();
    }
    vycisti(pozemek = null) {
      this.vize = null; this.pozemek = pozemek; this.teren = new Teren(pozemek); this.prvky = new Map(); this.cary = new Map(); this.telesa = new Map();
      this.seznamHmot = new Map(); this.seznamSituace = new Map(); this.bunky = new Map(); this.kde = new Map(); this.soucty = new Map();
      this.zpet = []; this.vpred = []; this.dalsi = 1; this.maxZ = 3000; this.faze = pozemek ? 'pozemek' : 'objem'; this.projekt = G.OpenStavby.novyProjekt();
    }
    typ(id) { return this.typy.get(id) || { id, nazev: id, barva: [200, 80, 200, 255] }; }

    spocitej(p) {
      const typ = this.typ(p.typ);
      if (p.druh === 'linie') {
        const rodic = p.rodic && this.prvky.get(p.rodic);
        return telesaLinie(p, typ, (rodic || p).otvory || [], p.posun || 0);
      }
      if (p.druh === 'hmota') return this.telesaHmoty(p);
      if (p.druh === 'situace') return []; // náčrt nemá těleso, kreslí se na papír a na terén
      if (p.druh === 'trubka') {
        const dx = p.b[0] - p.a[0], dy = p.b[1] - p.a[1], dz = p.b[2] - p.a[2], svisle = Math.abs(dz) > Math.hypot(dx, dy);
        return [{ x: (p.a[0] + p.b[0]) / 2, y: (p.a[1] + p.b[1]) / 2, z: (p.a[2] + p.b[2]) / 2,
          l: svisle ? p.d : Math.hypot(dx, dy), w: p.d, h: svisle ? Math.abs(dz) : p.d, u: svisle ? 0 : Math.atan2(dy, dx),
          barva: typ.barva, vzor: 0, valec: svisle ? 2 : 1 }];
      }
      return [{ x: p.x, y: p.y, z: p.z + p.h / 2, l: p.l, w: p.w, h: p.h, u: p.u || 0, barva: typ.barva, vzor: typ.vzor || 0 }];
    }

    vymery(p, T) {
      let objem = 0, plocha = 0;
      for (const t of T) if (!t.vypln) {
        objem += t.valec ? Math.PI * p.d * p.d / 4 * (t.valec === 2 ? t.h : t.l) : t.l * t.w * t.h;
        if (!t.valec) plocha += p.druh === 'linie' ? t.l * t.h : t.l * t.w;
      }
      return { ks: 1, objem: objem / 1e9, plocha: plocha / 1e6 };
    }
    pricti(p, T, zn) {
      const pridej = (typ, v) => {
        const s = this.soucty.get(typ) || { ks: 0, objem: 0, plocha: 0 };
        s.ks += zn * v.ks; s.objem += zn * v.objem; s.plocha += zn * v.plocha; this.soucty.set(typ, s);
      };
      pridej(p.typ, this.vymery(p, T));
      for (const o of p.otvory || []) pridej(o.typ, { ks: 1, objem: 0, plocha: o.sirka * o.vyska / 1e6 });
    }

    // ---------- Prostorový index ----------
    klic(i, j, k) { return ((i + 512) * 1024 + j + 512) * 1024 + k + 512; }
    vloz(p) {
      const T = this.spocitej(p), K = new Set();
      for (const t of T) {
        const c = Math.abs(Math.cos(t.u)), s = Math.abs(Math.sin(t.u)), rx = (t.l * c + t.w * s) / 2, ry = (t.l * s + t.w * c) / 2, f = v => Math.floor(v / BUNKA);
        t.id = p.id;
        for (let i = f(t.x - rx); i <= f(t.x + rx); i++) for (let j = f(t.y - ry); j <= f(t.y + ry); j++)
          for (let k = f(t.z - t.h / 2); k <= f(t.z + t.h / 2); k++) K.add(this.klic(i, j, k));
        if (t.z + t.h / 2 > this.maxZ) this.maxZ = t.z + t.h / 2;
      }
      for (const k of K) { let b = this.bunky.get(k); if (!b) this.bunky.set(k, b = new Set()); b.add(p.id); }
      if (p.druh === 'hmota') this.seznamHmot.set(p.id, p); else if (p.druh === 'situace') this.seznamSituace.set(p.id, p);
      this.prvky.set(p.id, p); this.telesa.set(p.id, T); this.kde.set(p.id, K); this.pricti(p, T, 1);
    }
    vyjmi(id) {
      const p = this.prvky.get(id);
      for (const k of this.kde.get(id)) { const b = this.bunky.get(k); b.delete(id); if (!b.size) this.bunky.delete(k); }
      this.pricti(p, this.telesa.get(id), -1);
      this.seznamHmot.delete(id); this.seznamSituace.delete(id); this.prvky.delete(id); this.telesa.delete(id); this.kde.delete(id);
    }
    vOkoli(x, y, z, r) {
      const S = new Set(), f = v => Math.floor(v / BUNKA);
      for (let i = f(x - r); i <= f(x + r); i++) for (let j = f(y - r); j <= f(y + r); j++) for (let k = f(z - r); k <= f(z + r); k++) {
        const b = this.bunky.get(this.klic(i, j, k)); if (b) for (const id of b) S.add(id);
      }
      return S;
    }

    // Leží na svislici [x, y] mezi z0 a z1 nějaké těleso?
    obsazeno(x, y, z0, z1, filtr) {
      const f = v => Math.floor(v / BUNKA);
      for (let k = f(z0); k <= f(z1); k++) for (const id of this.bunky.get(this.klic(f(x), f(y), k)) || []) {
        const q = this.prvky.get(id); if (q.druh === 'hmota' || filtr && !filtr(q)) continue; // objem je jen záměr, nic nenese
        for (const t of this.telesa.get(id)) {
          if (t.z - t.h / 2 > z1 - 1 || t.z + t.h / 2 < z0 + 1) continue;
          const c = Math.cos(t.u), s = Math.sin(t.u), X = x - t.x, Y = y - t.y;
          if (Math.abs(X * c + Y * s) < t.l / 2 + .5 && Math.abs(-X * s + Y * c) < t.w / 2 + .5) return true;
        }
      }
      return false;
    }

    paprsek(o, d, max, filtr) {
      const best = { t: max }, videno = new Set(), c = [0, 1, 2].map(i => Math.floor(o[i] / BUNKA));
      const kr = d.map(v => v > 0 ? 1 : -1), dt = d.map(v => Math.abs(BUNKA / v));
      const tm = [0, 1, 2].map(i => d[i] === 0 ? Infinity : ((c[i] + (d[i] > 0 ? 1 : 0)) * BUNKA - o[i]) / d[i]);
      for (let t = 0; t <= best.t;) {
        const b = this.bunky.get(this.klic(c[0], c[1], c[2]));
        if (b) for (const id of b) {
          if (videno.has(id)) continue; videno.add(id); if (filtr && !filtr(this.prvky.get(id))) continue;
          for (const q of this.telesa.get(id)) this.zasah(q, o, d, best);
        }
        const i = tm[0] < tm[1] ? (tm[0] < tm[2] ? 0 : 2) : (tm[1] < tm[2] ? 1 : 2);
        t = tm[i]; tm[i] += dt[i]; c[i] += kr[i];
      }
      if (!best.teleso) return null;
      return Object.assign(best, { x: o[0] + d[0] * best.t, y: o[1] + d[1] * best.t, z: o[2] + d[2] * best.t });
    }
    zasah(q, o, d, best) {
      const c = Math.cos(q.u), s = Math.sin(q.u), X = o[0] - q.x, Y = o[1] - q.y;
      const O = [X * c + Y * s, -X * s + Y * c, o[2] - q.z], D = [d[0] * c + d[1] * s, -d[0] * s + d[1] * c, d[2]], H = [q.l / 2, q.w / 2, q.h / 2];
      let a = -Infinity, b = Infinity, osa = 2, zn = 1;
      for (let i = 0; i < 3; i++) {
        if (Math.abs(D[i]) < 1e-9) { if (Math.abs(O[i]) > H[i]) return; continue; }
        let t1 = (-H[i] - O[i]) / D[i], t2 = (H[i] - O[i]) / D[i];
        if (t1 > t2) [t1, t2] = [t2, t1];
        if (t1 > a) { a = t1; osa = i; zn = D[i] > 0 ? -1 : 1; }
        if (t2 < b) b = t2;
      }
      if (a > b || b < 0) return;
      if (a < 0) { a = 0; osa = 2; zn = 1; } // začátek uvnitř = plocha řezu
      if (a < best.t) { best.t = a; best.teleso = q; best.osa = osa; best.zn = zn; }
    }

    // ---------- Napojení rohů: starší stěna roh drží, mladší se zkrátí nebo prodlouží ----------
    zkraceni(p, bez) {
      const me = osy(p);
      return [p.a, p.b].map((P, konec) => {
        const d = konec ? [-me.d[0], -me.d[1]] : me.d;
        for (const id of this.vOkoli(P[0], P[1], p.z + 10, 900)) {
          const q = this.prvky.get(id);
          if (!q || id === bez || id >= p.id || q.druh !== 'linie' || !q.rodic !== !p.rodic || Math.abs(q.z - p.z) > 1) continue;
          const naA = Math.hypot(q.a[0] - P[0], q.a[1] - P[1]) < 2, naB = Math.hypot(q.b[0] - P[0], q.b[1] - P[1]) < 2;
          if (!naA && !naB) continue;
          const o = osy(q), d2 = naA ? o.d : [-o.d[0], -o.d[1]];
          if (Math.abs(d[0] * d2[0] + d[1] * d2[1]) > 0.01) continue; // zatím jen pravé úhly
          const x = me.n[0] * d2[0] + me.n[1] * d2[1], y = o.n[0] * d[0] + o.n[1] * d[1];
          if (x > 0 && y > 0) return q.t;
          if (x < 0 && y < 0) return -q.t;
        }
        if (p.rodic) return 0;
        // Konec uvnitř kolmé starší stěny (příčka do T) se zkrátí k jejímu líci
        const kolma = q => q.druh === 'linie' && !q.rodic && q.id !== bez && q.id < p.id && Math.abs(q.z - p.z) < 1 && Math.abs(osy(q).d[0] * d[0] + osy(q).d[1] * d[1]) < .01;
        const X = P[0] + me.n[0] * p.t / 2, Y = P[1] + me.n[1] * p.t / 2, max = Math.min(1000, me.L);
        let s = 0; while (s < max && this.obsazeno(X + d[0] * (s + 1), Y + d[1] * (s + 1), p.z, p.z + 50, kolma)) s++;
        return s;
      });
    }

    // ---------- Příkazy se zpět/vpřed ----------
    pouzij(ops, zpet) {
      const zm = { pridane: [], smazane: [], bunky: [], cary: false };
      for (const o of zpet ? [...ops].reverse() : ops) {
        const pred = zpet ? o.po : o.pred, po = zpet ? o.pred : o.po;
        if (o.co === 'prvek') {
          if (pred) { this.vyjmi(pred.id); zm.smazane.push(pred.id); }
          if (po) { this.vloz(po); zm.pridane.push(po.id); }
        } else if (o.co === 'cara') {
          if (pred) this.cary.delete(pred.id); if (po) this.cary.set(po.id, po); zm.cary = true;
        } else if (o.co === 'projekt') { this.projekt = po; this.prepocitejHmoty(zm);
        } else { this.teren.pouzij(o.zmeny, zpet); for (const z of o.zmeny) zm.bunky.push(z[0]); zm.cary = true; }
      }
      if (!zm.hmoty && ops.some(o => o.co === 'prvek' && (o.pred || o.po).druh === 'hmota')) this.prepocitejHmoty(zm); // sousední atiky
      // Plášť přebírá otvory z rodiče, proto se po změně stěny přepočítá
      const hotovo = new Set(zm.pridane);
      for (const id of [...zm.pridane]) for (const d of this.deti(id)) if (!hotovo.has(d.id)) {
        hotovo.add(d.id); this.vyjmi(d.id); this.vloz(d); zm.smazane.push(d.id); zm.pridane.push(d.id);
      }
      this.naZmenu(zm);
    }
    proved(ops) { if (!ops.length) return false; this.pouzij(ops, false); this.zpet.push(ops); this.vpred = []; return true; }
    krokZpet() { const o = this.zpet.pop(); if (o) { this.pouzij(o, true); this.vpred.push(o); } return !!o; }
    krokVpred() { const o = this.vpred.pop(); if (o) { this.pouzij(o, false); this.zpet.push(o); } return !!o; }
    deti(id) {
      const p = this.prvky.get(id);
      return p && p.plaste ? p.plaste.map(i => this.prvky.get(i)).filter(Boolean) : [];
    }

    // ---------- Stavění ----------
    cara(a, b, z) { return this.proved([{ co: 'cara', po: { id: this.dalsi++, a, b, z } }]); }
    vykop(r, z) { const zm = this.teren.navrhVykopu(r.x, r.y, r.l, r.w, r.u, z); return zm.length ? this.proved([{ co: 'teren', zmeny: zm }]) : false; }
    // Vrátí zeminu nejvýš po původní terén; sloupce, kde už něco stojí, vynechá
    zasyp(r, z) {
      const zm = this.teren.navrhZasypu(r.x, r.y, r.l, r.w, r.u, z).filter(([o, d, po]) => { const [x, y] = this.teren.stred(o); return !this.obsazeno(x, y, d, po === po ? po : this.teren.puvodni(o)); });
      return zm.length ? this.proved([{ co: 'teren', zmeny: zm }]) : false;
    }

    // ---------- Základové pasy pod deskou ----------
    navrhPasu(deskaId, s, h) {
      const p = this.prvky.get(deskaId); if (!p || p.druh !== 'kvadr') return { chyba: 'Miř na základovou desku' };
      if (p.l <= 2 * s || p.w <= 2 * s) return { chyba: 'Deska je na tak široké pasy moc malá' };
      const c = Math.cos(p.u), n = Math.sin(p.u);
      const P = [[0, (p.w - s) / 2, p.l, s], [0, (s - p.w) / 2, p.l, s], [(p.l - s) / 2, 0, s, p.w - 2 * s], [(s - p.l) / 2, 0, s, p.w - 2 * s]]
        .map(([x, y, l, w]) => ({ x: p.x + x * c - y * n, y: p.y + x * n + y * c, z: p.z - h, l, w, h, u: p.u }));
      if (P.some(q => this.obsazeno(q.x, q.y, q.z, p.z))) return { chyba: 'Pod deskou už pasy jsou' };
      return { pasy: P };
    }
    // Jeden pas středem po čáře a→b; konce se zkrátí k pasům, do kterých narazí
    navrhPasu1(typ, deskaId, a, b, s, h) {
      const p = this.prvky.get(deskaId), L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (!p || L < 100) return { pasy: [] };
      const d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], uvnitr = t => this.obsazeno(a[0] + d[0] * t, a[1] + d[1] * t, p.z - h, p.z - 2, q => q.typ === typ);
      let z = 0, k = L; while (z < L && uvnitr(z + 1)) z += 5; while (k > z && uvnitr(k - 1)) k -= 5;
      if (k - z < 100) return { chyba: 'Tady už pas je' };
      const m = (z + k) / 2; return { pasy: [{ x: a[0] + d[0] * m, y: a[1] + d[1] * m, z: p.z - h, l: k - z, w: s, h, u: Math.atan2(d[1], d[0]) }] };
    }
    pasy(typ, P) {
      const Z = new Map(), ops = []; // rýhy se vykopou samy
      for (const q of P) for (const z of this.teren.navrhVykopu(q.x, q.y, q.l, q.w, q.u, q.z)) Z.set(z[0], z);
      if (Z.size) ops.push({ co: 'teren', zmeny: [...Z.values()] });
      for (const q of P) ops.push({ co: 'prvek', po: { id: this.dalsi++, druh: 'kvadr', typ, ...q } });
      return this.proved(ops);
    }
    kvadr(typ, r) { return this.proved([{ co: 'prvek', po: { id: this.dalsi++, druh: 'kvadr', typ, ...r } }]) && this.dalsi - 1; }
    novaStena(typ, a, b, z, t, v, strana) {
      const p = { id: this.dalsi, druh: 'linie', typ, a, b, z, t, v, strana, zkrat: [0, 0], otvory: [], plaste: [] };
      p.zkrat = this.zkraceni(p); return p;
    }
    stena(typ, a, b, z, t, v, strana) {
      if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 100) return false;
      const p = this.novaStena(typ, a, b, z, t, v, strana); this.dalsi++;
      return this.proved([{ co: 'prvek', po: p }]) && p.id;
    }
    // Deska materiálu na líc stěny. `venku` = líc na vztažné čáře
    novyPlast(typ, stenaId, venku, t) {
      const s = this.prvky.get(stenaId); if (!s || s.rodic || s.druh !== 'linie') return null;
      if (this.deti(s.id).some(d => d.venku === venku)) return null;
      const { d, n } = osy(s), k = s.zkrat;
      const p = { id: this.dalsi, druh: 'linie', typ, rodic: s.id, venku, z: s.z, v: s.v, t, zkrat: [0, 0], strana: venku ? -s.strana : s.strana, posun: 0, a: s.a, b: s.b };
      if (!venku) {
        p.posun = k[0];
        p.a = [s.a[0] + d[0] * k[0] + n[0] * s.t, s.a[1] + d[1] * k[0] + n[1] * s.t];
        p.b = [s.b[0] - d[0] * k[1] + n[0] * s.t, s.b[1] - d[1] * k[1] + n[1] * s.t];
      }
      p.zkrat = this.zkraceni(p); return p;
    }
    plast(typ, stenaId, venku, t) {
      const p = this.novyPlast(typ, stenaId, venku, t); if (!p) return false;
      const s = this.prvky.get(stenaId); this.dalsi++;
      return this.proved([{ co: 'prvek', po: p }, { co: 'prvek', pred: s, po: { ...s, plaste: [...s.plaste, p.id] } }]);
    }
    // Vrátí důvod, proč otvor nejde, nebo null
    chybaOtvoru(stenaId, o) {
      const s = this.prvky.get(stenaId); if (!s || s.druh !== 'linie') return 'Miř na stěnu';
      const L = osy(s).L;
      if (o.od < s.zkrat[0] + 99 || o.od + o.sirka > L - s.zkrat[1] - 99) return 'Otvor se nevejde: u kraje musí zbýt 100 mm';
      if (o.parapet + o.vyska > s.v - 99) return 'Otvor je na tuhle stěnu moc vysoký';
      if (s.otvory.some(q => o.od < q.od + q.sirka + 99 && q.od < o.od + o.sirka + 99)) return 'Tady už otvor je';
      return null;
    }
    otvor(stenaId, o) {
      if (this.chybaOtvoru(stenaId, o)) return false;
      const s = this.prvky.get(stenaId);
      return this.proved([{ co: 'prvek', pred: s, po: { ...s, otvory: [...s.otvory, o] } }]);
    }
    smaz(id, otvor) {
      const p = this.prvky.get(id); if (!p) return false;
      if (otvor !== undefined) return this.proved([{ co: 'prvek', pred: p, po: { ...p, otvory: p.otvory.filter((_, i) => i !== otvor) } }]);
      const ops = this.deti(id).map(d => ({ co: 'prvek', pred: d })), r = p.rodic && this.prvky.get(p.rodic);
      ops.push({ co: 'prvek', pred: p });
      if (r) ops.push({ co: 'prvek', pred: r, po: { ...r, plaste: r.plaste.filter(i => i !== id) } });
      // Sousedé v rozích převezmou roh
      const okoli = new Set(); if (p.druh === 'linie') for (const P of [p.a, p.b]) for (const s of this.vOkoli(P[0], P[1], p.z + 10, 900)) okoli.add(s);
      if (p.druh === 'linie') for (const b of this.kde.get(id)) for (const s of this.bunky.get(b)) okoli.add(s);
      for (const s of okoli) {
        const q = this.prvky.get(s);
        if (!q || s === id || q.druh !== 'linie' || ops.some(o => o.pred && o.pred.id === s)) continue;
        const zk = this.zkraceni(q, id);
        if (zk[0] !== q.zkrat[0] || zk[1] !== q.zkrat[1]) ops.push({ co: 'prvek', pred: q, po: { ...q, zkrat: zk } });
      }
      return this.proved(ops);
    }
    smazCaru(id) { const c = this.cary.get(id); return c ? this.proved([{ co: 'cara', pred: c }]) : false; }

    // Hromadné vložení bez historie (zátěžový test, načtení souboru)
    davka(P) { for (const p of P) { if (!p.id) p.id = this.dalsi++; else this.dalsi = Math.max(this.dalsi, p.id + 1); this.vloz(p); } for (const p of this.hmoty()) { this.vyjmi(p.id); this.vloz(p); } this.naZmenu({ vse: true }); }

    uloz() {
      const d = []; this.teren.dno.forEach((v, i) => { if (v === v) d.push([i, v]); });
      return { format: 'openstavby/0.2', jednotky: 'mm', faze: this.faze, projekt: this.projekt, prvky: [...this.prvky.values()].sort((a, b) => a.id - b.id), cary: [...this.cary.values()], vykop: d, pozemek: this.pozemek, ...(this.vize ? { vize: this.vize } : {}) };
    }
    nacti(o) {
      if (!o || !['openstavby/0.1', 'openstavby/0.2'].includes(o.format)) throw new Error('Neznámý formát souboru');
      this.vycisti(o.pozemek || null); this.vize = o.vize || null; // volný tvar odjinud, jen k prohlížení
      const z = this.projekt; this.projekt = { ...z, ...(o.projekt || {}), limity: { ...z.limity, ...((o.projekt || {}).limity || {}) } }; this.faze = o.faze || (o.prvky.length ? 'konstrukce' : this.faze);
      this.teren.pouzij(o.vykop.map(([i, v]) => [i, NaN, v]));
      for (const c of o.cary) { this.cary.set(c.id, c); this.dalsi = Math.max(this.dalsi, c.id + 1); }
      this.davka([...o.prvky].sort((a, b) => a.id - b.id));
    }
  }

  // ---------- Módy ----------
  const mody = [];
  G.OpenStavby = { Model, Teren, osy, mody, mod(id, nazev, registruj) { mody.push({ id, nazev, registruj }); } };
})(globalThis);
