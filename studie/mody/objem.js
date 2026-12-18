// Nástroje fáze Objem: hmota v podlažích, vytažení strany, přesun a kopie.
OpenStavby.mod('objem', 'Objem stavby', api => {
  const P = () => api.model.projekt, cz = v => Math.abs(v) < .5 ? '±0,000' : (v > 0 ? '+' : '−') + Math.abs(v / 1000).toFixed(3).replace('.', ',');
  api.blok({ id: 'hmota', nazev: 'Hmota', druh: 'hmota', faze: ['objem'], barva: [240, 236, 228, 255],
    q: { klic: 'n', nazev: 'podlaží', hodnoty: [1, 2, 3, 4, 5, 6, 7, 8], vychozi: 2, min: 1, max: 40, cele: true, jed: '×' },
    h: { klic: 'posun', nazev: 'podlaha', hodnoty: [-1, -.5, 0, .5, 1], vychozi: 0, min: -20000, max: 20000, ukaz: v => cz(v * P().kv), doMm: v => Math.round(v * P().kv), zMm: v => v / P().kv } });
  api.blok({ id: 'tah', nazev: 'Vytáhnout', druh: 'tah', faze: ['objem'], barva: [224, 150, 70, 255] });
  api.blok({ id: 'presun', nazev: 'Přesunout', druh: 'presun', faze: ['objem'], barva: [96, 150, 200, 255] });
  api.vyskovaKota = cz;
});
