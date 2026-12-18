// Situace: 2D náčrt na pozemku. Prvek je obdélník (dům, plocha), trasa (komunikace, zeď, síť) nebo kóta.
// Geometrie a bilance běží bez prohlížeče; kresli() potřebuje jen 2D plátno.
(function (G) {
  'use strict';
  const O = G.OpenStavby, { Model } = O;
  const uvnitr = (R, x, y) => { let v = false; for (const r of R) for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) v = !v; return v; };
  const delka = p => Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1]);
  const kTrase = (p, x, y) => { const dx = p.b[0] - p.a[0], dy = p.b[1] - p.a[1], t = Math.max(0, Math.min(1, ((x - p.a[0]) * dx + (y - p.a[1]) * dy) / (dx * dx + dy * dy || 1))); return [Math.hypot(p.a[0] + dx * t - x, p.a[1] + dy * t - y), t]; };
  const vObdelniku = (p, x, y, o = 0) => { const c = Math.cos(p.u), s = Math.sin(p.u), X = x - p.x, Y = y - p.y; return Math.abs(X * c + Y * s) <= p.l / 2 + o && Math.abs(-X * s + Y * c) <= p.w / 2 + o; };

  // Plocha sjednocení obdélníků v m2; pro stejné natočení přesně, jinak po 50 mm
  function sjednoceni(P) {
    if (!P.length) return 0; const u0 = P[0].u, q = Math.PI / 2, rovne = P.every(p => { const d = ((p.u - u0) % q + q) % q; return d < 1e-6 || q - d < 1e-6; }), c = rovne ? Math.cos(u0) : 1, s = rovne ? Math.sin(u0) : 0;
    const B = P.map(p => { const r = Model.prototype.rohyHmoty(p), X = r.map(b => b[0] * c + b[1] * s), Y = r.map(b => -b[0] * s + b[1] * c); return [Math.min(...X), Math.max(...X), Math.min(...Y), Math.max(...Y)]; });
    const D = i => { const S = B.flatMap(b => [b[i], b[i + 1]]).sort((a, b) => a - b); return rovne ? S : Array.from({ length: Math.ceil((S[S.length - 1] - S[0]) / 50) + 1 }, (_, k) => S[0] + k * 50); }, X = D(0), Y = D(2); let A = 0;
    for (let i = 0; i + 1 < X.length; i++) for (let j = 0; j + 1 < Y.length; j++) { const x = (X[i] + X[i + 1]) / 2, y = (Y[j] + Y[j + 1]) / 2; if (rovne ? B.some(b => x > b[0] && x < b[1] && y > b[2] && y < b[3]) : P.some(p => vObdelniku(p, x, y))) A += (X[i + 1] - X[i]) * (Y[j + 1] - Y[j]); }
    return A / 1e6;
  }

  Object.assign(Model.prototype, {
    situace() { return [...this.seznamSituace.values()].sort((a, b) => a.id - b.id); },
    budovy() { return this.situace().filter(p => this.typ(p.typ).role === 'budova'); },
    pridejDoSituace(p) { const n = { id: this.dalsi++, druh: 'situace', ...p }; return this.proved([{ co: 'prvek', po: n }]) && n.id; },
    uprav(id, zmena) { const p = this.prvky.get(id); return p ? this.proved([{ co: 'prvek', pred: p, po: { ...p, ...zmena } }]) : false; },
    // Prvek situace pod bodem: nejdřív tenké trasy a kóty, pak nejmenší plocha
    podBodem(x, y, tol) {
      let nej = null, m = Infinity;
      for (const p of this.situace()) if (p.tvar !== 'obdelnik') { const d = kTrase(p, x, y)[0], siroka = this.typ(p.typ).role === 'zpevnene'; if (d <= Math.max(tol, (p.sirka || 0) / 2) && d + (siroka ? 1e6 : 0) < m) { m = d + (siroka ? 1e6 : 0); nej = p; } }
      for (const p of this.situace()) if (p.tvar === 'obdelnik' && vObdelniku(p, x, y) && (m >= 1e6) && p.l * p.w < (nej && nej.tvar === 'obdelnik' ? nej.l * nej.w : Infinity)) nej = p;
      return nej;
    },
    bilanceSituace() {
      const S = this.situace(), T = p => this.typ(p.typ), B = this.budovy(), V = { prvku: S.length, zastavena: sjednoceni(B), zpevnena: 0, stani: S.filter(p => p.typ === 'stani').length, odstup: null, presah: false, pomer: null, nezpevnene: null, trasy: new Map() };
      for (const p of S) if (p.tvar === 'trasa') { const k = p.medium || T(p).nazev; V.trasy.set(k, (V.trasy.get(k) || 0) + delka(p) / 1000); }
      const Z = S.filter(p => ['zpevnene', 'zed'].includes(T(p).role)), { R } = this.hranice(), na = (p, x, y) => { if (p.tvar === 'obdelnik') return vObdelniku(p, x, y); const [d, t] = kTrase(p, x, y); return d <= p.sirka / 2 && (t > 0 && t < 1 || Z.some(q => q !== p && q.tvar === 'trasa' && [q.a, q.b].some(b => Math.hypot(b[0] - (t ? p.b : p.a)[0], b[1] - (t ? p.b : p.a)[1]) < 2))); };
      if (Z.length) {
        const X = [], Y = []; for (const p of Z) for (const b of p.tvar === 'obdelnik' ? this.rohyHmoty(p) : [p.a, p.b].flatMap(b => [[b[0] - p.sirka, b[1] - p.sirka], [b[0] + p.sirka, b[1] + p.sirka]])) { X.push(b[0]); Y.push(b[1]); }
        const x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y), s = Math.max(50, Math.sqrt((x1 - x0) * (y1 - y0) / 250000)); let n = 0;
        for (let y = y0 + s / 2; y < y1; y += s) for (let x = x0 + s / 2; x < x1; x += s) if (Z.some(p => na(p, x, y)) && !B.some(p => vObdelniku(p, x, y)) && (!R.length || uvnitr(R, x, y))) n++;
        V.zpevnena = n * s * s / 1e6;
      }
      if (this.pozemek) {
        const A = this.pozemek.vymera; V.pomer = V.zastavena / A * 100; V.nezpevnene = (A - V.zastavena - V.zpevnena) / A * 100;
        if (B.length) { const o = this.odstupy(1e9, B.map(p => this.rohyHmoty(p))); V.presah = B.some(p => this.rohyHmoty(p).some(b => !uvnitr(R, b[0], b[1]))); V.odstup = V.presah || !o.length ? 0 : o[0].d; }
      }
      return V;
    },
    // Vrstevnice původního terénu: [{ z v m n. m., hlavni, usecky }]
    vrstevnice() {
      const z0 = this.pozemek ? this.pozemek.z0 * 1000 : 0; if (this._vr && this._vr.t === this.teren) return this._vr.V;
      const T = this.teren, n = T.n / 4, m = T.n + 1, h = (i, j) => T.vrch[j * 4 * m + i * 4] + z0; let min = Infinity, max = -Infinity; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const v = h(i, j); if (v < min) min = v; if (v > max) max = v; }
      const krok = max - min > 25000 ? 1000 : 500, hl = max - min > 25000 ? 5000 : 1000, V = [];
      for (let z = Math.ceil(min / krok) * krok; z < max; z += krok) {
        const U = []; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
          const a = [h(i, j), h(i + 1, j), h(i + 1, j + 1), h(i, j + 1)], P = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], B = [];
          for (let k = 0; k < 4; k++) { const q = (k + 1) % 4; if (a[k] < z !== a[q] < z) { const t = (z - a[k]) / (a[q] - a[k]); B.push([(P[k][0] + (P[q][0] - P[k][0]) * t) * 1000 - T.pul, (P[k][1] + (P[q][1] - P[k][1]) * t) * 1000 - T.pul]); } }
          for (let k = 0; k + 1 < B.length; k += 2) U.push([B[k], B[k + 1]]);
        }
        V.push({ z: z / 1000, hlavni: z % hl === 0, usecky: U });
      }
      this._vr = { t: T, V }; return V;
    }
  });

  // ---------- Kreslení ----------
  const cz = (v, d) => v.toLocaleString('cs-CZ', { minimumFractionDigits: d, maximumFractionDigits: d });
  // T: x(mm), y(mm) → body plátna, k = bodů na mm, px = bodů na 1 obrazový bod, pis = výška písma v bodech
  function kresliPrvky(g, m, T, S, zvyrazni) {
    const { x: X, y: Y, k, px, pis } = T, typ = p => m.typ(p.typ), obrys = p => { g.beginPath(); m.rohyHmoty(p).forEach((b, i) => i ? g.lineTo(X(b[0]), Y(b[1])) : g.moveTo(X(b[0]), Y(b[1]))); g.closePath(); }, cara = p => { g.beginPath(); g.moveTo(X(p.a[0]), Y(p.a[1])); g.lineTo(X(p.b[0]), Y(p.b[1])); };
    const text = (t, x, y, u = 0, barva = '#111', v = pis) => { if (u > Math.PI / 2) u -= Math.PI; if (u <= -Math.PI / 2) u += Math.PI; g.save(); g.translate(x, y); g.rotate(-u); g.font = `600 ${v}px system-ui`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = v * .3; g.lineJoin = 'round'; g.strokeStyle = '#fffc'; g.strokeText(t, 0, 0); g.fillStyle = barva; g.fillText(t, 0, 0); g.restore(); };
    const r = role => S.filter(p => typ(p).role === role), rgb = (b, a = 1) => `rgba(${b.slice(0, 3)},${a})`; g.lineCap = 'round'; g.lineJoin = 'round';
    const Zt = r('zpevnene').filter(p => p.tvar === 'trasa'); // nejdřív obrysy všech, pak výplně, aby na sebe navazovaly
    const pruh = (p, sirka, barva, presah) => { // volný konec je rovný, v lomu se roh zaplní kruhem
      const L = delka(p) || 1, u = [(p.b[0] - p.a[0]) / L * presah, (p.b[1] - p.a[1]) / L * presah]; g.lineCap = 'butt'; g.lineWidth = sirka; g.strokeStyle = g.fillStyle = barva; g.beginPath(); g.moveTo(X(p.a[0]) - u[0], Y(p.a[1]) + u[1]); g.lineTo(X(p.b[0]) + u[0], Y(p.b[1]) - u[1]); g.stroke();
      for (const b of [p.a, p.b]) if (Zt.some(q => q !== p && [q.a, q.b].some(c => Math.hypot(c[0] - b[0], c[1] - b[1]) < 2))) { g.beginPath(); g.arc(X(b[0]), Y(b[1]), sirka / 2, 0, 7); g.fill(); }
      g.lineCap = 'round';
    };
    for (const p of Zt) pruh(p, p.sirka * k + 2 * px, '#555', px); for (const p of Zt) pruh(p, Math.max(px, p.sirka * k - px), rgb(typ(p).barva), -px / 2);
    for (const p of r('zpevnene')) if (p.tvar === 'obdelnik') { obrys(p); g.fillStyle = rgb(typ(p).barva); g.fill(); g.lineWidth = 1.2 * px; g.strokeStyle = '#555'; g.stroke(); if (p.typ === 'stani') text('P', X(p.x), Y(p.y), 0, '#333', pis * 1.3); }
    for (const p of r('budova')) { obrys(p); g.fillStyle = rgb(typ(p).barva); g.fill(); g.lineWidth = 2.2 * px; g.strokeStyle = '#111'; g.stroke(); }
    for (const p of r('zed')) { cara(p); g.lineCap = 'butt'; g.lineWidth = Math.max(2.5 * px, p.sirka * k); g.strokeStyle = '#222'; g.stroke(); g.lineCap = 'round'; }
    for (const p of r('sit')) { const s = typ(p).media[p.medium], L = delka(p) * k; cara(p); g.lineWidth = 2 * px; g.strokeStyle = s.barva; g.stroke(); const u = Math.atan2(p.b[1] - p.a[1], p.b[0] - p.a[0]), n = Math.max(1, Math.round(L / (pis * 9))); if (L > pis * 2) for (let i = 0; i < n; i++) { const t = (i + .5) / n; text(s.znak, X(p.a[0] + (p.b[0] - p.a[0]) * t), Y(p.a[1] + (p.b[1] - p.a[1]) * t), u, s.barva, pis * .95); } }
    for (const p of S) if (p.tvar === 'obdelnik' && typ(p).role !== 'zpevnene' || p.typ === 'plocha') {
      const c = Math.cos(p.u), s = Math.sin(p.u), o = pis * 1.1 / k, M = Math.min(p.l, p.w) * k; if (M < pis * 2.5) continue;
      if (T.koty) { text(cz(p.l / 1000, 2), X(p.x - (p.w / 2 - o) * s), Y(p.y + (p.w / 2 - o) * c), p.u); text(cz(p.w / 1000, 2), X(p.x - (p.l / 2 - o) * c), Y(p.y - (p.l / 2 - o) * s), p.u + Math.PI / 2); }
      if (M > pis * 5) { text(typ(p).nazev, X(p.x), Y(p.y) - pis * .6, 0, '#111', pis * 1.1); text(cz(p.l * p.w / 1e6, 1) + ' m²', X(p.x), Y(p.y) + pis * .7); }
    }
    if (T.koty) { for (const p of r('kota')) kota(p.a, p.b, '#111', cz(delka(p) / 1000, 2)); for (const o of T.odstupy || []) kota(o.a, o.b, o.spatne ? '#d02a1c' : '#0b2c6b', cz(o.d / 1000, 2)); }
    function kota(a, b, barva, t) { const x = X(a[0]), y = Y(a[1]), x2 = X(b[0]), y2 = Y(b[1]), u = Math.atan2(y - y2, x2 - x), z = 5 * px; g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); for (const [p, q] of [[x, y], [x2, y2]]) { g.moveTo(p - z * Math.cos(u + .785), q + z * Math.sin(u + .785)); g.lineTo(p + z * Math.cos(u + .785), q - z * Math.sin(u + .785)); } g.lineWidth = 1.3 * px; g.strokeStyle = barva; g.stroke(); text(t, (x + x2) / 2, (y + y2) / 2, u, barva); }
    for (const p of zvyrazni || []) { if (p.tvar === 'obdelnik') { obrys(p); g.fillStyle = '#ff8c1e33'; g.fill(); } else cara(p); g.lineWidth = 3 * px; g.strokeStyle = '#ff8c1e'; g.stroke(); }
  }
  // Celý list: papír, vrstevnice, katastr, okolní domy, náčrt
  function kresliList(g, m, T, o) {
    const { x: X, y: Y, k, px, pis, W, H } = T, p = m.pozemek, cesta = R => { g.beginPath(); for (const r of R) { r.forEach((b, i) => i ? g.lineTo(X(b[0]), Y(b[1])) : g.moveTo(X(b[0]), Y(b[1]))); g.closePath(); } };
    g.fillStyle = '#fbfaf6'; g.fillRect(0, 0, W, H);
    if (o.foto && p) { const h = p.strana * 500; g.globalAlpha = .55; g.drawImage(o.foto, X(-h), Y(h), 2 * h * k, 2 * h * k); g.globalAlpha = 1; }
    if (o.krok * k > 9 * px) { const c = Math.cos(o.uhel), s = Math.sin(o.uhel), R = Math.hypot(W, H) / k / 2, cx = o.stred[0] * c + o.stred[1] * s, cy = -o.stred[0] * s + o.stred[1] * c; g.beginPath(); for (const os of [0, 1]) for (let v = Math.ceil(((os ? cy : cx) - R) / o.krok) * o.krok, e = (os ? cy : cx) + R; v < e; v += o.krok) { const a = os ? [cx - R, v] : [v, cy - R], b = os ? [cx + R, v] : [v, cy + R]; g.moveTo(X(a[0] * c - a[1] * s), Y(a[0] * s + a[1] * c)); g.lineTo(X(b[0] * c - b[1] * s), Y(b[0] * s + b[1] * c)); } g.lineWidth = px; g.strokeStyle = '#0000000d'; g.stroke(); }
    for (const v of m.vrstevnice()) {
      g.beginPath(); let nej = null, d = Infinity; for (const [a, b] of v.usecky) { g.moveTo(X(a[0]), Y(a[1])); g.lineTo(X(b[0]), Y(b[1])); const q = Math.hypot(X(a[0]) - W * .5, Y(a[1]) - H * .82); if (q < d) { d = q; nej = [a, b]; } }
      g.lineWidth = (v.hlavni ? 1.1 : .8) * px; g.strokeStyle = v.hlavni ? '#b98a55' : '#d9bf9c'; g.stroke();
      if (v.hlavni && nej && d < H) { g.font = `500 ${pis * .9}px system-ui`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 3 * px; g.strokeStyle = '#fbfaf6'; g.strokeText(cz(v.z, 0), X(nej[0][0]), Y(nej[0][1])); g.fillStyle = '#9a6c38'; g.fillText(cz(v.z, 0), X(nej[0][0]), Y(nej[0][1])); }
    }
    if (p) {
      for (const d of o.domy) { cesta(d.rings); g.fillStyle = '#e6dcc8'; g.fill('evenodd'); g.lineWidth = px; g.strokeStyle = '#8d8069'; g.stroke(); }
      for (const q of p.parcely) if (!q.moje) { cesta(q.rings); g.lineWidth = px; g.strokeStyle = '#8a8a8a'; g.stroke(); }
      const { R, usecky } = m.hranice(), min = m.projekt.limity.odstup; // pruh, kam stavba nesmí
      if (min) { g.save(); cesta(R); g.clip('evenodd'); g.beginPath(); for (const [a, b] of usecky) { g.moveTo(X(a[0]), Y(a[1])); g.lineTo(X(b[0]), Y(b[1])); } g.lineCap = 'round'; g.lineWidth = min * 2000 * k; g.strokeStyle = '#d02a1c1c'; g.stroke(); g.restore(); }
    }
    g.lineCap = 'round'; for (const c of m.cary.values()) { g.beginPath(); g.moveTo(X(c.a[0]), Y(c.a[1])); g.lineTo(X(c.b[0]), Y(c.b[1])); g.lineWidth = 1.5 * px; g.strokeStyle = '#ff8214'; g.stroke(); }
    kresliPrvky(g, m, T, o.prvky, o.zvyrazni);
    if (p) {
      g.beginPath(); for (const [a, b] of m.hranice().usecky) { g.moveTo(X(a[0]), Y(a[1])); g.lineTo(X(b[0]), Y(b[1])); } g.lineWidth = 2.6 * px; g.strokeStyle = '#1e6edc'; g.stroke();
      for (const q of p.parcely) { const r = q.rings[0]; if (!r || !r.length) continue; let a = 0, x = 0, y = 0; r.forEach((b, i) => { const c = r[(i + 1) % r.length], s = b[0] * c[1] - c[0] * b[1]; a += s; x += (b[0] + c[0]) * s; y += (b[1] + c[1]) * s; }); if (!a || Math.abs(a) / 2 * k * k < 2000 * px * px) continue; g.font = `500 ${pis}px system-ui`; g.textAlign = 'center'; g.fillStyle = q.moje ? '#1e6edc' : '#777'; g.fillText(q.c, X(x / (3 * a)), Y(y / (3 * a))); }
    }
    for (const q of o.vybrane || []) { g.beginPath(); if (q.tvar === 'obdelnik') { m.rohyHmoty(q).forEach((b, i) => i ? g.lineTo(X(b[0]), Y(b[1])) : g.moveTo(X(b[0]), Y(b[1]))); g.closePath(); g.fillStyle = '#1e6edc22'; g.fill(); } else { g.moveTo(X(q.a[0]), Y(q.a[1])); g.lineTo(X(q.b[0]), Y(q.b[1])); } g.setLineDash([6 * px, 4 * px]); g.lineWidth = 2 * px; g.strokeStyle = '#1e6edc'; g.stroke(); g.setLineDash([]); }
    for (const u of o.uchopy || []) { const z = 4.5 * px; g.fillStyle = '#1e6edc'; g.fillRect(X(u.b[0]) - z, Y(u.b[1]) - z, 2 * z, 2 * z); g.lineWidth = px; g.strokeStyle = '#fff'; g.strokeRect(X(u.b[0]) - z, Y(u.b[1]) - z, 2 * z, 2 * z); }
    if (o.osa) { const [a, u, b] = o.osa, L = 3e5; g.beginPath(); g.moveTo(X(a[0] - L * Math.cos(u)), Y(a[1] - L * Math.sin(u))); g.lineTo(X(a[0] + L * Math.cos(u)), Y(a[1] + L * Math.sin(u))); g.setLineDash([8 * px, 5 * px]); g.lineWidth = 1.5 * px; g.strokeStyle = b; g.stroke(); g.setLineDash([]); }
    if (o.bod) { const x = X(o.bod.p[0]), y = Y(o.bod.p[1]), z = 8 * px; g.beginPath(); g.moveTo(x - z, y); g.lineTo(x + z, y); g.moveTo(x, y - z); g.lineTo(x, y + z); g.lineWidth = 2 * px; g.strokeStyle = o.bod.bod ? '#ff8c1e' : '#111'; g.stroke(); if (o.bod.bod) { g.beginPath(); g.arc(x, y, z, 0, 7); g.stroke(); } }
    const mer = [1, 2, 5, 10, 20, 50].find(v => v * 1000 * k > 90 * px) || 50, x = W - 24 * px - mer * 1000 * k, y = H - 26 * px; g.fillStyle = '#111'; g.fillRect(x, y, mer * 1000 * k, 4 * px); g.font = `600 ${pis}px system-ui`; g.textAlign = 'right'; g.fillText(mer + ' m', W - 24 * px, y - 9 * px);
  }
  Object.assign(O, { kresliList, kresliPrvky, sjednoceni });
})(globalThis);
