// Zátěžový test: velká budova s konstrukcí, TZB a panely na střeše.
OpenStavby.mod('zatez', 'Velká budova (test výkonu)', api => {
  const T = { zsloup: ['Sloup', [165, 168, 172, 255]], zdeska: ['Stropní pole', [186, 188, 190, 255]], zfasada: ['Fasádní panel', [108, 132, 148, 255]],
    zpricka: ['Příčka', [226, 222, 212, 255]], zvoda: ['Voda', [50, 120, 210, 255]], ztopeni: ['Topení', [205, 60, 50, 255]],
    zkanal: ['Kanalizace', [140, 96, 60, 255]], zvzt: ['VZT', [176, 190, 196, 255]], zpanel: ['FV panel', [28, 44, 92, 255], 4] };
  for (const id in T) api.typ({ id, nazev: T[id][0], barva: T[id][1], vzor: T[id][2] || 0 });

  api.velkaBudova = (n, patra) => {
    const P = [], B = 24000, KV = 3500, M = 8000;
    let s = 7; const nah = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const kv = (typ, x, y, z, l, w, h, u = 0) => P.push({ druh: 'kvadr', typ, x, y, z, l, w, h, u });
    const naStrese = 400, naPatro = Math.floor((n - naStrese) / patra);
    for (let p = 0; p < patra; p++) {
      const z = 1500 + p * KV, zac = P.length;
      for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) kv('zdeska', -B + M * (i + .5), -B + M * (j + .5), z - 250, M, M, 250);
      for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) kv('zsloup', -B + M * i, -B + M * j, z, 400, 400, KV - 250);
      for (let i = 0; i < 16; i++) for (const q of [-1, 1]) {
        const o = -B + 3000 * (i + .5);
        kv('zfasada', o, q * (B + 300), z, 2980, 120, i % 2 ? 1000 : KV - 10); kv('zfasada', q * (B + 300), o, z, 120, 2980, i % 2 ? 1000 : KV - 10);
      }
      for (let i = 0; i < 50; i++) { const a = nah() < .5; kv('zpricka', -B + 2000 + 1000 * Math.floor(nah() * 45), -B + 2000 + 1000 * Math.floor(nah() * 45), z, a ? 4000 : 125, a ? 125 : 4000, 3000); }
      while (P.length - zac < naPatro) {
        const r = nah(), typ = r < .4 ? 'zvoda' : r < .7 ? 'ztopeni' : r < .85 ? 'zkanal' : 'zvzt';
        const x = -B + 250 * Math.floor(nah() * 176), y = -B + 250 * Math.floor(nah() * 176), zz = z + 2600 + 120 * Math.floor(nah() * 5), L = 1000 + 500 * Math.floor(nah() * 8);
        if (typ === 'zvzt') kv(typ, x + L / 2, y, zz - 150, L, 400, 250);
        else if (nah() < .12) P.push({ druh: 'trubka', typ, d: 110, a: [x, y, z], b: [x, y, z + KV - 250] });
        else { const a = nah() < .5; P.push({ druh: 'trubka', typ, d: typ === 'zkanal' ? 110 : 40, a: [x, y, zz], b: a ? [x + L, y, zz] : [x, y + L, zz] }); }
      }
    }
    const z = 1500 + patra * KV;
    for (let i = 0; P.length < n; i++) kv('zpanel', -B + 1500 + (i % 24) * 1900, -B + 1500 + Math.floor(i / 24) * 1400, z - 250, 1722, 1134, 35);
    return P;
  };
});
