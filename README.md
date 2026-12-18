# Stavby3D

Prohlídka domu v detailu provádění stavby. Chůze jako v Minecraftu, rentgen, řez, postup výstavby, připomínky.

**Na webu:** https://eddlost.github.io/Stavby3D/ (počítač s myší, Chrome).

**Spuštění u sebe:** dvojklik na `index.html` (Chrome). Žádná instalace, server ani internet. Nápověda: klávesa H.

| Složka | Obsah |
|---|---|
| `src/` | program: `jadro` (tvary, kolize), `stavitel` (zápis prvků), `zobrazeni` (WebGL2), `app` (ovládání) |
| `modely/` | RD Černolice: `cernolice` konstrukce, `cernolice-tzb` rozvody a nálezy, `cernolice-teren` DMR 5G, `cernolice-stav` odpovědi agenta |
| `test/` | `node test/test.js --prisne`: objemy, trubky v betonu bez prostupu, volné konce trubek. `node test/krizeni.js`: trubky skrz sebe (zbývá jen napojení přípojky v RŠ3) |
| `studie/` | starší studie pozemku a objemu: parcela a terén z ČÚZK, situace, hmoty; má vlastní README a test |
| `nastroje/` | `pripominky.js`: výpis, čekání, odpověď |

**Souřadnice:** X = (x − 25000) / 1000, Y = (y − 90000) / 1000 z modelu půdorysu v mm. Výška v metrech od ±0,000 = 367,900.

**Připomínky:** uživatel stiskne K, potom O → Předat agentovi. Soubor jde do `~/Downloads`. Agent spustí `node nastroje/pripominky.js --cekej`, upraví model, spustí test, zapíše `odpovez ČÍSLO hotovo "text"` a nakonec `model` (načte se samo), při změně v `src/` místo toho `appka` (uživatel obnoví stránku).

**Dveře:** `b.dvere(klíč, název, otevřené, zavřené, vlastnosti)` ve `stavitel.js`. **Řez:** `src/rez.js` počítá plochy řezu z trojúhelníků, šrafy podle materiálu jsou v `zobrazeni.js` (`SRAFA`).

Rozvody (ZTI, UT, chlazení, VZT, elektro) jsou NÁVRH, ve výkresech PE1 nejsou. Model je školní projekt, nestavět podle něj. Terén: DMR 5G, © ČÚZK.

**Vlastní AI agent** (Claude Code, Codex, Cursor…): postup je v [AGENTS.md](AGENTS.md).

## Licence

[MIT](LICENSE). Používej, upravuj a šiř, jen nech uvedeného autora.
