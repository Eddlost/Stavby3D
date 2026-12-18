# Studie pozemku a objemu

Stránka `studie/index.html`: pozemek z ČÚZK a hmoty domu, ovládání jako v Minecraftu. Vznikla jako první verze projektu, 2D kreslení se od ní oddělilo do repozitáře [AutoEd](https://github.com/Eddlost/AutoEd).

## Fáze návrhu

Ve 3D se pohybuješ jako ve hře, ve 2D jako v běžném CADu (výběr, okno, úchopy, kolečko).

1. **Pozemek:** parcela, terén, katastr a okolní domy z ČÚZK. Jen prohlížení, bez nástrojů.
2. **Situace:** 2D papír s vrstevnicemi. Dům, garáž, stání, příjezd, opěrné zdi, sítě a kóty. Hlídá plochy a odstupy.
3. **Objem:** hmoty vytažené z půdorysu v situaci, podlaží i posun o půl patra, limity územního plánu, odstupy, bilance.
4. **Konstrukce:** výkopy, stěny, desky, základy, otvory; objem je vidět průhledně.

## Zásady

- **Žádné balíčky.** Žádné `node_modules`, žádné knihovny ze sítě. Hlídá to test.
- **Jediné spojení ven je ČÚZK** (`mody/cuzk.js`), a jen když načítáš pozemek nebo jeho letecký snímek.
- **Rozměry jsou skutečné,** v milimetrech. Blok je stavební prvek, ne krychle.
- **I základní bloky jsou mód.** Používají stejné rozhraní jako cizí rozšíření.

## Složky

| Cesta | Obsah |
|---|---|
| `src/jadro.js` | model, geometrie, výkopy, výměry, zpět/vpřed; běží i bez prohlížeče |
| `src/hmoty.js` | objem stavby, podlaží, bilance, odstupy |
| `src/situace.js` | náčrt situace: plochy, trasy, bilance, kreslení papíru |
| `src/zobrazeni.js` | kreslení přes WebGL2 |
| `src/app.js` | ovládání a obrazovka |
| `mody/` | bloky; nejkratší ukázka je `fotovoltaika.js` |
| `test/test.js` | `node test/test.js` |

## Výkon

MacBook s M1 Pro, Chromium, plocha 3024 × 1890 bodů, oblet a průlet budovou (konstrukce, TZB, panely):

| Prvků | Snímků za sekundu | Čas grafiky na snímek |
|---|---|---|
| 10 000 | 120 (strop displeje) | 3,7 ms |
| 50 000 | 120 (strop displeje) | 5,0 ms |
| 100 000 | 120 (strop displeje) | 7,5 ms |

Prvky jsou kvádry a válce. Složitější tvary (tvarovky, profily oken) budou náročnější.

## Data pozemku

Parcely a domy jsou z RÚIAN, terén z DMR 5G, výšky domů z digitálního modelu povrchu, snímek z Ortofota ČR. Zdroj: © ČÚZK.
Souřadnice jsou S-JTSK (EPSG:5514), výšky Bpv. Osa y míří na sever mapy, ne na zeměpisný sever.
Data stačí na studii. Na projekt je potřeba geodetické zaměření.

## Jak se počítá objem

- **Výška nad terénem:** koruna atiky minus nejnižší původní terén po obvodu hmoty.
- **Objem nad podlahou:** od podlahy po horní líc střešní desky, bez atiky a základů. Není to normový obestavěný prostor.
- **Zastavěná plocha a podlaží:** překryv hmot se počítá jednou.
- **Limity** zadává uživatel. Program je nezná a neověřuje, co územní plán měří jinak.

## Volný tvar

Soubor projektu může nést `vize`: trojúhelníkovou síť odjinud (třeba z Blenderu). Program ji zobrazí na pozemku, ale neumí ji upravit ani změřit.

## Známá omezení

- Pozemek má nejvýš 300 × 300 m. Okolní domy mají plochou střechu ve střední výšce.

- Rohy stěn se napojují jen v pravém úhlu.
- Výkop má krok 250 mm, stěny jámy jsou svislé. Zásyp vrací terén nejvýš po původní úroveň.
- Hmoty jsou obdélníky s plochou střechou. Šikmé střechy zatím nejsou.
- Trasy sítí kreslí uživatel, program neví, kudy skutečně vedou.
- Chybí IFC a export výkresů.
