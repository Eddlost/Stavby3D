// Ukázkový mód: jeden blok a jeden ukazatel. Takhle vypadá celé rozšíření.
OpenStavby.mod('fotovoltaika', 'Fotovoltaika', api => {
  const VYKON = 450; // Wp, výkon ukázkového panelu
  api.blok({ id: 'panel', nazev: 'FV panel', druh: 'kus', barva: [28, 44, 92, 255], vzor: 4, rozmer: [1722, 1134, 35] });
  api.ukazatel('Fotovoltaika', () => api.soucet('panel').ks * VYKON / 1000, 'kWp');
});
