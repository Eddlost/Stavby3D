// Prvky situace. role určuje, do čeho se počítají: budova, zpevnene, zed, sit, kota.
OpenStavby.mod('situace', 'Situace', api => {
  const B = (id, nazev, tvar, role, barva, dal = {}) => api.blok({ id, nazev, druh: 'situace', tvar, role, faze: ['situace'], barva: [...barva, 255], ...dal });
  const MEDIA = { 'voda': { znak: 'V', barva: '#1d5fd0' }, 'splašky': { znak: 'K', barva: '#8a5a2b' }, 'dešťová': { znak: 'D', barva: '#8b2fc0' }, 'elektřina': { znak: 'E', barva: '#d92020' }, 'plyn': { znak: 'P', barva: '#b88600' }, 'sdělovací': { znak: 'S', barva: '#23833a' } };
  B('dum', 'Dům', 'obdelnik', 'budova', [172, 172, 172]);
  B('garaz', 'Garáž', 'obdelnik', 'budova', [205, 203, 198]);
  B('stani', 'Stání', 'obdelnik', 'zpevnene', [226, 222, 212], { rozmer: [2500, 5000] }); // kolmé stání osobního auta
  B('plocha', 'Plocha', 'obdelnik', 'zpevnene', [232, 228, 218]);
  B('komunikace', 'Příjezd', 'trasa', 'zpevnene', [216, 211, 200], { q: { klic: 'sirka', nazev: 'šířka', hodnoty: [1000, 1200, 1500, 2000, 2500, 3000, 3500, 4000, 5500], vychozi: 3000 } });
  B('zed', 'Opěrná zeď', 'trasa', 'zed', [60, 60, 60], { q: { klic: 'sirka', nazev: 'tloušťka', hodnoty: [200, 250, 300, 400, 500], vychozi: 250 } });
  B('sit', 'Síť', 'trasa', 'sit', [29, 95, 208], { media: MEDIA, q: { klic: 'medium', nazev: 'druh', hodnoty: Object.keys(MEDIA), vychozi: 'voda', vyber: true, ukaz: v => v } });
  B('kota', 'Kóta', 'kota', 'kota', [17, 17, 17]);
  api.blok({ id: 'stah', nazev: 'Upravit', druh: 'tah', faze: ['situace'], barva: [224, 150, 70, 255] });
  api.blok({ id: 'spresun', nazev: 'Přesunout', druh: 'presun', faze: ['situace'], barva: [96, 150, 200, 255] });
});
