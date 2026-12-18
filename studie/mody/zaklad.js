// Základní bloky. Používají stejné rozhraní jako každý cizí mód.
// q = rozměr na Q/E, h = na H, p = jen v tabulátoru. Tabulátor přijme i hodnotu mimo nabídku.
OpenStavby.mod('zaklad', 'Základní stavba', api => {
  api.blok({ id: 'cara', nazev: 'Čára', druh: 'cara', faze: ['objem', 'konstrukce'], barva: [255, 140, 30, 255] });
  api.blok({ id: 'vykop', nazev: 'Výkop', druh: 'vykop', barva: [128, 92, 60, 255],
    q: { klic: 'hloubka', nazev: 'hloubka', hodnoty: [250, 500, 750, 1000, 1250, 1500, 2000, 2500, 3000, 3500, 4000], vychozi: 1000 } });
  api.blok({ id: 'zemina', nazev: 'Zemina', druh: 'zemina', barva: [104, 132, 70, 255],
    q: { klic: 'strana', nazev: 'lopata', hodnoty: [250, 500, 1000, 2000], vychozi: 1000 },
    h: { klic: 'vrstva', nazev: 'vrstva', hodnoty: [250, 500, 1000], vychozi: 500 } });
  api.blok({ id: 'deska', nazev: 'ŽB deska', druh: 'deska', barva: [176, 178, 180, 255], vzor: 2,
    q: { klic: 't', nazev: 'tloušťka', hodnoty: [100, 150, 200, 250, 300, 400], vychozi: 250 } });
  api.blok({ id: 'pas', nazev: 'Zákl. pas', druh: 'pas', barva: [142, 146, 150, 255], vzor: 2,
    q: { klic: 's', nazev: 'šířka', hodnoty: [300, 400, 500, 600, 750, 1000], vychozi: 500 },
    h: { klic: 'v', nazev: 'výška', hodnoty: [500, 600, 800, 1000, 1200], vychozi: 800 } });
  api.blok({ id: 'stena', nazev: 'Zdivo', druh: 'stena', barva: [196, 112, 78, 255], vzor: 1,
    q: { klic: 't', nazev: 'tloušťka', hodnoty: [80, 100, 115, 140, 150, 175, 190, 200, 240, 250, 300, 380, 440, 500], vychozi: 300 },
    h: { klic: 'v', nazev: 'výška', hodnoty: [1000, 2500, 2750, 3000, 3500], vychozi: 2750 } });
  api.blok({ id: 'izolant', nazev: 'Izolant', druh: 'plast', barva: [240, 236, 214, 255], vzor: 3,
    q: { klic: 't', nazev: 'tloušťka', hodnoty: [20, 50, 80, 100, 120, 140, 160, 180, 200, 220, 240, 300], vychozi: 160 } });
  api.blok({ id: 'okno', nazev: 'Okno', druh: 'otvor', barva: [70, 78, 86, 255], sklo: true,
    q: { klic: 'sirka', nazev: 'šířka', hodnoty: [500, 750, 1000, 1250, 1500, 2000, 2500, 3000], vychozi: 1500 },
    h: { klic: 'vyska', nazev: 'výška', hodnoty: [500, 750, 1000, 1250, 1500], vychozi: 1500 },
    p: { klic: 'parapet', nazev: 'parapet', hodnoty: [0, 900], vychozi: 900, min: 0 } });
  api.blok({ id: 'dvere', nazev: 'Dveře', druh: 'otvor', barva: [120, 82, 52, 255], sklo: false,
    q: { klic: 'sirka', nazev: 'šířka', hodnoty: [700, 800, 900, 1000, 1250, 1500], vychozi: 1000 },
    h: { klic: 'vyska', nazev: 'výška', hodnoty: [2000, 2100, 2250], vychozi: 2100 },
    p: { klic: 'parapet', nazev: 'práh nad podlahou', hodnoty: [0], vychozi: 0, min: 0 } });

  api.ukazatel('Výkop', m => m.teren.vykop / 1e9, 'm³');
  api.ukazatel('Beton', m => api.soucet('deska').objem + api.soucet('pas').objem, 'm³');
  api.ukazatel('Zdivo', m => api.soucet('stena').objem, 'm³');
  api.ukazatel('Izolant', m => api.soucet('izolant').plocha, 'm²');
});
