// Pozemek z veřejných služeb ČÚZK: parcela, terén DMR 5G, okolní domy, letecký snímek.
// Jediné místo v programu, které jde na internet. Ven odchází jen hledané území, parcela nebo adresa a souřadnice.
OpenStavby.mod('cuzk', 'Pozemek z ČÚZK', api => {
  const WEB = 'https://ags.cuzk.gov.cz/', RUIAN = WEB + 'arcgis/rest/services/RUIAN/MapServer/', VYSKY = WEB + 'arcgis2/rest/services/', OKRAJ = 30, MAX = 300;
  const DRUH = { 2: 'orná půda', 3: 'chmelnice', 4: 'vinice', 5: 'zahrada', 6: 'ovocný sad', 7: 'trvalý travní porost', 10: 'lesní pozemek', 11: 'vodní plocha', 13: 'zastavěná plocha', 14: 'ostatní plocha' };
  const text = s => String(s).trim().replace(/'/g, "''").replace(/[%_]/g, ''), velke = s => s.charAt(0).toUpperCase() + s.slice(1);

  async function stahni(url, p) {
    let r; try { r = await fetch(url + '?' + new URLSearchParams(p), { signal: AbortSignal.timeout(30000), credentials: 'omit', referrerPolicy: 'no-referrer' }); }
    catch { throw new Error('ČÚZK neodpovídá. Zkontroluj připojení a zkus to znovu.'); }
    if (!r.ok) throw new Error('ČÚZK vrátil chybu ' + r.status + '. Zkus to za chvíli.');
    return r;
  }
  async function dotaz(vrstva, p) {
    const d = await (await stahni(RUIAN + vrstva + '/query', { outSR: 5514, ...p, f: 'json' })).json();
    if (d.error) throw new Error('ČÚZK dotaz odmítl: ' + d.error.message);
    return d.features || [];
  }
  const vBode = (x, y) => ({ where: '1=1', geometry: x + ',' + y, geometryType: 'esriGeometryPoint', inSR: 5514, spatialRel: 'esriSpatialRelIntersects' });
  const vRamu = b => ({ where: '1=1', geometry: b.join(','), geometryType: 'esriGeometryEnvelope', inSR: 5514, spatialRel: 'esriSpatialRelIntersects' });

  // Katastrální území podle názvu; víc shod vrátí i s obcí
  async function uzemi(nazev) {
    const n = text(nazev), p = { outFields: 'kod,nazev,obec', returnGeometry: false };
    if (!n) throw new Error('Napiš katastrální území.');
    let F = await dotaz(7, { where: /^\d{6}$/.test(n) ? `kod=${n}` : `UPPER(nazev)=UPPER('${n}')`, ...p });
    if (!F.length) F = await dotaz(7, { where: `UPPER(nazev) LIKE UPPER('${n}%')`, ...p });
    if (!F.length) throw new Error(`Katastrální území „${nazev}“ neexistuje. Zkontroluj název.`);
    const U = F.map(f => f.attributes), O = new Map();
    if (U.length > 1) for (const f of await dotaz(12, { where: `kod IN (${[...new Set(U.map(u => u.obec))].join(',')})`, outFields: 'kod,nazev', returnGeometry: false })) O.set(f.attributes.kod, f.attributes.nazev);
    return U.map(u => ({ kod: u.kod, nazev: u.nazev, obec: O.get(u.obec) || '' })).sort((a, b) => a.nazev.localeCompare(b.nazev, 'cs'));
  }
  async function parcely(ku, cisla) {
    const C = cisla.split(/[,;]+/).map(c => c.trim()).filter(Boolean); if (!C.length) throw new Error('Napiš číslo parcely.');
    const V = [];
    for (const c of C) {
      const m = /^(st\.?\s*)?(\d+)\s*(?:\/\s*(\d+))?$/i.exec(c); if (!m) throw new Error(`„${c}“ není číslo parcely. Piš třeba 123/4 nebo st. 56.`);
      let F = await dotaz(5, { where: `katastralniuzemi=${+ku.kod} AND cisloparcely='${m[2]}${m[3] ? '/' + m[3] : ''}'`, outFields: 'cisloparcely,vymeraparcely,druhpozemkukod,druhcislovanikod,id' });
      if (F.length > 1) F = F.filter(f => (f.attributes.druhcislovanikod === 1) === !!m[1]);
      if (!F.length) throw new Error(`Parcela ${c} v území ${ku.nazev} není.`);
      V.push(F[0]);
    }
    return V;
  }
  async function podleAdresy(adresa) {
    const m = /^(.+?)\s+(\d+)(?:\/(\d+))?\s*[a-z]?\s*,?\s*(.*)$/i.exec(adresa.trim()); if (!m) throw new Error('Adresu piš jako „Ulice 12, Obec“.');
    const c = m[3] ? `cislodomovni=${m[2]} AND cisloorientacni=${m[3]}` : `(cislodomovni=${m[2]} OR cisloorientacni=${m[2]})`, zb = m[4] ? ` AND adresa LIKE '%${velke(text(m[4]))}%'` : '';
    const F = await dotaz(1, { where: `adresa LIKE '${velke(text(m[1]))} %' AND ${c}${zb}`, outFields: 'adresa' });
    if (!F.length) throw new Error('Adresa nenalezena. Zkontroluj velká písmena a háčky.');
    return F.map(f => ({ adresa: f.attributes.adresa, x: f.geometry.x, y: f.geometry.y }));
  }

  // Nekomprimovaný TIFF s výškami (32bit čísla po dlaždicích)
  function ctiTiff(buf) {
    const d = new DataView(buf), L = d.getUint16(0) === 0x4949, o = d.getUint32(4, L), T = {};
    if (d.getUint16(2, L) !== 42) throw new Error('ČÚZK poslal výšky v nečekaném formátu.');
    for (let i = 0; i < d.getUint16(o, L); i++) { const a = o + 2 + i * 12, typ = d.getUint16(a + 2, L), n = d.getUint32(a + 4, L), v = typ === 3 ? 2 : 4, zac = n * v > 4 ? d.getUint32(a + 8, L) : a + 8; T[d.getUint16(a, L)] = k => v === 2 ? d.getUint16(zac + k * 2, L) : d.getUint32(zac + k * 4, L); }
    const W = T[256](0), H = T[257](0), tw = T[322] ? T[322](0) : W, th = T[322] ? T[323](0) : T[278](0), of = T[324] || T[273], Z = new Float32Array(W * H), nx = Math.ceil(W / tw);
    if (T[258](0) !== 32 || (T[259] && T[259](0) !== 1)) throw new Error('ČÚZK poslal výšky v nečekaném formátu.');
    for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) Z[(H - 1 - r) * W + c] = d.getFloat32(of(Math.floor(r / th) * nx + Math.floor(c / tw)) + ((r % th) * tw + c % tw) * 4, L); // řádek 0 = jih
    return Z;
  }
  async function vysky(sluzba, e, n, S) {
    const h = S / 2 + .5, r = await stahni(VYSKY + sluzba + '/ImageServer/exportImage', { bbox: [e - h, n - h, e + h, n + h].join(','), bboxSR: 5514, imageSR: 5514, size: `${S + 1},${S + 1}`, format: 'tiff', pixelType: 'F32', interpolation: 'RSP_BilinearInterpolation', compression: 'None', noData: -9999, f: 'image' });
    const Z = ctiTiff(await r.arrayBuffer()); if (Z.length !== (S + 1) ** 2) throw new Error('ČÚZK poslal jinou velikost terénu.');
    return Z;
  }

  const uvnitr = (R, x, y) => { let v = false; for (const r of R) for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) v = !v; return v; };

  async function nacti(P, ku, hlas) {
    const xs = P.flatMap(f => f.geometry.rings.flat()), kr = (i, f) => f(...xs.map(b => b[i])), roz = Math.max(kr(0, Math.max) - kr(0, Math.min), kr(1, Math.max) - kr(1, Math.min));
    const S = Math.min(MAX, Math.max(80, Math.ceil((roz + 2 * OKRAJ) / 20) * 20)), e = Math.round((kr(0, Math.max) + kr(0, Math.min)) / 2), n = Math.round((kr(1, Math.max) + kr(1, Math.min)) / 2), b = [e - S / 2, n - S / 2, e + S / 2, n + S / 2];
    hlas('Stahuju terén, parcely a okolní domy…');
    const [T, D, PP, B] = await Promise.all([vysky('dmr5g', e, n, S), vysky('dmp', e, n, S).catch(() => null), dotaz(5, { ...vRamu(b), outFields: 'id,cisloparcely,druhcislovanikod' }), dotaz(3, { ...vRamu(b), outFields: 'cisladomovni,pocetpodlazi' })]);
    if (T.some(v => !(v > -100 && v < 1700))) throw new Error('Pro tohle místo nemá ČÚZK celý terén (možná hranice státu).');
    const body = R => R.map(r => r.slice(0, -1).map(([x, y]) => [Math.round((x - e) * 1000), Math.round((y - n) * 1000)])), moje = new Set(P.map(f => f.attributes.id)), mR = P.flatMap(f => body(f.geometry.rings));
    const vzorky = R => { const V = [], k = R[0], mn = (i, f) => Math.round(f(...k.map(q => q[i])) / 1000 + S / 2); for (let j = Math.max(0, mn(1, Math.min)); j <= Math.min(S, mn(1, Math.max)); j++) for (let i = Math.max(0, mn(0, Math.min)); i <= Math.min(S, mn(0, Math.max)); i++) if (uvnitr(R, (i - S / 2) * 1000, (j - S / 2) * 1000)) V.push(j * (S + 1) + i); return V; };
    const I = vzorky(mR), z0 = Math.round((I.length ? I : [...T.keys()]).reduce((s, i) => s + T[i], 0) / (I.length || T.length)), mm = v => Math.round((v - z0) * 1000);
    const domy = B.filter(f => f.geometry).map(f => {
      const R = body(f.geometry.rings), V = vzorky(R), med = V.map(i => D ? D[i] : NaN).sort((a, c) => a - c)[V.length >> 1], pata = Math.min(...(V.length ? V : [Math.max(0, Math.min(T.length - 1, Math.round(R[0][0][1] / 1000 + S / 2) * (S + 1) + Math.round(R[0][0][0] / 1000 + S / 2)))]).map(i => T[i])), st = R[0].reduce((s, q) => [s[0] + q[0] / R[0].length, s[1] + q[1] / R[0].length], [0, 0]);
      const zmereno = med > pata + 2 && med < 1700; // jinak odhad z počtu podlaží
      return { rings: R, z: mm(pata) - 500, vrch: mm(zmereno ? med : pata + 3 * (f.attributes.pocetpodlazi || 1)), odhad: !zmereno, cp: (f.attributes.cisladomovni || '').trim(), moje: uvnitr(mR, st[0], st[1]) };
    });
    return {
      zdroj: '© ČÚZK', datum: new Date().toISOString().slice(0, 10), souradnice: 'S-JTSK / Krovak East North (EPSG:5514), Bpv', e, n, z0, strana: S, oriznuto: roz + 2 * OKRAJ > MAX,
      ku: ku.nazev, kuKod: ku.kod, cisla: P.map(f => (f.attributes.druhcislovanikod === 1 ? 'st. ' : '') + f.attributes.cisloparcely), vymera: P.reduce((s, f) => s + f.attributes.vymeraparcely, 0), druhy: [...new Set(P.map(f => DRUH[f.attributes.druhpozemkukod] || 'neznámý druh'))],
      vysky: Array.from(T, mm), parcely: PP.filter(f => f.geometry).map(f => ({ c: (f.attributes.druhcislovanikod === 1 ? 'st. ' : '') + f.attributes.cisloparcely, rings: body(f.geometry.rings), moje: moje.has(f.attributes.id) })), domy
    };
  }

  api.cuzk = {
    uzemi, podleAdresy,
    pozemek: async (ku, cisla, hlas) => { hlas('Hledám parcelu…'); return nacti(await parcely(ku, cisla), ku, hlas); },
    pozemekVBode: async (b, hlas) => {
      hlas('Hledám parcelu…'); const [P, U] = await Promise.all([dotaz(5, { ...vBode(b.x, b.y), outFields: 'cisloparcely,vymeraparcely,druhpozemkukod,druhcislovanikod,id' }), dotaz(7, { ...vBode(b.x, b.y), outFields: 'kod,nazev', returnGeometry: false })]);
      if (!P.length || !U.length) throw new Error('Na téhle adrese ČÚZK nevede parcelu.'); return nacti(P.slice(0, 1), U[0].attributes, hlas);
    },
    snimek: async (p, bodu) => { const h = p.strana / 2; return createImageBitmap(await (await stahni(WEB + 'arcgis1/rest/services/ORTOFOTO/MapServer/export', { bbox: [p.e - h, p.n - h, p.e + h, p.n + h].join(','), bboxSR: 5514, imageSR: 5514, size: `${bodu},${bodu}`, format: 'jpg', f: 'image' })).blob()); }
  };
  api.ctiTiff = ctiTiff;
});
