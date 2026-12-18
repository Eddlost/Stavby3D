// Spuštění: node test/test.js (bez balíčků)
const assert = require('node:assert'), fs = require('node:fs'), path = require('node:path');
require('../src/jadro.js'); require('../src/hmoty.js'); require('../src/situace.js');
const { Model } = globalThis.OpenStavby;
const blizko = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} ≠ ${b}`);
const test = (n, f) => { f(); console.log('OK  ' + n); };
const novy = () => { const m = new Model(); m.typy.set('stena', { barva: [1, 1, 1, 255] }); return m; };
const dum = (m, z = 0, t = 300, zn = 1) => {
  const R = zn > 0 ? [[0, 0], [8000, 0], [8000, 6000], [0, 6000]] : [[0, 0], [0, 6000], [8000, 6000], [8000, 0]];
  return R.map((a, i) => m.stena('stena', a, R[(i + 1) % 4], z, t, 2750, zn));
};

test('čtyři stěny: objem bez dvojitých rohů', () => { for (const s of [1, -1]) { const m = novy(); dum(m, 0, 300, s); blizko(m.soucty.get('stena').objem, (8 * 6 - 7.4 * 5.4) * 2.75); } });
test('stěny vně čáry: rohy doplněné', () => { const m = novy(); const R = [[0, 0], [8000, 0], [8000, 6000], [0, 6000]]; R.forEach((a, i) => m.stena('stena', a, R[(i + 1) % 4], 0, 300, 2750, -1)); blizko(m.soucty.get('stena').objem, (8.6 * 6.6 - 48) * 2.75); });
test('izolant dokola a okno skrz obě vrstvy', () => {
  const m = novy(), S = dum(m); for (const s of S) assert.ok(m.plast('izolant', s, true, 160));
  blizko(m.soucty.get('izolant').objem, (8.32 * 6.32 - 48) * 2.75);
  assert.ok(m.otvor(S[0], { typ: 'okno', od: 2000, sirka: 1500, parapet: 900, vyska: 1500, sklo: true, barva: [0, 0, 0, 255] }));
  blizko(m.soucty.get('izolant').objem, (8.32 * 6.32 - 48) * 2.75 - 1.5 * 1.5 * .16);
  blizko(m.soucty.get('stena').objem, (48 - 7.4 * 5.4) * 2.75 - 1.5 * 1.5 * .3);
});
test('izolant zevnitř', () => { const m = novy(), S = dum(m); for (const s of S) assert.ok(m.plast('izolant', s, false, 100)); assert.ok(!m.plast('izolant', S[0], false, 100)); });
test('otvor mimo stěnu a přes jiný otvor se odmítne', () => {
  const m = novy(), [s] = dum(m), o = od => ({ typ: 'okno', od, sirka: 1500, parapet: 900, vyska: 1500, sklo: true, barva: [0, 0, 0, 255] });
  assert.ok(!m.otvor(s, o(0))); assert.ok(m.otvor(s, o(1000))); assert.ok(!m.otvor(s, o(2000))); assert.ok(!m.otvor(s, o(7000)));
});
test('výkop: objem a zpět/vpřed', () => {
  const m = novy(); assert.ok(m.vykop({ x: 0, y: 0, l: 8000, w: 6000, u: 0 }, -3000)); const v = m.teren.vykop;
  let cekam = 0; for (let k = 0; k < 240 * 240; k++) if (m.teren.dno[k] === -3000) cekam += (m.teren.puvodni(k) + 3000) * 62500;
  blizko(v, cekam, 1e4); assert.strictEqual(m.teren.dno.filter(x => x === -3000).length, 32 * 24);
  m.krokZpet(); blizko(m.teren.vykop, 0, 1); m.krokVpred(); blizko(m.teren.vykop, v, 1);
});
test('zásyp: vrátí původní terén a vynechá místo pod deskou', () => {
  const m = novy(), r = { x: 0, y: 0, l: 8000, w: 8000, u: 0 }; m.vykop(r, -2000); assert.ok(m.zasyp(r, 1e6)); blizko(m.teren.vykop, 0, 1); assert.ok(m.teren.dno.every(Number.isNaN));
  m.krokZpet(); m.kvadr('deska', { x: 0, y: 0, z: -2000, l: 4000, w: 4000, h: 250, u: 0 }); m.zasyp(r, 1e6); assert.strictEqual(m.teren.dno.filter(x => x === -2000).length, 16 * 16);
});
test('pasy pod deskou: objem bez překryvu, rýhy a jedno zpět', () => {
  const m = novy(), d = m.kvadr('deska', { x: 0, y: 0, z: -1000, l: 10000, w: 8000, h: 250, u: 0 }), { pasy } = m.navrhPasu(d, 500, 800); assert.ok(m.pasy('pas', pasy));
  blizko(m.soucty.get('pas').objem, (80 - 9 * 7) * .8); assert.strictEqual(m.teren.vyska(-4800, 0), -1800); assert.ok(m.navrhPasu(d, 500, 800).chyba);
  const v = m.navrhPasu1('pas', d, [0, -4000], [0, 4000], 500, 800).pasy; blizko(v[0].l, 7000); m.pasy('pas', v); blizko(m.soucty.get('pas').objem, (17 + 3.5) * .8);
  m.krokZpet(); m.krokZpet(); assert.strictEqual(m.prvky.size, 1); blizko(m.teren.vykop, 0, 1);
});
const pozemekKrychle = () => ({ strana: 80, z0: 300, vymera: 900, vysky: Array.from({ length: 81 * 81 }, (_, i) => ((i % 81) - 40) * -100), domy: [], parcely: [{ moje: true, c: '1', rings: [[[-15000, -15000], [-15000, 15000], [15000, 15000], [15000, -15000]]] }, { moje: false, c: '2', rings: [] }] });
test('hmoty o půl patra: výšky, plochy a objem bez překryvu', () => {
  const m = novy(); m.vycisti(pozemekKrychle()); m.nastavProjekt({ kv: 2850, kvPosledni: 2750, atika: 1290 });
  const a = m.hmota({ x: -2500, y: 0, l: 5000, w: 8000, u: 0, n: 2, posun: 0 }), b = m.hmota({ x: 2000, y: 0, l: 5000, w: 8000, u: 0, n: 2, posun: -.5 });
  blizko(m.vyskyHmoty(m.prvky.get(a)).vrch, 6890); blizko(m.vyskyHmoty(m.prvky.get(b)).vrch, 5465); blizko(m.vyskyHmoty(m.prvky.get(b)).z, -1425);
  const v = m.bilance(); blizko(v.zastavena, 9.5 * 8); blizko(v.objem, (4.5 * 5.6 + .5 * 7.025 + 4.5 * 5.6) * 8); blizko(v.hpp, 4.5 * 8 * 2 + .5 * 8 * 4 + 4.5 * 8 * 2); blizko(v.odstup, 10000); blizko(v.pomer, 76 / 9); blizko(v.vyska, 6890, 60);
});
test('dům do L: atika jen po obvodu, dotyk si atiku nechá', () => {
  const m = novy(), at = () => m.hmoty().reduce((s, p) => s + m.telesa.get(p.id).filter(t => t.barva[0] === 206).reduce((q, t) => q + t.l * t.w, 0), 0) / 1e6;
  const a = m.hmota({ x: 0, y: 0, l: 10000, w: 6000, u: 0, n: 1, posun: 0 }), sama = at(); m.hmota({ x: 0, y: 6000, l: 10000, w: 6000, u: 0, n: 1, posun: 0 }); blizko(at(), 2 * sama); m.krokZpet();
  m.hmota({ x: -2500, y: 3000, l: 5000, w: 12000, u: 0, n: 1, posun: 0 }); const L = at(); assert.ok(L < 2 * .3 * (10 + 12) * 1.5 && L > .3 * 40, L); assert.ok(m.telesa.get(a).filter(t => t.barva[0] === 206).length >= 4); m.krokZpet(); blizko(at(), sama);
});
test('změna konstrukční výšky posune hmoty a jde vrátit', () => {
  const m = novy(), a = m.hmota({ x: 0, y: 0, l: 5000, w: 5000, u: 0, n: 3, posun: .5 }); m.nastavProjekt({ kv: 3000, kvPosledni: 3000, nula: 500 });
  blizko(m.vyskyHmoty(m.prvky.get(a)).z, 2000); blizko(m.telesa.get(a)[0].z, 3500); m.krokZpet(); blizko(m.vyskyHmoty(m.prvky.get(a)).z, 1425); m.krokVpred(); const k = novy(); k.nacti(JSON.parse(JSON.stringify(m.uloz()))); blizko(k.telesa.get(a)[0].z, 3500);
});
test('tažení strany nechá protější stranu na místě, i natočené', () => {
  const m = novy(), p = { x: 100, y: 200, l: 5000, w: 4000, u: .4 }, n = { ...p, ...m.tahStrany(p, 1, -1, 6000) }, A = m.rohyHmoty(p), B = m.rohyHmoty(n); blizko(A[2][0], B[2][0]); blizko(A[3][1], B[3][1]); assert.ok(Math.hypot(A[0][0] - B[0][0], A[0][1] - B[0][1]) > 1999);
});
test('přesah přes hranici, odstupy a natočené hmoty', () => {
  const m = novy(); m.vycisti(pozemekKrychle()); m.hmota({ x: 12000, y: 0, l: 8000, w: 5000, u: 0, n: 1, posun: 0 }); assert.ok(m.bilance().presah); assert.strictEqual(m.bilance().odstup, 0); m.krokZpet();
  m.hmota({ x: 0, y: 0, l: 8000, w: 5000, u: 0, n: 1, posun: 0 }); assert.deepStrictEqual(m.odstupy().map(o => Math.round(o.d)), [11000, 11000, 12500, 12500]);
  m.hmota({ x: 0, y: 0, l: 6000, w: 6000, u: Math.PI / 4, n: 1, posun: 0 }); const v = m.bilance(); assert.ok(!v.presne); assert.ok(v.zastavena > 40 && v.zastavena < 76);
});
test('objem nenese stěny a neblokuje zásyp', () => { const m = novy(); m.hmota({ x: 0, y: 0, l: 5000, w: 5000, u: 0, n: 1, posun: 0 }); assert.ok(!m.obsazeno(0, 0, 100, 200)); });
const typySituace = m => { for (const [id, role, tvar] of [['dum', 'budova', 'obdelnik'], ['plocha', 'zpevnene', 'obdelnik'], ['komunikace', 'zpevnene', 'trasa'], ['sit', 'sit', 'trasa']]) m.typy.set(id, { id, nazev: id, role, tvar, barva: [0, 0, 0, 255] }); };
test('situace: plochy bez překryvu, odstup, nezpevněné a délky sítí', () => {
  const m = novy(); typySituace(m); m.vycisti(pozemekKrychle()); const d = m.pridejDoSituace({ typ: 'dum', tvar: 'obdelnik', x: 0, y: 0, l: 10000, w: 8000, u: 0 }); m.pridejDoSituace({ typ: 'dum', tvar: 'obdelnik', x: 5000, y: 0, l: 4000, w: 8000, u: 0 });
  m.pridejDoSituace({ typ: 'plocha', tvar: 'obdelnik', x: 0, y: -6000, l: 10000, w: 8000, u: 0 }); m.pridejDoSituace({ typ: 'sit', tvar: 'trasa', medium: 'voda', a: [-15000, 0], b: [-5000, 0] });
  const v = m.bilanceSituace(); blizko(v.zastavena, 96); blizko(v.zpevnena, 60, .3); blizko(v.odstup, 8000); blizko(v.nezpevnene, (900 - 156) / 9, .05); blizko(v.trasy.get('voda'), 10); assert.strictEqual(m.podBodem(-4000, 0, 100).id, d); assert.strictEqual(m.podBodem(-9000, 50, 100).typ, 'sit');
  m.uprav(d, { x: -12000 }); assert.ok(m.bilanceSituace().presah); m.krokZpet(); assert.ok(!m.bilanceSituace().presah); const k = novy(); typySituace(k); k.nacti(JSON.parse(JSON.stringify(m.uloz()))); assert.strictEqual(k.situace().length, 4);
});
test('komunikace: lomená trasa má zaplněný roh a část mimo pozemek se nepočítá', () => {
  const m = novy(); typySituace(m); m.vycisti(pozemekKrychle()); m.pridejDoSituace({ typ: 'komunikace', tvar: 'trasa', sirka: 3000, a: [-20000, 0], b: [0, 0] }); blizko(m.bilanceSituace().zpevnena, 45, .3); m.pridejDoSituace({ typ: 'komunikace', tvar: 'trasa', sirka: 3000, a: [0, 0], b: [0, 10000] }); const z = m.bilanceSituace().zpevnena; assert.ok(z > 45 + 30 - 2.25 && z < 45 + 30 + 2.25, z);
});
test('vrstevnice leží ve správné výšce', () => { const m = novy(); m.vycisti(pozemekKrychle()); const V = m.vrstevnice(); assert.ok(V.length > 10); for (const v of V) for (const [a] of v.usecky.slice(0, 5)) blizko(m.teren.vyska(a[0], Math.min(39999, a[1])) / 1000 + 300, v.z, .01); });
test('příčka do T se zkrátí k líci a po zbourání stěny se vrátí', () => {
  const m = novy(), S = dum(m), p = m.stena('stena', [4000, 0], [4000, 6000], 0, 115, 2750, 1); assert.deepStrictEqual(m.prvky.get(p).zkrat, [300, 300]);
  m.smaz(S[0]); assert.deepStrictEqual(m.prvky.get(p).zkrat, [0, 300]); m.krokZpet(); assert.deepStrictEqual(m.prvky.get(p).zkrat, [300, 300]);
});
test('smazání stěny: soused převezme roh, zpět vrátí přesný stav', () => {
  const m = novy(), S = dum(m); m.plast('izolant', S[0], true, 160); const pred = JSON.stringify(m.uloz().prvky.sort((a, b) => a.id - b.id));
  m.smaz(S[0]); assert.strictEqual(m.prvky.size, 3); assert.deepStrictEqual(m.prvky.get(S[1]).zkrat, [0, 0]);
  m.krokZpet(); assert.strictEqual(JSON.stringify(m.uloz().prvky.sort((a, b) => a.id - b.id)), pred);
});
test('vše zpět = prázdný model i index', () => {
  const m = novy(), S = dum(m); m.plast('izolant', S[1], true, 160); m.smaz(S[1]); while (m.krokZpet());
  assert.strictEqual(m.prvky.size, 0); assert.strictEqual(m.bunky.size, 0); for (const s of m.soucty.values()) blizko(s.objem, 0);
});
test('paprsek trefí stěnu i terén', () => {
  const m = novy(), S = dum(m, 1000), h = m.paprsek([4000, -5000, 2000], [0, 1, 0], 50000);
  assert.strictEqual(h.teleso.id, S[0]); blizko(h.t, 5000); assert.strictEqual(h.osa, 1);
  const t = m.teren.paprsek([-9000, -9000, 20000], [0, 0, -1], 50000); blizko(t.z, m.teren.vyska(-9000, -9000), 2);
});
test('uložení a načtení je beze ztrát', () => {
  const m = novy(), S = dum(m); m.vykop({ x: 0, y: 0, l: 4000, w: 4000, u: .3 }, -2000); m.plast('izolant', S[0], true, 160); m.cara([0, 0], [1, 1], null);
  const a = JSON.stringify(m.uloz()), k = novy(); k.nacti(JSON.parse(a)); assert.strictEqual(JSON.stringify(k.uloz()), a); blizko(k.teren.vykop, m.teren.vykop, 10);
});
require('../src/zobrazeni.js');
test('střecha domu s dvorem: trojúhelníky dají přesnou plochu', () => {
  const pl = V => { let s = 0; for (let i = 0; i < V.length; i += 3) s += Math.abs((V[i + 1][0] - V[i][0]) * (V[i + 2][1] - V[i][1]) - (V[i + 1][1] - V[i][1]) * (V[i + 2][0] - V[i][0])) / 2; return s; }, T = globalThis.OpenStavby.trojuhelniky;
  blizko(pl(T([[[0, 0], [0, 100], [100, 100], [100, 0]], [[20, 20], [60, 20], [60, 60], [20, 60]]])), 8400); blizko(pl(T([[[0, 0], [0, 90], [30, 90], [30, 30], [90, 30], [90, 0]]])), 4500);
});
test('skutečný pozemek: výšky v bodech sítě, uložení i s výkopem', () => {
  const S = 80, vysky = Array.from({ length: 81 * 81 }, (_, i) => (i % 81) * 100 + Math.floor(i / 81) * 10), p = { strana: S, vysky, parcely: [], domy: [] }, m = novy(); m.vycisti(p);
  blizko(m.teren.vyska(0, 0), 4400, .01); blizko(m.teren.vyska(500, 0), 4450, .01); m.vykop({ x: 0, y: 0, l: 2000, w: 2000, u: 0 }, 3000); const k = novy(); k.nacti(JSON.parse(JSON.stringify(m.uloz()))); assert.strictEqual(k.teren.vyska(0, 0), 3000); blizko(k.teren.vykop, m.teren.vykop, 10);
});
test('projekt nemá žádné balíčky ani odkazy na cizí servery kromě ČÚZK', () => {
  const R = path.join(__dirname, '..'); assert.ok(!fs.existsSync(R + '/node_modules') && !fs.existsSync(R + '/package.json'));
  for (const f of ['index.html', ...['src', 'mody'].flatMap(d => fs.readdirSync(R + '/' + d).map(x => d + '/' + x))]) assert.ok(!/https?:\/\/|\bimport\b|\brequire\(/.test(fs.readFileSync(R + '/' + f, 'utf8').replaceAll('https://ags.cuzk.gov.cz', '')), f);
});
