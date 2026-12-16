// Připomínky ze Stavby3D pro agenta.
//   node nastroje/pripominky.js                         vypíše nevyřízené
//   node nastroje/pripominky.js --cekej                 čeká na nově předané a vypíše je
//   node nastroje/pripominky.js odpovez 3 hotovo "Text" zapíše odpověď (stav: hotovo | dotaz)
//   node nastroje/pripominky.js model                   oznámí appce novou verzi modelu (změna jen v modely/)
//   node nastroje/pripominky.js appka                   vyzve k obnovení stránky (změna v src/ nebo index.html)
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const STAV = path.join(__dirname, '..', 'modely', 'cernolice-stav.js'), SLOZKA = process.env.S3_SLOZKA || path.join(os.homedir(), 'Downloads');
const cti = () => { let o; new Function('S3', fs.readFileSync(STAV, 'utf8'))({ stav: q => { o = q; } }); return o; };
const pis = o => fs.writeFileSync(STAV, `S3.stav(${JSON.stringify(o)});\n`);
// Chrome přidá k opakovaně staženému souboru „ (1)“, proto se bere nejnovější
const soubor = () => fs.readdirSync(SLOZKA).map(n => n.normalize('NFC')).filter(n => /^Stavby3D připomínky cernolice.*\.json$/.test(n)).map(n => path.join(SLOZKA, n)).sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0];
const nove = () => { const f = soubor(); if (!f) return []; let d; try { d = JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return []; } if (d.format !== 'stavby3d-pripominky/1') return []; const o = cti().odpovedi; return d.pripominky.filter(q => q.stav === 'predano' && !o[q.uid || q.cislo]); };
const vypis = L => L.forEach(q => console.log(`#${q.cislo} ${q.text}\n   prvek: ${q.prvek ? `${q.prvek.n} (${q.prvek.id})` : '–'} | plán ${q.vykres.join(', ')} mm, výška ${q.bod[2]} m${q.rentgen ? ' | rentgen' : ''}${q.faze !== 17 ? ' | fáze ' + q.faze : ''}`));
const [co, ...a] = process.argv.slice(2);
if (co === 'odpovez') { const [c, s, t] = a; if (!/^\d+$/.test(c) || !['hotovo', 'dotaz'].includes(s) || !t) { console.error('Použití: odpovez ČÍSLO hotovo|dotaz "text"'); process.exit(1); } const o = cti(); const f = soubor(), q = f && JSON.parse(fs.readFileSync(f, 'utf8')).pripominky.find(w => w.cislo === +c); o.odpovedi[q && q.uid || c] = { stav: s, odpoved: t }; pis(o); console.log('Zapsáno.'); }
else if (co === 'model') { const o = cti(); o.model++; pis(o); console.log('Verze modelu: ' + o.model); }
else if (co === 'appka') { const o = cti(); o.appka = (o.appka || 0) + 1; pis(o); console.log('Verze aplikace: ' + o.appka); }
else if (co === '--cekej') { const z = () => { const L = nove(); if (L.length) { vypis(L); process.exit(0); } }; z(); setInterval(z, 2000); }
else { const L = nove(); L.length ? vypis(L) : console.log('Žádné nevyřízené připomínky.'); }
