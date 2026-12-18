// Ovládání: let, lišta 1–0, levé tlačítko bourá, pravé staví. Nástroje se mění podle fáze návrhu.
(function (G) {
  'use strict';
  const O = G.OpenStavby, { Zobrazeni, mat, osy } = O, $ = id => document.getElementById(id);
  const model = new O.Model(), bloky = [], ukaz = [], DOSAH = 400000;
  const cz = (v, d = 0) => v.toLocaleString('cs-CZ', { minimumFractionDigits: d, maximumFractionDigits: d });
  const nul = { ks: 0, objem: 0, plocha: 0 };

  // ---------- Rozhraní pro módy ----------
  const api = {
    model,
    typ: t => model.typy.set(t.id, t),
    blok(b) { b.hodn = {}; b.faze = b.faze || ['konstrukce']; for (const r of [b.q, b.h, b.p]) if (r) b.hodn[r.klic] = r.vychozi; model.typy.set(b.id, b); bloky.push(b); },
    ukazatel: (nazev, f, jed) => ukaz.push({ nazev, f, jed }),
    soucet: id => model.soucty.get(id) || nul
  };
  for (const m of O.mody) m.registruj(api);

  // ---------- Fáze návrhu ----------
  const FAZE = [['pozemek', 'Pozemek'], ['situace', 'Situace'], ['objem', 'Objem'], ['konstrukce', 'Konstrukce']], OBDELNIK = ['deska', 'vykop', 'hmota'], jeObd = b => OBDELNIK.includes(b.druh) || b.tvar === 'obdelnik';
  const PROHLIZENI = { id: '', druh: 'prohlizeni', hodn: {}, barva: [0, 0, 0, 0] }; // fáze bez nástrojů, jen se rozhlížíš
  // Ve 2D se pracuje jako v AutoCADu: bez nástroje se vybírá, nástroj běží do Esc nebo pravého tlačítka
  const VYBER = { id: 'vyber', druh: 'vyber', hodn: {}, barva: [0, 0, 0, 0] };
  const akt = () => plan.zap && vybiram ? (roz && roz.nastroj) || VYBER : sada[blok];
  let vybiram = false, vybrane = new Set(), okno = null, pan = null, jednou = false;
  let sada = [], minulaFaze = null;
  function nastavFazi(f) {
    const bylo = minulaFaze; minulaFaze = model.faze = f; sada = bloky.filter(b => b.faze.includes(f)); if (!sada.length) sada = [PROHLIZENI]; if (f === 'objem') sada.sort((a, b) => (a.id === 'cara') - (b.id === 'cara'));
    blok = 0; roz = null; psani = ''; vybrane.clear(); okno = null; vybiram = plan.zap; if (!!model.hmotyPruhledne !== (f === 'konstrukce')) { model.hmotyPruhledne = f === 'konstrukce'; if (model.hmoty().length) model.obnovHmoty(); } prekresliObjem(); vykaz(); lista();
    nakresliZdroj(); if (f === 'situace') { if (!plan.zap) prepniPlan(); if (bylo !== f || !bezi) vejdiPozemek(); } else if (bylo === 'situace') { if (plan.zap) prepniPlan(); nakresliPodklad(); }
  }
  // Půdorys na celou parcelu
  function vejdiPozemek() {
    const B = model.hranice().R.flat(), X = B.length ? B.map(b => b[0]) : [-model.teren.pul * .6, model.teren.pul * .6], Y = B.length ? B.map(b => b[1]) : X, sx = Math.max(...X) - Math.min(...X), sy = Math.max(...Y) - Math.min(...Y);
    plan.x = (Math.max(...X) + Math.min(...X)) / 2; plan.pul = Math.max(sy, sx / (innerWidth / innerHeight)) * .66; plan.y = (Math.max(...Y) + Math.min(...Y)) / 2 - plan.pul * .1;
  }

  // ---------- Stav ----------
  const kam = { x: -9000, y: -21000, z: 7500, yaw: 0.42, pit: -0.3 }, plan = { zap: false, x: 0, y: 0, pul: 14000 };
  const kl = new Set(), mys = { x: 0, y: 0 }, KROKY = [250, 500, 1000, 50];
  let blok = 0, modul = 0, uhel = 0, strana = 1, rez = Infinity, psani = '', roz = null, cil = null, hlaskaDo = 0, bezi = false, mereni = null, otocKus = 0, otocStenu = 1, zasypat = false, jedenPas = false, pruhledny = false, zadani = false, podklad = 0, domy = 0, foto = null, kopie = false, fotoPapir = false;
  let zob; try { zob = new Zobrazeni($('platno')); } catch (e) { $('chyba').textContent = 'Nejde spustit: ' + e.message; throw e; }

  function hlaska(t) { $('hlaska').textContent = t; $('hlaska').classList.add('je'); hlaskaDo = performance.now() + 2600; }

  // ---------- Model → obrazovka ----------
  function prekresliCary() {
    const T = [], min = model.projekt.limity.odstup;
    if (model.faze === 'objem') for (const o of odstupy) T.push(...telesoCary({ a: o.a, b: o.b, z: null }, min !== null && o.d < min * 1000 - 5 ? [225, 50, 40, 255] : [30, 110, 220, 255]));
    for (const c of model.cary.values()) T.push(...telesoCary(c, [255, 130, 20, 255]));
    zob.vymen(zob.kupy.cary, T);
  }
  // Plochy řezu: každé těleso, které rovina řezu protíná, dostane tmavé víčko
  function prekresliRez() {
    const D = [], V = [];
    if (rez < Infinity) for (const T of model.telesa.values()) for (const t of T) if (Math.abs(t.z - rez) < t.h / 2)
      (t.valec === 2 ? V : D).push({ ...t, z: rez - 1, h: 2, vzor: 0, barva: [...t.barva.slice(0, 3).map(c => Math.round(c * .42)), 255] });
    zob.vymen(zob.kupy.rez, D); zob.vymen(zob.kupy.rezV, V);
  }
  function telesoCary(c, barva) {
    const dx = c.b[0] - c.a[0], dy = c.b[1] - c.a[1], L = Math.hypot(dx, dy), u = Math.atan2(dy, dx), n = c.z === null ? Math.max(1, Math.ceil(L / 250)) : 1, T = [];
    for (let i = 0; i < n; i++) {
      const s = (i + .5) / n, x = c.a[0] + dx * s, y = c.a[1] + dy * s, h = c.z === null ? model.teren.vyska(x, y) : c.z;
      if (h === h) T.push({ x, y, z: h + 25, l: L / n + 10, w: 45, h: 30, u, barva });
    }
    return T;
  }
  // Odstupy, popisky a bilance objemu; počítá se jen při změně
  let odstupy = [], znacky = [], bil = null;
  function prekresliObjem() {
    const o = model.faze === 'objem', sit = model.faze === 'situace', min = model.projekt.limity.odstup; bil = o ? model.bilance() : sit ? model.bilanceSituace() : null; odstupy = o ? model.odstupy() : sit ? model.odstupy(20000, model.budovy().map(p => model.rohyHmoty(p))) : [];
    znacky = (sit ? [] : odstupy).map(v => { const x = (v.a[0] + v.b[0]) / 2, y = (v.a[1] + v.b[1]) / 2; return { x, y, z: (model.teren.vyska(x, y) || 0) + 300, t: cz(v.d / 1000, 2) + ' m', spatne: min !== null && v.d < min * 1000 - 5 }; });
    $('znacky').innerHTML = znacky.map(z => `<div class="${z.spatne ? 'spatne' : ''}">${z.t}</div>`).join(''); prekresliCary();
  }
  function umistiZnacky(vp) {
    [...$('znacky').children].forEach((e, i) => { const z = znacky[i], P = [z.x / 1000, z.y / 1000, z.z / 1000, 1], q = k => vp[k] * P[0] + vp[4 + k] * P[1] + vp[8 + k] * P[2] + vp[12 + k], w = q(3); let kryto = false;
      if (w > 0 && !plan.zap) { const o = [kam.x, kam.y, kam.z], v = [z.x - o[0], z.y - o[1], z.z - o[2]], D = Math.hypot(...v), p = model.paprsek(o, v.map(c => c / D || 1e-9), D); kryto = !!p && p.t < D - 200; }
      e.hidden = w <= 0 || kryto; if (w > 0) e.style.transform = `translate(${(q(0) / w + 1) / 2 * innerWidth}px,${(1 - q(1) / w) / 2 * innerHeight}px) translate(-50%,-50%)`; });
  }
  let ulozit = 0;
  model.naZmenu = z => {
    if (z.vse) { for (const id of [...zob.misto.keys()]) zob.smazPrvek(id); for (const [id, T] of model.telesa) zob.pridejPrvek(id, T); zob.teren(model.teren); prekresliCary(); if (z.pozemek !== false) nakresliPozemek(); }
    else {
      for (const id of z.smazane) zob.smazPrvek(id);
      for (const id of new Set(z.pridane)) if (model.telesa.has(id)) { zob.smazPrvek(id); zob.pridejPrvek(id, model.telesa.get(id)); }
      if (z.bunky.length) zob.teren(model.teren, z.bunky);
      if (z.cary) prekresliCary();
    }
    if (rez < Infinity || zob.kupy.rez.n) prekresliRez();
    if (z.vse) zob.vize(model.vize);
    if (z.vse) nastavFazi(model.faze); else { if (model.faze === 'objem' || model.faze === 'situace') prekresliObjem(); if (z.pridane.length || z.smazane.length) nakresliZdroj(); }
    vykaz(); clearTimeout(ulozit);
    if (model.prvky.size < 5000) ulozit = setTimeout(() => { try { localStorage.setItem('openstavby', JSON.stringify(model.uloz())); } catch { } }, 600);
  };

  // ---------- Skutečný pozemek: podklad terénu a okolní domy ----------
  const PODKLADY = ['snímek + katastr', 'katastr', 'bez podkladu'], DOMY = ['všechny', 'bez domů na parcele', 'žádné'];
  function nakresliPodklad() {
    const p = model.pozemek || { strana: model.teren.pul / 500, parcely: [] }, S = model.situace(); if (!S.length && (!model.pozemek || podklad === 2)) return zob.podklad(null);
    const B = Math.min(4096, zob.gl.getParameter(zob.gl.MAX_TEXTURE_SIZE)), c = document.createElement('canvas'), k = B / (p.strana * 1000), g = c.getContext('2d'), X = x => (x + p.strana * 500) * k, Y = y => (p.strana * 500 - y) * k; c.width = c.height = B;
    if (podklad === 0 && foto) g.drawImage(foto, 0, 0, B, B);
    const cesta = P => { g.beginPath(); for (const r of P.rings) { r.forEach((b, i) => i ? g.lineTo(X(b[0]), Y(b[1])) : g.moveTo(X(b[0]), Y(b[1]))); g.closePath(); } };
    g.lineJoin = 'round'; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (podklad < 2) for (const P of p.parcely) if (!P.moje) { cesta(P); g.lineWidth = 260 * k; g.strokeStyle = '#0008'; g.stroke(); g.lineWidth = 120 * k; g.strokeStyle = '#fff'; g.stroke(); }
    for (const P of p.parcely) if (P.moje) { cesta(P); g.fillStyle = '#ff8c1e22'; g.fill('evenodd'); g.lineWidth = 450 * k; g.strokeStyle = '#0009'; g.stroke(); g.lineWidth = 280 * k; g.strokeStyle = '#ff8c1e'; g.stroke(); }
    O.kresliPrvky(g, model, { x: X, y: Y, k, px: Math.max(1, 60 * k), pis: 900 * k, koty: false }, S);
    if (podklad < 2) for (const P of p.parcely) {
      const r = P.rings[0]; let a = 0, x = 0, y = 0; r.forEach((b, i) => { const q = r[(i + 1) % r.length], s = b[0] * q[1] - q[0] * b[1]; a += s; x += (b[0] + q[0]) * s; y += (b[1] + q[1]) * s; }); if (!a) continue;
      g.font = `600 ${(P.moje ? 2600 : 1700) * k}px system-ui`; g.lineWidth = 500 * k; g.strokeStyle = '#000b'; g.fillStyle = P.moje ? '#ffb066' : '#fff'; g.strokeText(P.c, X(x / (3 * a)), Y(y / (3 * a))); g.fillText(P.c, X(x / (3 * a)), Y(y / (3 * a)));
    }
    zob.podklad(c);
  }
  function nakresliPozemek() {
    const p = model.pozemek; nakresliPodklad(); zob.okoli(p && domy < 2 ? p.domy.filter(d => !domy || !d.moje) : []);
    nakresliZdroj();
  }
  function nakresliZdroj() {
    const p = model.pozemek; $('zdroj').hidden = !p; if (p) $('zdroj').innerHTML = `k. ú. <b>${p.ku}</b> · parcela <b>${p.cisla.join(', ')}</b> · ${cz(p.vymera)} m² · ${p.druhy.join(', ')}<br>±0,000 = ${cz(p.z0 + model.projekt.nula / 1000, 2)} m n. m. · <span id="vyska"></span><br>podklad <b>${model.faze === 'situace' ? (fotoPapir ? 'papír + snímek' : 'papír') : PODKLADY[podklad]}</b> <kbd>O</kbd> · domy <b>${DOMY[domy]}</b> <kbd>B</kbd> · ${p.zdroj}`;
  }
  async function stahniSnimek() {
    const p = model.pozemek; foto = null; if (!p) return;
    try { const s = await api.cuzk.snimek(p, Math.min(4096, p.strana * 20)); if (model.pozemek === p) { foto = s; nakresliPodklad(); } } catch { hlaska('Letecký snímek se nestáhl, terén a parcely fungují i bez něj'); }
  }
  function pohledNaPozemek() {
    const p = model.pozemek, r = p ? Math.min(60000, p.strana * 330) : 21000, z = model.teren.vyska(0, 0);
    Object.assign(kam, p ? { x: -r * .45, y: -r * .9, z: z + r * .55, yaw: .46, pit: -.5 } : { x: -9000, y: -21000, z: 7500, yaw: .42, pit: -.3 });
  }
  function novyPozemek(p) { roz = null; rez = Infinity; podklad = 0; domy = 0; model.vycisti(p); if (p) model.projekt.nazev = `${p.ku} ${p.cisla.join(', ')}`; model.naZmenu({ vse: true }); pohledNaPozemek(); lista(); return stahniSnimek(); }

  function vykazObjemu() {
    const l = model.projekt.limity, b = bil, R = (n, v, j, lim, spatne) => `<div class="${lim === null || lim === undefined ? '' : spatne ? 'ne' : 'ano'}"><span>${n}${lim === null || lim === undefined ? '' : ` <small>${lim}</small>`}</span><b>${v} ${j}</b></div>`;
    if (!b || !b.hmot) return '<p>Zatím žádná hmota</p>';
    return R('Zastavěná plocha', cz(b.zastavena, 1), 'm²', l.zastavenaMax === null ? null : `max. ${cz(l.zastavenaMax)}`, b.zastavena > l.zastavenaMax + 1e-6) + (b.pomer === null ? '' : R('Zastavěnost', cz(b.pomer, 1), '%', l.zastavenost === null ? null : `max. ${cz(l.zastavenost)}`, b.pomer > l.zastavenost + 1e-6))
      + R('Plocha podlaží', cz(b.hpp, 1), 'm²') + R('Objem nad podlahou', cz(b.objem, 0), 'm³') + R('Podlaží', b.podlazi, '', l.podlazi === null ? null : `max. ${l.podlazi}`, b.podlazi > l.podlazi)
      + R('Výška nad terénem', cz(b.vyska / 1000, 2), 'm', l.vyska === null ? null : `max. ${cz(l.vyska, 1)}`, b.vyska > l.vyska * 1000 + .5)
      + (b.odstup === null ? '' : R('Nejmenší odstup', cz(b.odstup / 1000, 2), 'm', l.odstup === null ? null : `min. ${cz(l.odstup, 1)}`, b.odstup < l.odstup * 1000 - 5))
      + R('Výkop pod domem', '≈ ' + cz(b.vykop, 0), 'm³') + (b.presah ? '<p class="ne">Hmota přesahuje hranici pozemku</p>' : '') + (Object.values(l).some(v => v !== null && v !== '') ? '' : '<p>Limity a podlaží: <kbd>P</kbd></p>');
  }
  function vykazSituace() {
    const l = model.projekt.limity, b = bil; if (!b) return '';
    const R = (n, v, j, lim, spatne) => `<div class="${lim === null || lim === undefined ? '' : spatne ? 'ne' : 'ano'}"><span>${n}${lim === null || lim === undefined ? '' : ` <small>${lim}</small>`}</span><b>${v} ${j}</b></div>`;
    return (model.pozemek ? R('Pozemek', cz(model.pozemek.vymera), 'm²') : '') + R('Dům a garáž', cz(b.zastavena, 1), 'm²', l.zastavenaMax === null ? null : `max. ${cz(l.zastavenaMax)}`, b.zastavena > l.zastavenaMax + 1e-6)
      + (b.pomer === null ? '' : R('Zastavěnost', cz(b.pomer, 1), '%', l.zastavenost === null ? null : `max. ${cz(l.zastavenost)}`, b.pomer > l.zastavenost + 1e-6)) + R('Zpevněné plochy', cz(b.zpevnena, 0), 'm²')
      + (b.nezpevnene === null ? '' : R('Nezpevněné', cz(b.nezpevnene, 1), '%', l.nezpevnene === null ? null : `min. ${cz(l.nezpevnene)}`, b.nezpevnene < l.nezpevnene - 1e-6))
      + (b.odstup === null ? '' : R('Nejmenší odstup', cz(b.odstup / 1000, 2), 'm', l.odstup === null ? null : `min. ${cz(l.odstup, 1)}`, b.odstup < l.odstup * 1000 - 5)) + (b.stani ? R('Stání', b.stani, '') : '')
      + [...b.trasy].map(([n, m]) => R(n[0].toUpperCase() + n.slice(1), cz(m, 1), 'm')).join('') + (b.presah ? '<p class="ne">Stavba přesahuje hranici pozemku</p>' : '') + '<p>Limity: <kbd>P</kbd></p>';
  }
  function vykaz() {
    if (model.faze === 'situace') { $('vykaz').innerHTML = vykazSituace(); return; }
    if (model.faze === 'objem') { $('vykaz').innerHTML = vykazObjemu(); return; }
    $('vykaz').innerHTML = ukaz.map(u => { const v = u.f(model); return Math.abs(v) < 0.005 ? '' : `<div><span>${u.nazev}</span><b>${cz(v, 2)} ${u.jed}</b></div>`; }).join('');
  }
  function lista() {
    $('lista').innerHTML = sada.filter(b => b !== PROHLIZENI).map((b, i) => `<div data-i="${i}" class="${i === blok && !(plan.zap && vybiram) ? 'ted' : ''}"><i style="background:rgb(${b.barva.slice(0, 3)})"></i><kbd>${(i + 1) % 10}</kbd><span>${b.nazev}</span></div>`).join('');
    const b = akt();
    const par = [[b.q, 'Q/E'], [b.h, 'H'], [b.p, 'Tab']].filter(([r]) => r).map(([r, k]) => `${r.nazev} <b>${r.ukaz ? r.ukaz(b.hodn[r.klic]) : cz(b.hodn[r.klic])}</b> <kbd>${k}</kbd>`);
    if (b.druh === 'presun') par.push(`<b>${kopie ? 'kopírovat' : 'přesunout'}</b> <kbd>X</kbd>`, 'jen po ose <kbd>Shift</kbd>', 'otočit <kbd>R</kbd>', ...(model.faze === 'objem' ? ['o půl patra <kbd>Q/E</kbd>'] : []));
    if (b.rozmer && b.druh === 'situace') par.push('otočit <kbd>X</kbd>');
    if (b.tvar === 'trasa' || b.tvar === 'kota') par.push('jen po ose <kbd>Shift</kbd>');
    if (b.druh === 'tah') par.push(model.faze === 'situace' ? 'táhne stranu nebo konec trasy' : 'táhne stranu nebo střechu');
    $('faze').innerHTML = FAZE.map(([id, n]) => `<button type="button" data-f="${id}" class="${id === model.faze ? 'ted' : ''}">${n}</button>`).join('') + '<kbd>F</kbd>';
    if (b === VYBER && sada[0] !== PROHLIZENI) par.push(vybrane.size ? `vybráno <b>${vybrane.size}</b>` : 'klikni na prvek nebo natáhni okno', 'smazat <kbd>Delete</kbd>', ...(model.faze === 'situace' ? ['přesunout <kbd>M</kbd>', 'kopírovat <kbd>C</kbd>'] : []));
    if (b.druh === 'stena') par.push('přehodit na druhou stranu čáry <kbd>X</kbd>');
    if (b.druh === 'vykop') par.push(`<b>${zasypat ? 'zasypat' : 'kopat'}</b> <kbd>X</kbd>`);
    if (b.druh === 'pas') par.push(`<b>${jedenPas ? 'jeden pas' : 'po obvodu desky'}</b> <kbd>X</kbd>`);
    if (b.druh === 'kus') par.push('otočit <kbd>X</kbd>');
    $('parametry').innerHTML = par.join(' · ');
    $('stav').innerHTML = `mřížka <b>${cz(KROKY[modul])}</b> <kbd>G</kbd> osy <b>${Math.round(uhel * 180 / Math.PI)}°</b> <kbd>R</kbd> <b>${plan.zap ? 'půdorys' : '3D'}</b> <kbd>V</kbd>${rez < Infinity ? ' <b>řez</b> <kbd>C</kbd>' : ''}${pruhledny ? ' <b>průhledný terén</b> <kbd>T</kbd>' : ''} nápověda <kbd>N</kbd>`;
  }

  // ---------- Paprsek a přichycení ----------
  const smer = () => [Math.sin(kam.yaw) * Math.cos(kam.pit), Math.cos(kam.yaw) * Math.cos(kam.pit), Math.sin(kam.pit)];
  function paprsek() {
    const W = innerWidth, H = innerHeight;
    if (plan.zap) { const m = plan.pul * 2 / H; return { o: [plan.x + (mys.x - W / 2) * m, plan.y - (mys.y - H / 2) * m, Math.min(rez, model.maxZ + 4000)], d: [0, 0, -1] }; }
    const o = [kam.x, kam.y, kam.z], d = smer();
    if (o[2] > rez && d[2] < 0) { const t = (rez - o[2]) / d[2]; for (let i = 0; i < 3; i++) o[i] += d[i] * t; }
    return { o, d };
  }
  function zamer() {
    if (model.faze === 'situace' && plan.zap) { // na papíře se míří rovnou do roviny
      const { o } = paprsek(), z = model.teren.vyska(o[0], o[1], true); cil = { x: o[0], y: o[1], z: z === z ? z : 0, o, d: [0, 0, -1], dal: plan.pul, prvek: model.podBodem(o[0], o[1], plan.pul * .012), svisla: false }; return;
    }
    const { o, d } = paprsek(), max = plan.zap ? 1e6 : DOSAH, p = model.paprsek(o, d, max, model.faze === 'objem' ? null : q => q.druh !== 'hmota');
    let t0 = 0; const strop = model.teren.max + 100;
    if (o[2] > strop && d[2] < 0) t0 = (strop - o[2]) / d[2];
    const t = model.teren.paprsek([o[0] + d[0] * t0, o[1] + d[1] * t0, o[2] + d[2] * t0], d, Math.min(max, p ? p.t - t0 + 50 : plan.zap ? 1e6 : DOSAH)); if (t) t.t += t0;
    const z = p && (!t || pruhledny || p.t <= t.t + 1) ? p : t;
    cil = z && { ...z, o, d, prvek: z.teleso ? model.prvky.get(z.teleso.id) : null, svisla: z.teleso && z.osa !== 2 };
    if (cil) cil.dal = plan.zap ? plan.pul : Math.hypot(kam.x - cil.x, kam.y - cil.y, kam.z - cil.z);
  }
  const doOs = (x, y) => [x * Math.cos(uhel) + y * Math.sin(uhel), -x * Math.sin(uhel) + y * Math.cos(uhel)];
  const zOs = (x, y) => [x * Math.cos(uhel) - y * Math.sin(uhel), x * Math.sin(uhel) + y * Math.cos(uhel)];
  // Terén se kope po 250 mm, jemnější krok by u výkopu ukazoval něco, co nevznikne
  const krok = () => akt().druh === 'vykop' ? Math.max(250, KROKY[modul]) : KROKY[modul];
  // Když pod stěnou leží deska jen na jedné straně čáry, stěna se postaví na desku
  function stranaSteny(a, b, z, t) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = [-(b[1] - a[1]) / L, (b[0] - a[0]) / L];
    const podpora = s => [.25, .5, .75].filter(q => model.obsazeno(a[0] + (b[0] - a[0]) * q + n[0] * s * t / 2, a[1] + (b[1] - a[1]) * q + n[1] * s * t / 2, z - 20, z)).length;
    const l = podpora(1), p = podpora(-1); return l === p ? strana : (l > p ? 1 : -1) * otocStenu;
  }
  function prichyt(x, y, z, dal, vynech) {
    const bez = new Set([].concat(vynech === undefined ? [] : vynech));
    const r = Math.min(700, Math.max(160, dal * .022)); let nej = null, co = '', m = r;
    const zkus = (P, c) => { const v = Math.hypot(P[0] - x, P[1] - y); if (v < m) { m = v; nej = [P[0], P[1]]; co = c; } };
    for (const c of model.cary.values()) { zkus(c.a, 'konec čáry'); zkus(c.b, 'konec čáry'); }
    if (model.pozemek) for (const P of model.pozemek.parcely) if (P.moje) for (const q of P.rings) for (const b of q) zkus(b, 'roh parcely');
    for (const p of model.situace()) if (!bez.has(p.id)) { if (p.tvar === 'obdelnik') for (const b of model.rohyHmoty(p)) zkus(b, 'roh: ' + model.typ(p.typ).nazev.toLowerCase()); else { zkus(p.a, 'konec trasy'); zkus(p.b, 'konec trasy'); } }
    for (const p of model.hmoty()) if (!bez.has(p.id)) for (const b of model.rohyHmoty(p)) zkus(b, 'roh hmoty');
    for (const id of model.vOkoli(x, y, z, 900)) {
      const p = model.prvky.get(id); if (p.rodic || model.typ(p.typ).druh === 'pas') continue;
      if (p.druh === 'linie') { zkus(p.a, 'roh stěny'); zkus(p.b, 'roh stěny'); }
      else if (p.druh === 'kvadr') { const c = Math.cos(p.u), s = Math.sin(p.u); for (const a of [-1, 1]) for (const b of [-1, 1]) zkus([p.x + (a * p.l * c - b * p.w * s) / 2, p.y + (a * p.l * s + b * p.w * c) / 2], 'roh desky'); }
    }
    if (!nej && model.faze === 'situace') { // hranice pozemku chytá po celé délce
      for (const [a, b] of model.hranice().usecky) { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy))), q = [a[0] + dx * t, a[1] + dy * t], v = Math.hypot(q[0] - x, q[1] - y); if (v < Math.min(m, r * .6)) { m = v; nej = q; co = 'na hranici'; } }
    }
    if (nej) return { p: nej, bod: true, co };
    const k = krok(), q = doOs(x, y); return { p: zOs(Math.round(q[0] / k) * k, Math.round(q[1] / k) * k), bod: false };
  }
  // Druhý bod leží v rovině prvního; jde i napsat rozměr na klávesnici
  // Shift drží pohyb v jedné ose pracovní mřížky; osu určí směr, kterým jsi šel víc
  const drzimOsu = () => kl.has('ShiftLeft') || kl.has('ShiftRight');
  function druhyBod() {
    const { o, d } = paprsek(); let t = (roz.z - o[2]) / d[2], x, y;
    if (!(t > 0) || t > 200000) { if (!roz.b) return null; return roz.b; }
    x = o[0] + d[0] * t; y = o[1] + d[1] * t;
    const obd = jeObd(akt()), cis = psani.split('x').map(Number);
    let s = prichyt(x, y, roz.z, plan.zap ? plan.pul : t, roz.ids || roz.id), v = doOs(s.p[0] - roz.a[0], s.p[1] - roz.a[1]);
    if (obd) { if (psani) { const m = doOs(x - roz.a[0], y - roz.a[1]); for (const i of [0, 1]) v[i] = (m[i] < 0 ? -1 : 1) * (cis[i] || Math.abs(v[i])); } }
    else {
      if (!s.bod || psani) { const m = psani ? doOs(x - roz.a[0], y - roz.a[1]) : v; for (const i of [0, 1]) if (Math.abs(m[i]) < Math.abs(m[1 - i]) * .08) m[i] = 0; v = m; }
      roz.osa2 = null; if (drzimOsu()) { const i = Math.abs(v[0]) >= Math.abs(v[1]) ? 0 : 1; v[1 - i] = 0; roz.osa2 = i; }
      if (akt().druh === 'presun' && psani.includes('x')) { const m = doOs(x - roz.a[0], y - roz.a[1]); v = [0, 1].map(i => (m[i] < 0 ? -1 : 1) * (cis[i] || 0)); } else
      if (cis[0]) { const L = Math.hypot(v[0], v[1]) || 1; v = [v[0] / L * cis[0], v[1] / L * cis[0]]; }
    }
    const b = zOs(v[0], v[1]); return roz.b = [roz.a[0] + b[0], roz.a[1] + b[1]].map(q => Math.round(q * 1000) / 1000);
  }
  function obdelnik(a, b) { const v = doOs(b[0] - a[0], b[1] - a[1]); return { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, l: Math.abs(v[0]), w: Math.abs(v[1]), u: uhel }; }

  // ---------- Náhled a stavění ----------
  // Vrátí { telesa, popis, chyba, postav } pro aktuální blok a zaměření
  function navrh() {
    if (akt() === PROHLIZENI) return {};
    if (akt() === VYBER) return navrhVyberu();
    if (model.faze === 'situace') return navrhSituace(akt());
    const b = akt(), h = b.hodn, pr = cil && cil.prvek, B = [...b.barva.slice(0, 3), 110];
    const tel = p => model.spocitej(p).map(t => ({ ...t, barva: B }));
    const kota = api.vyskovaKota, hp = pr && pr.druh === 'hmota' ? pr : null, bile = q => model.telesaHmoty(q).map(t => ({ ...t, sklo: false, barva: [255, 190, 110, 120] }));
    const popisHmoty = q => `${cz(q.l / 1000, 2)} × ${cz(q.w / 1000, 2)} m · ${q.n}× podlaží · podlaha ${kota(q.posun * model.projekt.kv)} · atika ${kota(model.vyskyHmoty(q).vrch - model.projekt.nula)}`;
    if (b.druh === 'tah') {
      if (!roz) {
        if (!hp) return { chyba: 'Miř na hmotu' };
        let osa = cil.osa, zn = cil.zn; const c = Math.cos(hp.u), s = Math.sin(hp.u), X = (cil.x - hp.x) * c + (cil.y - hp.y) * s, Y = -(cil.x - hp.x) * s + (cil.y - hp.y) * c;
        if (plan.zap) { osa = hp.l / 2 - Math.abs(X) < hp.w / 2 - Math.abs(Y) ? 0 : 1; zn = (osa ? Y : X) < 0 ? -1 : 1; } // v půdorysu bereme nejbližší stranu
        if (osa === 2 && zn < 0) return { chyba: 'Spodek se mění posunem podlahy, nástroj Přesunout a Q/E' };
        const V = model.vyskyHmoty(hp), q = osa === 0 ? [zn * hp.l / 2, 0, 60, hp.w] : osa === 1 ? [0, zn * hp.w / 2, hp.l, 60] : [0, 0, hp.l, hp.w];
        const n = osa === 2 ? [0, 0, 1] : osa ? [-s * zn, c * zn, 0] : [c * zn, s * zn, 0];
        return { telesa: [{ x: hp.x + q[0] * c - q[1] * s, y: hp.y + q[0] * s + q[1] * c, z: osa === 2 ? V.vrch + 30 : V.z + (V.h + model.projekt.atika) / 2, l: q[2], w: q[3], h: osa === 2 ? 60 : V.h + model.projekt.atika, u: hp.u, barva: [255, 150, 40, 130] }],
          popis: popisHmoty(hp), rada: osa === 2 ? 'pravé: chytit střechu, přidáš nebo ubereš podlaží' : 'pravé: chytit stranu', zacni: () => { roz = { tah: true, id: hp.id, osa, zn, n, g: [cil.x, cil.y, osa === 2 ? V.strecha : cil.z], z: cil.z }; psani = ''; } };
      }
      const q = model.prvky.get(roz.id); if (!q) { roz = null; return {}; }
      const { o, d } = paprsek(), w = roz.g.map((v, i) => v - o[i]), nd = roz.n.reduce((m, v, i) => m + v * d[i], 0), dn = roz.n.reduce((m, v, i) => m + v * w[i], 0), dw = d.reduce((m, v, i) => m + v * w[i], 0), jm = 1 - nd * nd;
      if (jm > .003) roz.s = (nd * dw - dn) / jm; let nova, cis = Number(psani);
      if (roz.osa === 2) { const P = model.projekt, n = cis || Math.max(1, Math.min(40, Math.round((model.vyskyHmoty(q).h + (roz.s || 0) - P.kvPosledni) / P.kv) + 1)); nova = { n }; }
      else {
        const k = roz.osa ? 'w' : 'l', stred = q.x * roz.n[0] + q.y * roz.n[1], K = krok(); let f = stred + q[k] / 2 + (roz.s || 0), nej = plan.zap ? plan.pul * .02 : 350, cilF = null;
        for (const m of model.hmoty()) if (m.id !== q.id) for (const b of model.rohyHmoty(m)) { const v = b[0] * roz.n[0] + b[1] * roz.n[1]; if (Math.abs(v - f) < nej) { nej = Math.abs(v - f); cilF = v; } }
        f = cilF === null ? Math.round(f / K) * K : cilF; nova = model.tahStrany(q, roz.osa, roz.zn, Math.max(500, Math.round(cis || f - stred + q[k] / 2)));
      }
      return { telesa: bile({ ...q, ...nova }), popis: popisHmoty({ ...q, ...nova }), rada: roz.osa === 2 ? 'pravé: potvrdit · číslo = počet podlaží · levé: zrušit' : 'pravé: potvrdit · číslo = nový rozměr v mm · levé: zrušit', postav: () => { const v = model.upravHmotu(q.id, nova); roz = null; return v; } };
    }
    if (b.druh === 'presun') {
      if (!roz) {
        if (!hp) return { chyba: 'Miř na hmotu' };
        const R = model.rohyHmoty(hp), i = R.map(b => Math.hypot(b[0] - cil.x, b[1] - cil.y)).reduce((m, v, i, A) => v < A[m] ? i : m, 0), u = Math.hypot(R[i][0] - cil.x, R[i][1] - cil.y) < Math.max(1200, cil.dal * .04), a = u ? R[i] : [cil.x, cil.y];
        return { telesa: [{ x: a[0], y: a[1], z: cil.z, l: 250, w: 250, h: 250, u: hp.u, barva: u ? [255, 210, 40, 240] : [255, 255, 255, 200] }], popis: popisHmoty(hp), rada: `pravé: chytit ${u ? 'za roh' : 'hmotu'} · Q/E: o půl patra`, zacni: () => { roz = { id: hp.id, a, z: cil.z, start: [1e9, 1e9], u: 0 }; psani = ''; } };
      }
      const q = model.prvky.get(roz.id), k = q && druhyBod(); if (!k) return {}; const n = posunuty(otoc(q, roz.a, roz.u), k[0] - roz.a[0], k[1] - roz.a[1]), V = bile(n);
      if (roz.osa2 !== null && roz.osa2 !== undefined) V.push({ x: roz.a[0], y: roz.a[1], z: roz.z + 40, l: 80000, w: 50, h: 50, u: uhel + roz.osa2 * Math.PI / 2, barva: roz.osa2 ? [40, 160, 70, 230] : [220, 50, 40, 230] });
      return { telesa: V, popis: popisPosunu(k) + (roz.u ? ` · otočeno ${cz(roz.u * 180 / Math.PI)}°` : '') + odstupS(kopie ? -1 : q.id, n, model.hmoty()), rada: `pravé: ${kopie ? 'položit kopii' : 'položit'} · Shift: po ose · R: otočit · čísla: 1250 nebo 1250 X 800`, postav: () => { const { id, druh, typ, ...z } = q, v = kopie ? model.hmota({ ...z, ...n }) : model.upravHmotu(q.id, n); roz = null; return v; } };
    }
    if (b.druh === 'plast') {
      const s = pr && (pr.rodic ? model.prvky.get(pr.rodic) : pr);
      if (!s || s.druh !== 'linie') return { chyba: 'Miř na stěnu' };
      const o = osy(s), venku = pr.rodic ? pr.venku : (cil.x - s.a[0]) * o.n[0] + (cil.y - s.a[1]) * o.n[1] < s.t / 2, p = model.novyPlast(b.id, s.id, venku, h.t);
      return p ? { telesa: tel(p), popis: `${b.nazev} ${h.t} mm`, postav: () => model.plast(b.id, s.id, venku, h.t) } : { chyba: 'Na téhle straně už izolant je' };
    }
    if (b.druh === 'otvor') {
      const s = pr && (pr.rodic ? model.prvky.get(pr.rodic) : pr);
      if (!s || s.druh !== 'linie') return { chyba: 'Miř na stěnu' };
      const o = osy(s), v = (cil.x - s.a[0]) * o.d[0] + (cil.y - s.a[1]) * o.d[1], k = Math.min(KROKY[modul], 250);
      const ot = { typ: b.id, od: Math.round((v - h.sirka / 2) / k) * k, sirka: h.sirka, vyska: h.vyska, parapet: h.parapet, sklo: b.sklo, barva: b.barva }, e = model.chybaOtvoru(s.id, ot), m = ot.od + ot.sirka / 2;
      return { telesa: [{ x: s.a[0] + o.d[0] * m + o.n[0] * s.t / 2, y: s.a[1] + o.d[1] * m + o.n[1] * s.t / 2, z: s.z + ot.parapet + ot.vyska / 2, l: ot.sirka, w: s.t + 400, h: ot.vyska, u: o.u, barva: e ? [220, 60, 50, 110] : [120, 190, 230, 110] }],
        popis: `${b.nazev} ${cz(ot.sirka)} × ${cz(ot.vyska)} · ${cz(ot.od)} od rohu`, chyba: e, postav: () => model.otvor(s.id, ot) };
    }
    if (b.druh === 'kus') {
      if (!cil || cil.svisla) return { chyba: 'Miř na vodorovnou plochu' };
      const s = prichyt(cil.x, cil.y, -1e7, 0).p, [l, w, v] = b.rozmer, r = { x: s[0], y: s[1], z: cil.z, l, w, h: v, u: uhel + otocKus };
      return { telesa: [{ ...r, z: r.z + v / 2, barva: B }], popis: `${b.nazev} ${cz(l)} × ${cz(w)}`, postav: () => model.kvadr(b.id, r) };
    }
    if (b.druh === 'zemina') {
      if (!cil || cil.teleso) return { chyba: 'Miř na terén' };
      const r = lopata(), z = Math.round((cil.z + h.vrstva) / 250) * 250, jde = model.teren.navrhZasypu(r.x, r.y, r.l, r.w, r.u, z).length;
      return { telesa: [{ ...r, z: cil.z + h.vrstva / 2, h: h.vrstva, barva: jde ? B : [200, 90, 60, 60] }], popis: jde ? 'vrátit zeminu' : '', rada: jde ? 'pravé: nasypat · levé: vykopat' : 'levé: vykopat', chyba: jde ? null : 'Tady není co zasypat, terén je původní', postav: () => model.zasyp(r, z) };
    }
    if (b.druh === 'pas') {
      const d = roz ? model.prvky.get(roz.deska) : pr && model.typ(pr.typ).druh === 'deska' ? pr : null; if (!d) return { chyba: 'Miř na základovou desku' };
      let n; if (!jedenPas) n = model.navrhPasu(d.id, h.s, h.v);
      else if (roz) { const k = druhyBod(); n = k ? model.navrhPasu1(b.id, d.id, roz.a, k, h.s, h.v) : { pasy: [] }; }
      if (n) return { telesa: (n.pasy || []).map(q => ({ ...q, z: q.z + q.h / 2, barva: [255, 170, 60, 120] })), chyba: n.chyba, popis: n.pasy && n.pasy.length ? `${jedenPas ? cz(n.pasy[0].l) + ' mm · ' : ''}pas ${cz(h.s)} × ${cz(h.v)}` : '', rada: jedenPas ? 'pravé: konec pasu · levé: zrušit' : 'pravé: pasy po obvodu, rýhy se vykopou samy', postav: () => { const o = n.pasy.length && model.pasy(b.id, n.pasy); if (o) roz = null; return o; } };
    }
    if (b.druh === 'hmota' && !roz && cil) {
      const d = model.budovy().find(p => Math.abs((cil.x - p.x) * Math.cos(p.u) + (cil.y - p.y) * Math.sin(p.u)) < p.l / 2 && Math.abs(-(cil.x - p.x) * Math.sin(p.u) + (cil.y - p.y) * Math.cos(p.u)) < p.w / 2);
      if (d && !hp && !model.hmoty().some(m => Math.hypot(m.x - d.x, m.y - d.y) < 10 && Math.abs(m.l - d.l) < 10)) { const q = { x: d.x, y: d.y, l: d.l, w: d.w, u: d.u, n: h.n, posun: h.posun }; return { telesa: bile(q), popis: popisHmoty(q), rada: 'pravé: vytáhnout hmotu z půdorysu', postav: () => model.hmota(q) }; }
    }
    if (!roz) {
      if (!cil) return { chyba: 'Moc daleko' };
      let z = cil.teleso ? cil.z : Math.round(cil.z / 50) * 50;
      if (b.druh === 'stena' && pr && pr.druh === 'linie') z = pr.z; // příčka od stěny stojí na podlaze, ne na koruně
      else if (cil.svisla && pr) z = b.druh === 'deska' && pr.druh === 'linie' ? pr.z + pr.v : pr.z;
      const s = prichyt(cil.x, cil.y, z, cil.dal), naTerenu = !cil.teleso;
      const v = Math.max(180, Math.min(900, cil.dal * .03)), c = s.bod ? [255, 210, 40, 255] : [255, 255, 255, 230], q = { x: s.p[0], y: s.p[1], z: z + 20, h: 20, barva: c }; // kříž v místě, kde prvek opravdu začne
      return { telesa: [{ ...q, l: v, w: v * .12, u: uhel }, { ...q, l: v * .12, w: v, u: uhel }], popis: s.bod ? s.co : '', rada: `pravé: ${{ cara: 'začátek čáry', stena: 'začátek stěny', deska: 'první roh desky', hmota: 'první roh hmoty', vykop: zasypat ? 'první roh zásypu' : 'první roh výkopu', pas: 'začátek pasu' }[b.druh]}`,
        zacni: () => { roz = { a: s.p, z, naTerenu, start: s.p, deska: pr && pr.id, posun: hp && !cil.svisla ? (model.vyskyHmoty(hp).strecha - model.projekt.nula) / model.projekt.kv : null }; psani = ''; otocStenu = 1; } };
    }
    const k = druhyBod(), rada = jeObd(b) ? 'pravé: druhý roh · levé: zrušit · Tab: zadat čísla' : 'pravé: konec · levé: ukončit · Tab: zadat čísla'; if (!k) return { rada };
    const L = Math.hypot(k[0] - roz.a[0], k[1] - roz.a[1]);
    const dal = () => { if (Math.hypot(k[0] - roz.start[0], k[1] - roz.start[1]) < 2) roz = null; else roz = { ...roz, a: k, b: null }; };
    if (b.druh === 'cara') { const c = { a: roz.a, b: k, z: roz.naTerenu ? null : roz.z }; return { telesa: telesoCary(c, [255, 170, 60, 230]), rada, popis: `${cz(L)} mm`, postav: () => L > 1 && model.cara(c.a, c.b, c.z) && (dal(), true) }; }
    if (b.druh === 'stena') {
      if (L < 100) return { rada };
      const st = stranaSteny(roz.a, k, roz.z, h.t), p = model.novaStena(b.id, roz.a, k, roz.z, h.t, h.v, st);
      return { telesa: tel(p), rada, popis: `${cz(L)} mm`, postav: () => model.stena(b.id, roz.a, k, roz.z, h.t, h.v, st) && (dal(), true) };
    }
    const r = obdelnik(roz.a, k); if (r.l < 100 || r.w < 100) return { rada };
    if (b.druh === 'hmota') { const q = { ...r, n: h.n, posun: roz.posun === null ? h.posun : roz.posun }; return { telesa: bile(q), rada, popis: popisHmoty(q), postav: () => { roz = null; return model.hmota(q); } }; }
    if (b.druh === 'vykop' && zasypat) return { telesa: [{ ...r, z: roz.z + 60, h: 120, barva: [110, 170, 70, 120] }], rada, popis: `zásyp ${cz(r.l)} × ${cz(r.w)}`, postav: () => { const o = model.zasyp(r, 1e6); roz = null; return o; } };
    if (b.druh === 'vykop') { const z = roz.z - h.hloubka; return { telesa: [{ ...r, z: z + h.hloubka / 2 + 20, h: h.hloubka + 40, barva: [235, 120, 40, 90] }], rada, popis: `${cz(r.l)} × ${cz(r.w)} · dno ${cz(z / 1000, 2)} m`, postav: () => { const o = model.vykop(r, z); roz = null; return o; } }; }
    return { telesa: [{ ...r, z: roz.z + h.t / 2, h: h.t, barva: B }], rada, popis: `${cz(r.l)} × ${cz(r.w)} mm`, postav: () => { const o = model.kvadr(b.id, { ...r, z: roz.z, h: h.t }); roz = null; return o; } };
  }
  const otoc = (q, a, u) => { if (!u) return q; const c = Math.cos(u), s = Math.sin(u), t = (x, y) => [a[0] + (x - a[0]) * c - (y - a[1]) * s, a[1] + (x - a[0]) * s + (y - a[1]) * c]; if (q.tvar && q.tvar !== 'obdelnik') return { ...q, a: t(...q.a), b: t(...q.b) }; const [x, y] = t(q.x, q.y); return { ...q, x, y, u: q.u + u }; };
  const posunuty = (q, dx, dy) => q.tvar && q.tvar !== 'obdelnik' ? { ...q, a: [q.a[0] + dx, q.a[1] + dy], b: [q.b[0] + dx, q.b[1] + dy] } : { ...q, x: q.x + dx, y: q.y + dy };
  // Nejmenší odstup s rozpracovaným prvkem místo uloženého
  function odstupS(id, q, B) { if (!model.pozemek) return ''; const o = model.odstupy(1e9, [...B.filter(p => p.id !== id), q].map(p => model.rohyHmoty(p))); return o.length ? ` · odstup ${cz(o[0].d / 1000, 2)} m` : ''; }
  const popisPosunu = k => { const v = doOs(k[0] - roz.a[0], k[1] - roz.a[1]); return `→ ${cz(v[0])}   ↑ ${cz(v[1])} mm`; };

  // Nástroje na papíře. `prvky` = rozpracované kusy, `misto` = id, které nahrazují
  // ---------- Výběr ve 2D ----------
  function navrhVyberu() {
    const V = [...vybrane].map(i => model.prvky.get(i)).filter(Boolean), pr = cil && cil.prvek;
    if (model.faze === 'situace') return { vybrane: V, uchopy: uchopy(), zvyrazni: pr && !vybrane.has(pr.id) && !okno ? [pr] : [] };
    return { telesa: V.flatMap(p => model.telesa.get(p.id) || []).map(t => ({ ...t, l: t.l + 30, w: t.w + 30, h: t.h + 30, sklo: false, barva: [60, 140, 255, 110] })) };
  }
  // Modré úchopy vybraných prvků: roh mění oba rozměry, strana jeden, střed přesouvá
  function uchopy() {
    if (model.faze !== 'situace' || vybrane.size > 20) return []; const U = [];
    for (const id of vybrane) {
      const p = model.prvky.get(id); if (!p) continue;
      if (p.tvar !== 'obdelnik') { U.push({ id, druh: 'konec', k: 'a', b: p.a }, { id, druh: 'konec', k: 'b', b: p.b }, { id, druh: 'stred', b: [(p.a[0] + p.b[0]) / 2, (p.a[1] + p.b[1]) / 2] }); continue; }
      const R = model.rohyHmoty(p), c = Math.cos(p.u), s = Math.sin(p.u), m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      R.forEach((b, i) => U.push({ id, druh: 'roh', b, proti: R[(i + 2) % 4] }));
      U.push({ id, druh: 'strana', osa: 1, zn: -1, n: [s, -c], b: m(R[0], R[1]) }, { id, druh: 'strana', osa: 0, zn: 1, n: [c, s], b: m(R[1], R[2]) }, { id, druh: 'strana', osa: 1, zn: 1, n: [-s, c], b: m(R[2], R[3]) }, { id, druh: 'strana', osa: 0, zn: -1, n: [-c, -s], b: m(R[3], R[0]) }, { id, druh: 'stred', b: [p.x, p.y] });
    }
    return U;
  }
  function chytUchop() {
    const k = innerHeight / 2 / plan.pul, u = uchopy().map(u => [Math.hypot(u.b[0] - cil.x, u.b[1] - cil.y) * k, u]).filter(v => v[0] < 9).sort((a, b) => a[0] - b[0])[0]; if (!u) return false;
    const v = u[1], T = id => bloky.find(b => b.id === id), z = { z: 0, start: [1e12, 0] }; psani = ''; kopie = false;
    if (v.druh === 'stred') roz = { ...z, nastroj: T('spresun'), ids: [v.id], a: v.b, u: 0 };
    else if (v.druh === 'konec') roz = { ...z, nastroj: T('stah'), tah: true, id: v.id, konec: v.k, a: model.prvky.get(v.id)[v.k === 'a' ? 'b' : 'a'] };
    else if (v.druh === 'roh') roz = { ...z, nastroj: T('stah'), tah: true, id: v.id, roh: true, a: v.proti };
    else roz = { ...z, nastroj: T('stah'), tah: true, id: v.id, osa: v.osa, zn: v.zn, n: v.n, g: v.b };
    return true;
  }
  function dokonciOkno() {
    const x1 = Math.min(okno.x, cil.x), x2 = Math.max(okno.x, cil.x), y1 = Math.min(okno.y, cil.y), y2 = Math.max(okno.y, cil.y), kriz = cil.x < okno.x, v = b => b[0] >= x1 && b[0] <= x2 && b[1] >= y1 && b[1] <= y2; okno = null;
    const sit = model.faze === 'situace', P = sit ? model.situace() : [...model.prvky.values()].filter(p => p.druh !== 'situace' && (p.druh !== 'hmota' || model.faze === 'objem'));
    for (const p of P) { // zleva doprava = celé uvnitř, zprava doleva = stačí se dotknout
      const O = (sit ? [p.tvar === 'obdelnik' ? model.rohyHmoty(p) : [p.a, p.b]] : (model.telesa.get(p.id) || []).map(t => model.rohyHmoty(t))), B = O.flatMap(r => r.flatMap((a, i) => { const b = r[(i + 1) % r.length]; return Array.from({ length: 24 }, (_, k) => [a[0] + (b[0] - a[0]) * k / 24, a[1] + (b[1] - a[1]) * k / 24]); }));
      if (B.length && (kriz ? B.some(v) : B.every(v))) vybrane.add(p.id);
    }
    lista();
  }
  function smazVybrane() {
    const P = [...vybrane].map(i => model.prvky.get(i)).filter(Boolean); if (!P.length) return hlaska('Nejdřív něco vyber'); vybrane.clear();
    const S = P.filter(p => p.druh === 'situace'); if (S.length) model.proved(S.map(pred => ({ co: 'prvek', pred }))); for (const p of P) if (p.druh !== 'situace' && model.prvky.has(p.id)) model.smaz(p.id); lista();
  }
  function klik2D(e) {
    if (akt() !== VYBER) { postav(); if (!roz && jednou) { jednou = false; vybiram = true; } return lista(); }
    zamer(); if (!cil) return; if (okno) return dokonciOkno(); if (chytUchop()) return lista();
    const pr = cil.prvek; if (!pr) okno = { x: cil.x, y: cil.y, sx: mys.x, sy: mys.y }; else if (e.shiftKey) vybrane.delete(pr.id); else vybrane.add(pr.id); lista();
  }
  // Pravé tlačítko, Enter a mezerník: potvrdí čísla, ukončí kreslení, ukončí nástroj, zopakuje poslední nástroj
  function potvrd2D() { if (roz && psani) return klik2D({}); if (roz || okno) { roz = okno = null; psani = ''; } else { vybiram = !vybiram; jednou = false; } lista(); }
  function esc2D() { if (roz || okno) { roz = okno = null; psani = ''; } else if (!vybiram && sada[0] !== PROHLIZENI) vybiram = true; else if (vybrane.size) vybrane.clear(); else return menu(true); if (jednou && !roz) { jednou = false; vybiram = true; } lista(); }
  const rada2D = t => t.replace(/pravé: /g, 'klik: ').replace('levé: zrušit', 'Esc: zrušit').replace('levé: ukončit', 'pravé: ukončit');

  function navrhSituace(b) {
    if (!plan.zap) return { chyba: 'Situace se kreslí v půdorysu: klávesa V' };
    const h = b.hodn, pr = cil.prvek, M = q => `${cz(q.l / 1000, 2)} × ${cz(q.w / 1000, 2)} m · ${cz(q.l * q.w / 1e6, 1)} m²`, D = q => Math.hypot(q.b[0] - q.a[0], q.b[1] - q.a[1]);
    const popisQ = q => q.tvar === 'obdelnik' ? M(q) + (model.typ(q.typ).role === 'budova' ? odstupS(q.id, q, model.budovy()) : '') : `${cz(D(q) / 1000, 2)} m`;
    if (b.druh === 'presun') {
      if (!roz) {
        if (vybrane.size) { const V = [...vybrane].map(i => model.prvky.get(i)).filter(p => p && p.druh === 'situace'), s = prichyt(cil.x, cil.y, 0, plan.pul); return { vybrane: V, bod: s, popis: s.bod ? s.co : `vybráno ${V.length}`, rada: 'pravé: výchozí bod přesunu', zacni: () => { roz = { ids: V.map(p => p.id), a: s.p, z: 0, start: [1e12, 0], u: 0 }; psani = ''; } }; }
        if (!pr) return { chyba: 'Miř na prvek situace' };
        const R = pr.tvar === 'obdelnik' ? model.rohyHmoty(pr) : [pr.a, pr.b], i = R.reduce((m, v, i) => Math.hypot(v[0] - cil.x, v[1] - cil.y) < Math.hypot(R[m][0] - cil.x, R[m][1] - cil.y) ? i : m, 0), u = Math.hypot(R[i][0] - cil.x, R[i][1] - cil.y) < plan.pul * .05, a = u ? R[i] : [cil.x, cil.y];
        return { zvyrazni: [pr], bod: { p: a, bod: u }, popis: popisQ(pr), rada: `pravé: chytit ${u ? 'za roh' : 'prvek'}`, zacni: () => { roz = { ids: [pr.id], a, z: 0, start: [1e12, 0], u: 0 }; psani = ''; } };
      }
      const Q = roz.ids.map(i => model.prvky.get(i)).filter(Boolean), q = Q[0], k = q && druhyBod(); if (!k) { roz = null; return {}; } const N = Q.map(q => posunuty(otoc(q, roz.a, roz.u), k[0] - roz.a[0], k[1] - roz.a[1])), n = N[0];
      return { prvky: N, misto: kopie ? [] : roz.ids, popis: popisPosunu(k) + (roz.u ? ` · otočeno ${cz(roz.u * 180 / Math.PI)}°` : '') + (Q.length === 1 && model.typ(q.typ).role === 'budova' ? odstupS(kopie ? -1 : q.id, n, model.budovy()) : ''), rada: `pravé: ${kopie ? 'položit kopii' : 'položit'} · Shift: po ose · R: otočit · čísla: 1250 nebo 1250 X 800`, postav: () => { const v = model.proved(kopie ? N.map(n => ({ co: 'prvek', po: { ...n, id: model.dalsi++ } })) : N.map((n, i) => ({ co: 'prvek', pred: Q[i], po: n }))); roz = null; return v; } };
    }
    if (b.druh === 'tah') {
      if (!roz) {
        if (!pr) return { chyba: 'Miř na prvek situace' };
        if (pr.tvar !== 'obdelnik') { const k = Math.hypot(pr.a[0] - cil.x, pr.a[1] - cil.y) < Math.hypot(pr.b[0] - cil.x, pr.b[1] - cil.y) ? 'a' : 'b', j = k === 'a' ? 'b' : 'a'; return { zvyrazni: [pr], bod: { p: pr[k], bod: true }, popis: popisQ(pr), rada: 'pravé: chytit konec', zacni: () => { roz = { tah: true, konec: k, id: pr.id, a: pr[j], z: 0, start: [1e12, 0] }; psani = ''; } }; }
        const c = Math.cos(pr.u), s = Math.sin(pr.u), X = (cil.x - pr.x) * c + (cil.y - pr.y) * s, Y = -(cil.x - pr.x) * s + (cil.y - pr.y) * c, osa = pr.l / 2 - Math.abs(X) < pr.w / 2 - Math.abs(Y) ? 0 : 1, zn = (osa ? Y : X) < 0 ? -1 : 1, n = osa ? [-s * zn, c * zn] : [c * zn, s * zn], R = model.rohyHmoty(pr), H = osa ? (zn > 0 ? [2, 3] : [0, 1]) : (zn > 0 ? [1, 2] : [3, 0]);
        return { zvyrazni: [{ tvar: 'trasa', a: R[H[0]], b: R[H[1]] }], popis: popisQ(pr), rada: 'pravé: chytit stranu', zacni: () => { roz = { tah: true, id: pr.id, osa, zn, n, g: [cil.x, cil.y] }; psani = ''; } };
      }
      const q = model.prvky.get(roz.id); if (!q) { roz = null; return {}; }
      if (roz.roh) { // protější roh stojí, míra platí v osách prvku
        const s = prichyt(cil.x, cil.y, 0, plan.pul, q.id), c = Math.cos(q.u), n0 = Math.sin(q.u), X = s.p[0] - roz.a[0], Y = s.p[1] - roz.a[1], cis = psani.split('x').map(Number), v = [X * c + Y * n0, -X * n0 + Y * c].map((v, i) => (v < 0 ? -1 : 1) * (cis[i] || Math.max(300, Math.round(Math.abs(v))))), n = { ...q, l: Math.abs(v[0]), w: Math.abs(v[1]), x: roz.a[0] + (v[0] * c - v[1] * n0) / 2, y: roz.a[1] + (v[0] * n0 + v[1] * c) / 2 };
        return { prvky: [n], misto: [q.id], bod: s, popis: popisQ(n), rada: 'pravé: potvrdit · čísla: 9000 X 8000 · levé: zrušit', postav: () => { roz = null; return model.uprav(q.id, n); } };
      }
      if (roz.konec) { const k = druhyBod(), n = { ...q, [roz.konec]: k }; return { prvky: [n], misto: q.id, popis: popisQ(n), rada: 'pravé: potvrdit · číslo = délka · levé: zrušit', postav: () => { roz = null; return D(n) > 50 && model.uprav(q.id, n); } }; }
      const o = roz.osa ? 'w' : 'l', st = q.x * roz.n[0] + q.y * roz.n[1], sn = prichyt(cil.x, cil.y, 0, plan.pul, q.id), f0 = st + q[o] / 2 + (cil.x - roz.g[0]) * roz.n[0] + (cil.y - roz.g[1]) * roz.n[1], f = sn.bod ? sn.p[0] * roz.n[0] + sn.p[1] * roz.n[1] : Math.round(f0 / krok()) * krok(), n = { ...q, ...model.tahStrany(q, roz.osa, roz.zn, Math.max(300, Math.round(Number(psani) || f - st + q[o] / 2))) };
      return { prvky: [n], misto: q.id, popis: popisQ(n), rada: 'pravé: potvrdit · číslo = nový rozměr v mm · levé: zrušit', postav: () => { roz = null; return model.uprav(q.id, n); } };
    }
    const zaklad = { typ: b.id, tvar: b.tvar, ...(b.q ? { [b.q.klic]: h[b.q.klic] } : {}) };
    if (b.rozmer) { const s = prichyt(cil.x, cil.y, 0, plan.pul), q = { ...zaklad, x: s.p[0], y: s.p[1], l: b.rozmer[0], w: b.rozmer[1], u: uhel + otocKus }, r = model.rohyHmoty(q), n = { ...q, x: q.x + s.p[0] - r[0][0], y: q.y + s.p[1] - r[0][1] }; return { prvky: [n], bod: s, popis: M(n), rada: `pravé: umístit ${b.nazev.toLowerCase()}`, postav: () => model.pridejDoSituace(n) }; }
    if (!roz) { const s = prichyt(cil.x, cil.y, 0, plan.pul); return { bod: s, popis: s.bod ? s.co : '', rada: `pravé: ${b.tvar === 'obdelnik' ? 'první roh' : 'začátek'}`, zacni: () => { roz = { a: s.p, z: 0, start: s.p }; psani = ''; } }; }
    const k = druhyBod(); if (!k) return {};
    if (b.tvar === 'obdelnik') { const r = obdelnik(roz.a, k), q = { ...zaklad, ...r }; return r.l < 100 || r.w < 100 ? { rada: 'pravé: druhý roh · Tab: zadat čísla' } : { prvky: [q], popis: popisQ(q), rada: 'pravé: druhý roh · levé: zrušit · Tab: zadat čísla', postav: () => { roz = null; return model.pridejDoSituace(q); } }; }
    const q = { ...zaklad, a: roz.a, b: k }, L = D(q);
    return L < 50 ? { rada: 'pravé: další bod' } : { prvky: [q], popis: popisQ(q), rada: b.tvar === 'kota' ? 'pravé: konec kóty · levé: zrušit' : 'pravé: další bod · levé: ukončit · Shift: po ose', postav: () => { const v = model.pridejDoSituace(q); if (b.tvar === 'kota' || Math.hypot(k[0] - roz.start[0], k[1] - roz.start[1]) < 2) roz = null; else roz = { a: k, z: 0, start: roz.start }; return v; } };
  }
  function kresliPapir(n) {
    const c = $('papir'), px = Math.min(devicePixelRatio || 1, 2), W = Math.round(innerWidth * px), H = Math.round(innerHeight * px); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    const k = H / 2 / plan.pul, X = x => W / 2 + (x - plan.x) * k, Y = y => H / 2 - (y - plan.y) * k, M = [].concat(n.misto === undefined || n.misto === null ? [] : n.misto), P = model.situace().filter(p => !M.includes(p.id)), min = model.projekt.limity.odstup, p = model.pozemek; let od = odstupy;
    if (n.prvky) { P.push(...n.prvky); od = model.odstupy(20000, P.filter(q => model.typ(q.typ).role === 'budova').map(q => model.rohyHmoty(q))); }
    O.kresliList(c.getContext('2d'), model, { x: X, y: Y, k, px, pis: 12.5 * px, W, H, koty: true, odstupy: od.map(o => ({ ...o, spatne: min !== null && o.d < min * 1000 - 5 })) },
      { prvky: P, zvyrazni: n.zvyrazni || (n.prvky || []), vybrane: n.vybrane || [], uchopy: n.uchopy || [], bod: n.bod, krok: krok(), uhel, stred: [plan.x, plan.y], foto: fotoPapir ? foto : null, domy: p && domy < 2 ? p.domy.filter(d => !domy || !d.moje) : [], osa: roz && roz.osa2 !== undefined && roz.osa2 !== null ? [roz.a, uhel + roz.osa2 * Math.PI / 2, roz.osa2 ? '#1c8a3a' : '#d02a1c'] : null });
  }
  function postav() {
    zamer(); const n = navrh();
    if (n.chyba) return hlaska(n.chyba);
    if (n.zacni) return n.zacni();
    if (n.postav) { const v = n.postav(); psani = ''; if (!v) hlaska(akt().druh === 'vykop' ? (zasypat ? 'Tady není co zasypat' : 'Tady už je vykopáno') : 'Tohle nejde postavit'); }
  }
  function bourej() {
    if (akt() === PROHLIZENI) return;
    if (roz) { roz = null; psani = ''; return; }
    zamer(); if (!cil) return;
    if (model.faze === 'situace') return plan.zap ? cil.prvek ? model.smaz(cil.prvek.id) : undefined : hlaska('Situace se kreslí v půdorysu: klávesa V');
    let nej = 350, id = 0; // čára má přednost, když na ni míříš
    for (const c of model.cary.values()) { const dx = c.b[0] - c.a[0], dy = c.b[1] - c.a[1], s = Math.max(0, Math.min(1, ((cil.x - c.a[0]) * dx + (cil.y - c.a[1]) * dy) / (dx * dx + dy * dy || 1))), v = Math.hypot(c.a[0] + dx * s - cil.x, c.a[1] + dy * s - cil.y); if (v < nej && Math.abs((c.z === null ? cil.z : c.z) - cil.z) < 100) { nej = v; id = c.id; } }
    if (id && nej < (cil.teleso ? 60 : 200)) return model.smazCaru(id);
    if (cil.teleso) return model.smaz(cil.prvek.id, cil.teleso.otvor);
    if (model.faze === 'objem') return hlaska('Kopat jde ve fázi Konstrukce');
    model.vykop(lopata(), Math.round((cil.z - model.typ('zemina').hodn.vrstva) / 250) * 250);
  }
  // Čtverec terénu pod zaměřovačem; velikost se nastavuje u bloku Zemina
  function lopata() {
    const k = model.typ('zemina').hodn.strana, q = doOs(cil.x, cil.y), p = zOs((Math.floor(q[0] / k) + .5) * k, (Math.floor(q[1] / k) + .5) * k);
    return { x: p[0], y: p[1], l: k, w: k, u: uhel };
  }

  // ---------- Tabulátor: stavba stojí a píšou se čísla ----------
  function otevriZadani() {
    if (akt() === PROHLIZENI) return;
    const b = akt(), P = [b.q, b.h, b.p].filter(r => r && !r.vyber), D = !roz ? [] : jeObd(b) ? ['délka', 'šířka'] : roz.konec ? ['délka'] : roz.tah ? [roz.osa === 2 ? 'podlaží' : 'nový rozměr'] : ['délka'];
    if (!P.length && !D.length) return hlaska('Nejdřív umísti začátek, pak jde zadat délku');
    zadani = 'zadani'; kl.clear(); const roz0 = psani.split('x');
    $('pole').innerHTML = D.map((n, i) => `<label>${n}<input data-d="${i}" inputmode="numeric" value="${roz0[i] || ''}" placeholder="podle myši"><i>${n === 'podlaží' ? '×' : 'mm'}</i></label>`).join('') + P.map(r => `<label>${r.nazev}<input data-p="${r.klic}" inputmode="numeric" value="${r.doMm ? r.doMm(b.hodn[r.klic]) : b.hodn[r.klic]}"><i>${r.jed || 'mm'}</i></label>`).join('');
    $('zadaniNazev').textContent = b.nazev; $('potvrd').textContent = D.length ? 'Postavit' : 'Použít'; $('zadani').hidden = false;
    if (document.pointerLockElement) document.exitPointerLock(); const i = $('pole').querySelector('input'); i.focus(); i.select();
  }
  function ctiZadani() {
    const b = akt(); let ok = true; const d = [];
    for (const i of $('pole').querySelectorAll('input')) {
      const t = i.value.replace(/\s/g, '').replace(',', '.').replace('−', '-'), v = Number(t), r = [b.q, b.h, b.p].find(q => q && q.klic === i.dataset.p), prazdne = i.dataset.d && !t;
      const dobre = prazdne || (t && v >= (r && r.min !== undefined ? r.min : i.dataset.d && roz.tah && roz.osa === 2 ? 1 : 10) && v <= (r && r.max || 60000) && !(r && r.cele && v % 1)); i.setAttribute('aria-invalid', !dobre);
      if (!dobre) ok = false; else if (r) b.hodn[r.klic] = r.zMm ? r.zMm(v) : v; else d[+i.dataset.d] = t;
    }
    if (roz) psani = d.some(Boolean) ? d.map(x => x || '').join('x') : ''; lista(); return ok;
  }
  function zavriZadani(potvrdit) {
    if (potvrdit && !ctiZadani()) return hlaska('Červené pole má neplatné číslo');
    zadani = false; $('zadani').hidden = true; document.activeElement.blur();
    if (potvrdit && roz && psani) postav();
    if (!plan.zap) zamkni();
  }

  // ---------- Okna: projekt a nápověda ----------
  const cislo = t => { t = t.replace(/\s/g, '').replace(',', '.').replace('−', '-'); return t === '' ? null : Number(t); };
  function otevriOkno(id) {
    zadani = id; kl.clear(); roz = null; psani = ''; $(id).hidden = false; if (document.pointerLockElement) document.exitPointerLock();
    if (id !== 'projekt') return; const P = model.projekt, h = (k, v) => { $('projekt').elements[k].value = v === null ? '' : String(v).replace('.', ','); $('projekt').elements[k].removeAttribute('aria-invalid'); };
    for (const k of ['nazev', 'typ', 'kv', 'kvPosledni', 'atika', 'zaklad']) h(k, P[k]); h('nula', Math.round((model.pozemek ? model.pozemek.z0 : 0) * 1000 + P.nula) / 1000); for (const k in P.limity) if ($('projekt').elements['l_' + k]) h('l_' + k, P.limity[k]);
    $('projekt').elements.nula.focus(); $('projekt').elements.nula.select();
  }
  function zavriOkno(potvrdit) {
    const id = zadani; if (id === 'zadani') return zavriZadani(potvrdit);
    if (id === 'projekt' && potvrdit) {
      const E = $('projekt').elements, z = { limity: {} }; let ok = true;
      const c = (k, min, max, prazdne) => { const v = cislo(E[k].value), d = v === null ? prazdne : v >= min && v <= max; E[k].setAttribute('aria-invalid', !d); if (!d) ok = false; return v; };
      const n = c('nula', -500, 2000); z.kv = c('kv', 2000, 10000); z.kvPosledni = c('kvPosledni', 2000, 10000); z.atika = c('atika', 0, 5000); z.zaklad = c('zaklad', 0, 5000);
      z.limity.zastavenost = c('l_zastavenost', 0, 100, true); z.limity.zastavenaMax = c('l_zastavenaMax', 0, 100000, true); z.limity.nezpevnene = c('l_nezpevnene', 0, 100, true); z.limity.vyska = c('l_vyska', 0, 400, true); z.limity.odstup = c('l_odstup', 0, 100, true); z.limity.podlazi = c('l_podlazi', 1, 100, true); z.limity.zdroj = E.l_zdroj.value.trim(); z.nazev = E.nazev.value.trim(); z.typ = E.typ.value;
      if (!ok) return hlaska('Červené pole má neplatné číslo'); z.nula = Math.round((n - (model.pozemek ? model.pozemek.z0 : 0)) * 1000); model.nastavProjekt(z); nakresliZdroj(); lista();
    }
    $(id).hidden = true; zadani = false; document.activeElement.blur(); if (!plan.zap) zamkni();
  }

  // ---------- Vstupy ----------
  function menu(zap) { if (zap) uvod(); $('menu').hidden = !zap; bezi = !zap; kl.clear(); if (zap) { $('menu').scrollTop = 0; if (document.pointerLockElement) document.exitPointerLock(); } }
  function zamkni() { const p = $('platno').requestPointerLock(); if (p && p.catch) p.catch(() => hlaska('Klikni do scény')); }
  function stavet() { menu(false); if (!plan.zap) zamkni(); }
  document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && !plan.zap && !mereni && !zadani && bezi) menu(true); });
  document.addEventListener('mousemove', e => {
    if (zadani) return;
    mys.x = e.clientX; mys.y = e.clientY;
    if (pan) { const m = plan.pul * 2 / innerHeight; plan.x = pan.x - (mys.x - pan.sx) * m; plan.y = pan.y + (mys.y - pan.sy) * m; }
    // Prohlížeč občas pošle nesmyslný skok myši, ten zahodíme
    if (document.pointerLockElement && Math.abs(e.movementX) < 300 && Math.abs(e.movementY) < 300) { kam.yaw += e.movementX * .0022; kam.pit = Math.max(-1.55, Math.min(1.55, kam.pit - e.movementY * .0022)); }
  });
  $('platno').addEventListener('mousedown', e => {
    if (!bezi || mereni) return;
    if (zadani) { e.preventDefault(); return zavriOkno(false); }
    if (!plan.zap && !document.pointerLockElement) return zamkni();
    if (plan.zap) {
      e.preventDefault(); mys.x = e.clientX; mys.y = e.clientY;
      if (e.button === 1) { if (e.detail === 2) return vejdiPozemek(); pan = { x: plan.x, y: plan.y, sx: mys.x, sy: mys.y }; document.body.classList.add('pan'); } else if (e.button === 0) klik2D(e); else if (e.button === 2) potvrd2D();
      return;
    }
    if (e.button === 0) bourej(); else if (e.button === 2) postav();
  });
  addEventListener('mouseup', e => {
    if (e.button === 1) { pan = null; document.body.classList.remove('pan'); }
    if (e.button === 0 && okno && plan.zap && Math.hypot(e.clientX - okno.sx, e.clientY - okno.sy) > 6) { zamer(); dokonciOkno(); } // okno tažením i na dvě kliknutí
  });
  addEventListener('auxclick', e => { if (e.button === 1) e.preventDefault(); });
  addEventListener('contextmenu', e => e.preventDefault());
  let kolo = 0;
  addEventListener('wheel', e => {
    if (!bezi || zadani) return; e.preventDefault();
    if (plan.zap) { const p0 = plan.pul, mx = (mys.x - innerWidth / 2) * 2 / innerHeight, my = (innerHeight / 2 - mys.y) * 2 / innerHeight; plan.pul = Math.max(2000, Math.min(model.teren.pul * 1.4, p0 * Math.exp(e.deltaY * .0015))); plan.x += mx * (p0 - plan.pul); plan.y += my * (p0 - plan.pul); return; } // přibližuje se k myši
    kolo += e.deltaY; if (Math.abs(kolo) > 40) { vyber((blok + Math.sign(kolo) + sada.length) % sada.length); kolo = 0; }
  }, { passive: false });
  function vyber(i) { if (i < sada.length && sada[i] !== PROHLIZENI && (i !== blok || vybiram)) { vybiram = false; jednou = false; okno = null; blok = i; roz = null; psani = ''; lista(); } }
  function posun(r, o, kolem) { if (!r) return; const H = r.hodnoty, b = akt().hodn, ted = b[r.klic]; let i = H.indexOf(ted); // ručně zadaná hodnota skočí na nejbližší v nabídce
    if (i < 0) { i = H.findIndex(v => v > ted); if (i < 0) i = H.length; if (o < 0 || i === H.length) i += o < 0 ? -1 : 0; } else i += o; i = kolem ? (i + H.length) % H.length : Math.max(0, Math.min(H.length - 1, i)); b[r.klic] = H[i]; lista(); }
  addEventListener('keydown', e => {
    if (!bezi || mereni) return;
    if (zadani) { if (e.key === 'Enter') { e.preventDefault(); zavriOkno(true); } else if (e.key === 'Escape' || (zadani === 'napoveda' && e.code === 'KeyN')) { e.preventDefault(); zavriOkno(false); } return; }
    const z = e.key.toLowerCase();
    if (e.metaKey || e.ctrlKey) {
      if (z === 'z') { e.preventDefault(); roz = null; if (!(e.shiftKey ? model.krokVpred() : model.krokZpet())) hlaska('Není co vracet'); }
      return;
    }
    if (e.code !== 'Escape') e.preventDefault();
    const c = /^(Digit|Numpad)(\d)$/.exec(e.code);
    if (c) { if (roz) psani += c[2]; else vyber((+c[2] + 9) % 10); return; }
    if (e.code === 'KeyX' && roz && /\d$/.test(psani) && !psani.includes('x')) { psani += 'x'; return; }
    if (plan.zap) {
      if (e.code === 'Escape') return esc2D();
      if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Space') return e.repeat ? undefined : potvrd2D();
      if (e.code === 'Delete' || (e.code === 'Backspace' && !psani)) return smazVybrane();
      if (model.faze === 'situace' && !roz && (e.code === 'KeyM' || e.code === 'KeyC')) { kopie = e.code === 'KeyC'; blok = sada.findIndex(b => b.id === 'spresun'); vybiram = false; jednou = true; return lista(); }
    }
    kl.add(e.code); if (e.repeat) return;
    const b = akt();
    switch (e.code) {
      case 'Tab': otevriZadani(); break;
      case 'KeyT': pruhledny = !pruhledny; lista(); break;
      case 'Enter': case 'NumpadEnter': postav(); break;
      case 'Backspace': if (psani) psani = psani.slice(0, -1); else roz = null; break;
      case 'KeyF': { const i = FAZE.findIndex(f => f[0] === model.faze); nastavFazi(FAZE[(i + 1) % FAZE.length][0]); break; }
      case 'KeyP': otevriOkno('projekt'); break; case 'KeyN': otevriOkno('napoveda'); break;
      case 'KeyQ': case 'KeyE': { const o = e.code === 'KeyE' ? 1 : -1; if (b.druh !== 'presun') { posun(b.q, o); break; } const q = roz ? model.prvky.get(roz.id) : cil && cil.prvek; if (q && q.druh === 'hmota') model.upravHmotu(q.id, { posun: q.posun + o / 2 }); else hlaska('Miř na hmotu'); break; } case 'KeyH': posun(b.h, 1, true); break;
      case 'KeyX': if (b.druh === 'presun') kopie = !kopie; else if (b.druh === 'kus' || b.rozmer) otocKus = otocKus ? 0 : Math.PI / 2; else if (b.druh === 'vykop') zasypat = !zasypat; else if (b.druh === 'pas') { jedenPas = !jedenPas; roz = null; } else { strana = -strana; otocStenu = -otocStenu; } lista(); break;
      case 'KeyG': modul = (modul + 1) % KROKY.length; lista(); break;
      case 'KeyR': if (roz && b.druh === 'presun') { roz.u = (roz.u || 0) + (e.shiftKey ? -1 : 1) * Math.PI / 36; break; }
        if (!roz && e.shiftKey && model.pozemek) { const P = plan.zap ? [plan.x + (mys.x - innerWidth / 2) * plan.pul * 2 / innerHeight, plan.y - (mys.y - innerHeight / 2) * plan.pul * 2 / innerHeight] : cil ? [cil.x, cil.y] : [0, 0]; let m = Infinity; for (const [a, c] of model.hranice().usecky) { const dx = c[0] - a[0], dy = c[1] - a[1], t = Math.max(0, Math.min(1, ((P[0] - a[0]) * dx + (P[1] - a[1]) * dy) / (dx * dx + dy * dy))), v = Math.hypot(a[0] + dx * t - P[0], a[1] + dy * t - P[1]); if (v < m) { m = v; uhel = ((Math.atan2(dy, dx) % (Math.PI / 2)) + Math.PI / 2) % (Math.PI / 2); } } hlaska('Osy srovnané s nejbližší hranicí'); lista(); break; }
        if (!roz) { uhel = (uhel + Math.PI / 36) % (Math.PI / 2 - 1e-6); lista(); } break;
      case 'KeyC': if (rez < Infinity) rez = Infinity; else { zamer(); rez = (cil ? (cil.svisla ? cil.prvek.z : cil.z) : 0) + 1200; } prekresliRez(); lista(); break;
      case 'KeyV': prepniPlan(); break;
      case 'KeyO': if (plan.zap && model.faze === 'situace') { fotoPapir = !fotoPapir; nakresliZdroj(); } else if (model.pozemek) { podklad = (podklad + 1) % 3; nakresliPozemek(); } break;
      case 'KeyB': if (model.pozemek) { domy = (domy + 1) % 3; nakresliPozemek(); } break;
      case 'Escape': if (plan.zap) menu(true); break;
    }
  });
  function prepniPlan() {
    plan.zap = !plan.zap; document.body.classList.toggle('plan', plan.zap); vybiram = plan.zap; vybrane.clear(); okno = pan = null; roz = null; psani = '';
    if (plan.zap) { const d = smer(), t = d[2] < -.05 ? Math.min(40000, -kam.z / d[2]) : 12000; plan.x = kam.x + d[0] * t; plan.y = kam.y + d[1] * t; if (document.exitPointerLock) document.exitPointerLock(); mys.x = innerWidth / 2; mys.y = innerHeight / 2; }
    else if (bezi) zamkni();
    lista();
  }
  addEventListener('keyup', e => kl.delete(e.code)); addEventListener('blur', () => kl.clear());

  // ---------- Smyčka ----------
  let navrhTed = {}, pred = performance.now(), fps = 60, pocet = 0, odkdy = pred;
  function pohyb(dt) {
    const j = (a, b) => (kl.has(a) ? 1 : 0) - (kl.has(b) ? 1 : 0), dop = j('KeyW', 'KeyS'), pra = j('KeyD', 'KeyA'), nah = (kl.has('Space') ? 1 : 0) - (!roz && drzimOsu() ? 1 : 0);
    if (plan.zap) { const v = plan.pul * 1.3 * dt; plan.x += pra * v; plan.y += dop * v; return; }
    const tz = model.teren.vyska(kam.x, kam.y), v = (5000 + Math.max(0, kam.z - (tz || 0)) * .55) * dt, s = Math.sin(kam.yaw), c = Math.cos(kam.yaw);
    kam.x += (s * dop + c * pra) * v; kam.y += (c * dop - s * pra) * v; kam.z += nah * v * .8;
    const t = model.teren.vyska(kam.x, kam.y); if (!pruhledny && t === t && kam.z < t + 300) kam.z = t + 300;
  }
  function pohled() {
    const as = innerWidth / innerHeight, m = 1e-3;
    if (plan.zap) { const o = [plan.x * m, plan.y * m, 900]; return { vp: mat.nasob(mat.orto(plan.pul * m * as, plan.pul * m, 1, 1000), mat.pohled(o, [1, 0, 0], [0, 1, 0], [0, 0, -1])), oko: o, sklon: 0, plan: true }; }
    const o = [kam.x * m, kam.y * m, kam.z * m], d = smer(), p = [Math.cos(kam.yaw), -Math.sin(kam.yaw), 0], n = [p[1] * d[2], -p[0] * d[2], p[0] * d[1] - p[1] * d[0]];
    return { vp: mat.nasob(mat.persp(1.2, as, .08, 900), mat.pohled(o, p, n, d)), oko: o, sklon: kam.pit / 1.2 };
  }
  function snimek(ted) {
    requestAnimationFrame(snimek);
    const dt = Math.min(.1, (ted - pred) / 1000), zac = performance.now(), delka = ted - pred; pred = ted;
    if (mereni) mereni.krok(ted, delka); else if (bezi) {
      if (!zadani) pohyb(dt); zamer(); const n = navrh(), T = n.telesa ? [...n.telesa] : [];
      if (!roz && cil && cil.teleso && !n.telesa && akt() !== PROHLIZENI) T.push({ ...cil.teleso, l: cil.teleso.l + 20, w: cil.teleso.w + 20, h: cil.teleso.h + 20, barva: [255, 255, 255, 30] });
      zob.vymen(zob.kupy.duch, T);
      const pop = zadani ? '' : psani ? `${psani.replace('x', ' × ')}▏ mm  Enter` : n.popis || '';
      if (model.pozemek && $('vyska')) $('vyska').textContent = cil ? `míříš na ${cz(model.pozemek.z0 + cil.z / 1000, 2)} m n. m.` : '';
      $('popis').firstChild.textContent = pop; $('rada').textContent = zadani ? '' : plan.zap ? rada2D(n.rada || n.chyba || '') : n.rada || n.chyba || '';
      const o = $('okno'); o.hidden = !okno; if (okno) { const k = innerHeight / 2 / plan.pul, x = innerWidth / 2 + (okno.x - plan.x) * k, y = innerHeight / 2 - (okno.y - plan.y) * k; o.style.cssText = `left:${Math.min(x, mys.x)}px;top:${Math.min(y, mys.y)}px;width:${Math.abs(mys.x - x)}px;height:${Math.abs(mys.y - y)}px`; o.className = mys.x < x ? 'kriz' : ''; } document.body.classList.toggle('papir', plan.zap && model.faze === 'situace'); $('popis').style.transform = plan.zap ? `translate(${mys.x - innerWidth / 2}px,${mys.y - innerHeight / 2}px)` : '';
      navrhTed = n;
    } else zob.vymen(zob.kupy.duch, []);
    const papir = plan.zap && model.faze === 'situace' && !mereni; $('papir').hidden = !papir; $('znacky').hidden = papir;
    if (papir) kresliPapir(bezi ? navrhTed : {}); else { const P = pohled(); umistiZnacky(P.vp); zob.kresli({ ...P, rez, osy: uhel, skrz: ['vykop', 'pas', 'hmota'].includes(akt().druh), krok: krok(), pruhledny }); }
    if (mereni) mereni.cpu.push(performance.now() - zac);
    pocet++; if (ted - odkdy > 500) { fps = pocet * 1000 / (ted - odkdy); pocet = 0; odkdy = ted; $('fps').textContent = `${Math.round(fps)} sn./s · prvků ${cz(model.prvky.size)}`; }
    if (hlaskaDo && ted > hlaskaDo) { hlaskaDo = 0; $('hlaska').classList.remove('je'); }
  }

  // ---------- Vzorový dům a test výkonu ----------
  function vzorovyDum() {
    vymaz(); model.faze = 'konstrukce'; nastavFazi('konstrukce'); const H = Math.round((model.teren.vyska(0, 0) - 450) / 50) * 50, R = [[-5000, -4000], [5000, -4000], [5000, 4000], [-5000, 4000]];
    model.vykop({ x: 0, y: 0, l: 13000, w: 11000, u: 0 }, H - 250); model.kvadr('deska', { x: 0, y: 0, z: H - 250, l: 10500, w: 8500, h: 250, u: 0 });
    R.forEach((a, i) => model.cara(a, R[(i + 1) % 4], H));
    const S = R.map((a, i) => model.stena('stena', a, R[(i + 1) % 4], H, 300, 2750, 1)); for (const s of S) model.plast('izolant', s, true, 160);
    const ot = (s, id, od, l, v) => { const b = model.typ(id); model.otvor(s, { typ: id, od, sirka: l, vyska: v, parapet: b.p.vychozi, sklo: b.sklo, barva: b.barva }); };
    ot(S[0], 'okno', 1000, 2500, 1500); ot(S[0], 'dvere', 4500, 1000, 2100); ot(S[0], 'okno', 6500, 2000, 1500); ot(S[1], 'okno', 2500, 2500, 1500); ot(S[2], 'okno', 3000, 3000, 1500); ot(S[3], 'okno', 2500, 2000, 1500);
    model.kvadr('deska', { x: 0, y: 0, z: H + 2750, l: 10320, w: 8320, h: 200, u: 0 });
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) model.kvadr('panel', { x: -3000 + i * 2000, y: -2000 + j * 1750, z: H + 2950, l: 1722, w: 1134, h: 35, u: 0 });
    Object.assign(kam, { x: -10500, y: -14500, z: 6050 + H, yaw: .62, pit: -.24 }); plan.zap = false; document.body.classList.remove('plan'); rez = Infinity; lista();
  }
  function vymaz() { roz = null; rez = Infinity; const P = model.projekt, f = model.faze; model.vycisti(model.pozemek); model.projekt = P; model.faze = f; model.naZmenu({ vse: true, pozemek: false }); lista(); }
  const budova = n => { model.vycisti(); model.naZmenu({ vse: true }); const t = performance.now(); model.davka(api.velkaBudova(n, n <= 10000 ? 8 : n <= 50000 ? 25 : 40)); return performance.now() - t; };
  function zmer(sady = [10000, 50000, 100000], sek = 4) {
    const puvodni = JSON.stringify(model.uloz()); menu(false); document.body.classList.add('meri'); document.body.classList.remove('plan'); plan.zap = false;
    return new Promise(hotovo => {
      const V = []; let i = -1, zac = 0, D, gpu, vystav;
      const dalsi = () => {
        i++; if (i >= sady.length) { mereni = null; document.body.classList.remove('meri'); model.nacti(JSON.parse(puvodni)); nakresliPodklad(); pohledNaPozemek(); menu(true); ukazVysledky(V); return hotovo(V); }
        vystav = budova(sady[i]); zac = 0; D = []; gpu = []; mereni.cpu = [];
      };
      mereni = { cpu: [], krok(ted, delka) {
        if (!zac) { zac = ted + 600; return; }
        const t = (ted - zac) / 1000, top = model.maxZ, a = Math.max(0, t) / sek * 5.5; // oblet a průlet
        const uvnitr = t > sek * .6, r = uvnitr ? 15000 : 70000 + top * .5; kam.x = Math.sin(a) * r; kam.y = -Math.cos(a) * r; kam.z = uvnitr ? 1500 + 3500 * 3 + 1700 : top * .6; kam.yaw = -a + (uvnitr ? .6 : 0); kam.pit = uvnitr ? -.05 : -.15;
        if (t > 0) { D.push(delka); if (zob.gpu) gpu.push(zob.gpu); }
        if (t < sek) return;
        const prum = p => p.reduce((s, x) => s + x, 0) / (p.length || 1), q = [...D].sort((x, y) => y - x), e0 = performance.now();
        const id = model.kvadr('zsloup', { x: 0, y: 0, z: 2000, l: 400, w: 400, h: 3000, u: 0 }); const e1 = performance.now(); model.smaz(id); const p0 = performance.now(); for (let k = 0; k < 200; k++) model.paprsek([-40000, -40000 + k * 300, 9000], [.8, .6, .001], DOSAH);
        V.push({ prvku: sady[i], telesVScene: zob.kupy.pevne.n + zob.kupy.valce.n, snimkuZaS: 1000 / prum(D), nejhorsi1: q[Math.floor(q.length * .01)], gpuMs: gpu.length ? prum(gpu) : null, cpuMs: prum(mereni.cpu), pridaniMs: e1 - e0, zamereniMs: (performance.now() - p0) / 200, sestaveniMs: vystav });
        dalsi();
      } };
      dalsi();
    });
  }
  function ukazVysledky(V) {
    $('vysledky').innerHTML = '<table><tr><th>Prvků</th><th>Snímků/s</th><th>Grafika</th><th>Nejhorší 1 %</th><th>Přidání prvku</th></tr>' + V.map(v => `<tr><td>${cz(v.prvku)}</td><td><b>${cz(v.snimkuZaS)}</b></td><td>${v.gpuMs === null ? '–' : cz(v.gpuMs, 1) + ' ms'}</td><td>${cz(v.nejhorsi1, 1)} ms</td><td>${cz(v.pridaniMs, 2)} ms</td></tr>`).join('') + '</table>';
  }

  // ---------- Nabídka ----------
  const klik = (id, f) => $(id).addEventListener('click', f);
  klik('stavet', stavet); $('pole').addEventListener('input', ctiZadani); $('zadani').addEventListener('submit', e => e.preventDefault()); klik('potvrd', () => zavriZadani(true));
  // Úvod ukazuje rozdělaný projekt; bez něj nabídne jen nový pozemek
  function uvod() {
    const m = model.hmoty().length, sit = model.situace().length, n = model.prvky.size - m - sit, je = !!(model.pozemek || model.vize || model.prvky.size || model.cary.size), p = model.projekt;
    $('aktualni').hidden = !je; $('nazevProjektu').textContent = p.nazev || 'Ukázkový pozemek'; $('popisProjektu').textContent = [p.typ, FAZE.find(f => f[0] === model.faze)[1].toLowerCase(), sit && `situace: ${sit}`, m && `hmot: ${m}`, n && `prvků: ${n}`].filter(Boolean).join(' · ');
  }
  klik('ukazka', () => { if (smiSmazat('Ukázkový pozemek nahradí současný projekt. Pokračovat?')) { novyPozemek(null); stavet(); } });
  klik('dum', () => { if (smiSmazat('Vzorový dům nahradí současnou stavbu. Pokračovat?')) { vzorovyDum(); stavet(); } });
  $('faze').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { nastavFazi(b.dataset.f); b.blur(); } });
  $('lista').addEventListener('click', e => { const d = e.target.closest('[data-i]'); if (d && plan.zap) vyber(+d.dataset.i); });
  for (const f of ['projekt', 'napoveda']) $(f).addEventListener('submit', e => { e.preventDefault(); zavriOkno(true); });
  klik('novy', () => { if (smiSmazat('Smazat stavbu? Pozemek zůstane.')) { vymaz(); stavet(); } });
  const smiSmazat = t => !model.prvky.size && !model.teren.vykop && !model.cary.size || confirm(t);
  klik('zmerit', () => zmer());
  klik('ulozit', () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(model.uloz())], { type: 'application/json' })); a.download = `${(model.projekt.nazev || 'stavba').replace(/[\/\\:]/g, '-')}.json`; a.click(); URL.revokeObjectURL(a.href); });
  klik('nacist', () => $('soubor').click());
  $('soubor').addEventListener('change', async e => { const f = e.target.files[0]; if (!f) return; try { model.nacti(JSON.parse(await f.text())); pohledNaPozemek(); stahniSnimek(); stavet(); } catch (x) { $('vysledky').textContent = 'Soubor nejde načíst: ' + x.message; } e.target.value = ''; });
  // Pozemek z ČÚZK
  let pracuje = false;
  async function hledej(f) {
    if (pracuje) return; pracuje = true; const h = t => { $('hledani').textContent = t; $('hledani').className = ''; }; $('vyber').innerHTML = '';
    try { await f(h); } catch (e) { $('hledani').textContent = e.message; $('hledani').className = 'spatne'; } finally { pracuje = false; }
  }
  const nabidni = (V, popis, f) => { $('hledani').textContent = 'Vyber jednu možnost:'; for (const v of V.slice(0, 12)) { const b = document.createElement('button'); b.type = 'button'; b.textContent = popis(v); b.onclick = () => hledej(h => f(v, h)); $('vyber').append(b); } if (V.length > 12) $('hledani').textContent = `Nalezeno ${V.length} možností, tady je prvních 12. Upřesni zadání:`; };
  const pouzij = async p => { if (!smiSmazat('Nový pozemek smaže současnou stavbu. Pokračovat?')) { $('hledani').textContent = ''; return; } novyPozemek(p); $('hledani').textContent = ''; stavet(); if (p.oriznuto) hlaska('Pozemek je větší než 300 m, načetl jsem jeho střed'); };
  $('pozemek').addEventListener('submit', e => {
    e.preventDefault(); const ku = $('ku').value.trim(), c = $('parcela').value.trim(), a = $('adresa').value.trim();
    hledej(async h => {
      if (a && !c) { h('Hledám adresu…'); const A = await api.cuzk.podleAdresy(a), f = async (b, h) => pouzij(await api.cuzk.pozemekVBode(b, h)); return A.length > 1 ? nabidni(A, x => x.adresa, f) : f(A[0], h); }
      if (!ku || !c) throw new Error('Vyplň katastrální území a číslo parcely, nebo jen adresu.');
      h('Hledám katastrální území…'); const U = await api.cuzk.uzemi(ku), f = async (u, h) => pouzij(await api.cuzk.pozemek(u, c, h)); return U.length > 1 ? nabidni(U, u => `${u.nazev} (${u.obec})`, f) : f(U[0], h);
    });
  });
  $('mody').textContent = 'Módy: ' + O.mody.map(m => m.nazev).join(', ');

  try { const s = localStorage.getItem('openstavby'); if (s) { model.nacti(JSON.parse(s)); if (model.pozemek) { pohledNaPozemek(); stahniSnimek(); } } else model.naZmenu({ vse: true }); } catch { model.vycisti(); model.naZmenu({ vse: true }); }
  uvod(); requestAnimationFrame(snimek);
  Object.assign(O, { novyPozemek, model, kam, plan, zob, zmer, budova, vzorovyDum, api, bloky, nastavFazi, stav: () => ({ vybiram, vybrane: [...vybrane], bil, odstupy, zadani, blok, uhel, strana, rez, psani, roz, cil, fps, bezi }) });
})(globalThis);
