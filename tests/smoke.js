const { JSDOM, requestInterceptor } = require('jsdom');
// il contatore di visite (GoatCounter) non va mai contattato dai test: si risponde con uno script vuoto
const GC = 'https://gc.zgo.at/count.js', gcCalls = [];
const noCount = () => ({ interceptors: [requestInterceptor(req => { if (/goatcounter|zgo\.at/.test(req.url)) { gcCalls.push(req.url); return new Response('', { headers: { 'Content-Type': 'application/javascript' } }); } })] });
const fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..');
// Smoke test: carica la pagina in jsdom (canvas finto), simula alcune risposte e controlla traguardi e avvisi.
async function run(label, htmlFile, useFetch){
  const html = fs.readFileSync(path.join(root, htmlFile), 'utf8');
  const errors = [];
  const dom = new JSDOM(html, { runScripts: 'dangerously', resources: noCount(), url: 'http://localhost/', pretendToBeVisual: true,
    beforeParse(w){
      w.Path2D = class { constructor(){} addPath(){} };
      const noop = new Proxy(function(){}, { get: (t,k)=> k==='isPointInPath' ? ()=>false : (k==='measureText'? ()=>({width:0}) : noop), apply: ()=>undefined, set: ()=>true });
      w.HTMLCanvasElement.prototype.getContext = ()=>noop;
      w.document.createElement.bind(w.document);
      w.addEventListener('error', e=>errors.push(e.message));
      w.confirm = ()=>true;
      Object.defineProperty(w.HTMLElement.prototype,'clientWidth',{get(){return 800}});
      Object.defineProperty(w.HTMLElement.prototype,'clientHeight',{get(){return 600}});
      if(useFetch){ w.fetch = (u)=>Promise.resolve({ json: ()=>Promise.resolve(JSON.parse(fs.readFileSync(path.join(root,u),'utf8'))) }); }
      w.localStorage.clear();
    }});
  // load external app.js manually for the multi-file variant
  if(useFetch){ const s = dom.window.document.createElement('script'); s.textContent = fs.readFileSync(path.join(root,'app.js'),'utf8'); dom.window.document.body.appendChild(s); }
  await new Promise(r=>setTimeout(r,1500));
  const w = dom.window, d = w.document, $ = id=>d.getElementById(id);
  console.log(label, 'tot=', $('tot').textContent, 'regs=', d.querySelectorAll('#regs details.reg').length, 'ach=', $('achc').textContent);
  const time0 = $('time').firstChild.textContent;
  $('rarbox').click(); const rarToast = d.body.textContent.includes('💎 Punti rarità: Più un comune è piccolo');
  $('go').click();
  const inp = $('inp'); const type = v=>{ inp.value = v; inp.dispatchEvent(new w.Event('input')); };
  type('vodo di cadore'); console.log(' after vodo di cadore:', $('cnt').textContent);
  type('Calalzo'); type('calalzo di cadore'); console.log(' after calalzo:', $('cnt').textContent);
  type('Lampedusa e Linosa'); type('lipari'); type('leni'); type('malfa'); type('santa marina salina');
  console.log(' after eolie:', $('cnt').textContent, '| ach:', $('achc').textContent);
  const al = $('achlist').textContent; console.log(' Eolie in list:', /Isole Eolie/.test(al), '| Cammini section:', /Cammini/.test(al), '| Costa:', /Costa italiana/.test(al));
  type('roma'); type('roma'); console.log(' dup notice:', d.querySelector('div[style*="--bad"]').textContent);
  console.log(' islands groups text:', (al.match(/Isole minori italiane[^\n]*/)||[''])[0].slice(0,60));
  // omonimi: "castro" vale per Castro (BG) e Castro (LE)
  const raffica = () => (($('achlist').textContent.match(/(🔒|⚡) Raffica/)||[])[1]);
  const raf0 = raffica();
  const before = +$('cnt').textContent; type('castro');
  const raf1 = raffica(), rafSaved = (JSON.parse(w.localStorage.getItem('comuniQuizV1')).a||[]).includes('raffica');
  console.log(' raffica:', raf0, '->', raf1, '| salvata:', rafSaved); const afterCastro = +$('cnt').textContent;
  type('Castro'); const castroDup = d.querySelector('div[style*="--bad"]').textContent;
  console.log(' castro:', before, '->', afterCastro, '| dup:', castroDup);
  // tema (nelle impostazioni ⚙️): chiaro, scuro, automatico; il pulsante scelto resta premuto
  const docEl = d.documentElement, themes = [], setClosed0 = $('setbox').hidden;
  $('settings').click(); const setOpened = !$('setbox').hidden && $('settings').getAttribute('aria-expanded') === 'true';
  for(const t of ['light', 'dark', '']){ const b = d.querySelector('#themeSeg button[data-t="'+t+'"]'); b.click(); themes.push((docEl.dataset.theme||'auto') + ':' + (w.localStorage.getItem('comuniQuizTheme')||'-') + ':' + b.getAttribute('aria-pressed') + ':' + d.querySelectorAll('#themeSeg [aria-pressed="true"]').length); }
  d.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape' })); const setClosed = $('setbox').hidden && $('settings').getAttribute('aria-expanded') === 'false';
  console.log(' impostazioni: chiuse', setClosed0, '| aperte', setOpened, '| Esc', setClosed);
  console.log(' theme cycle:', themes.join(' | '));
  // traguardi segreti: nascosti fino a 69 e 420 comuni
  const map = JSON.parse(fs.readFileSync(path.join(root, 'data/map.json'), 'utf8')), names = map.n;
  let ni = 0; const fillTo = n => { while(+$('cnt').textContent < n && ni < names.length) type(names[ni++]); };
  const achText = () => $('achlist').textContent;
  const tourRow = (re = /(🔒|🧭) Giro delle province\s*(\d+\/\d+)/) => { const m = achText().match(re); return m ? m[1]+' '+m[2] : '?'; };
  const italyRow = () => tourRow(/(🔒|🇮🇹) Giro d’Italia\s*(\d+\/\d+)/);
  const tour0 = tourRow(), italy0 = italyRow();
  fillTo(60); const sec60 = achText();
  fillTo(69); const sec69 = achText();
  fillTo(420); const sec420 = achText();
  // giro delle province: un comune per ciascuna provincia
  const provs = [...new Set(map.p)], tourBefore = tourRow();
  provs.forEach(p => { const i = map.p.indexOf(p); if(!tourRow().startsWith('🧭')) type(names[i]); });
  const tourAfter = tourRow(), italyAfter = italyRow();
  console.log(' province tour:', tour0, '->', tourBefore, '->', tourAfter, '| italy:', italy0, '->', italyAfter);
  const pops = JSON.parse(fs.readFileSync(path.join(root, 'data/extra.json'), 'utf8')).pop;
  const popShown = $('pop').textContent, popExpected = [...names.keys()].filter(i => w.document.querySelector('#regs li[data-i="'+i+'"]')).reduce((a,i)=>a+pops[i],0);
  console.log(' persone beccate:', popShown);
  const recRows = () => [...$('achlist').querySelectorAll('.ai')].filter(e => /Il (più|meno) /.test(e.textContent)).map(e => [...e.children].map(c => c.textContent).join(' = '));
  const rec0 = recRows();
  ['Predoi', 'Lampedusa e Linosa', 'Atrani', 'Morterone'].forEach(type);
  const rec1 = recRows();
  console.log(' records:', rec1.join(' | '));
  // storia, repubbliche marinare, confini
  const row = re => ([...$('achlist').querySelectorAll('.ai')].find(e => re.test(e.textContent)) || {}).textContent || '?';
  const mar0 = row(/Le quattro repubbliche/);
  ['Amalfi', 'Genova', 'Pisa', 'Venezia'].forEach(type);
  const mar1 = row(/Le quattro repubbliche/), mar2 = row(/Non erano solo quattro/);
  type('San Giustino'); const cosp = row(/Repubblica di Cospaia/);
  const confRows = ['la Francia', 'la Svizzera', 'l’Austria', 'la Slovenia', 'San Marino', 'il Vaticano'].map(s => (row(new RegExp('Tutto il confine con ' + s)).match(/\d+\/\d+$/) || ['?'])[0].split('/')[1]);
  ['Livo (CO)', 'Ventimiglia', 'Como', 'Brennero', 'Gorizia', 'Rimini'].forEach(n => type(n.replace(/ \(..\)$/, '')));
  const giro = row(/Giro delle frontiere/);
  console.log(' storia:', mar0.slice(0, 2), '->', mar1, '|', mar2.slice(0, 2), '|', cosp.slice(0, 60), '| confini', confRows.join(','), '|', giro);
  // capoluoghi: si trovano tutti scrivendone i nomi
  const caps = JSON.parse(fs.readFileSync(path.join(root, 'data/extra.json'), 'utf8')).cap;
  const capBefore = (achText().match(/Tutti i capoluoghi\s*(\d+\/\d+)/)||[])[1];
  caps.forEach(i => type(names[i].split('/')[0]));
  const capAfter = (achText().match(/(🔒|🏛️) Tutti i capoluoghi\s*(\d+\/\d+)/)||[]).slice(1).join(' ');
  console.log(' capoluoghi:', capBefore, '->', capAfter);
  // comuni piccoli: rarità, borghi, tesori di provincia
  const PMAX = Math.max(...pops), rar = pops.map(x => Math.max(1, Math.round(10*Math.log10(PMAX/x))));
  const foundIdx = () => [...names.keys()].filter(i => w.document.querySelector('#regs li[data-i="'+i+'"]'));
  const tesori = [...new Set(map.p)].map(p => map.p.reduce((b, q, i) => q === p && (b < 0 || pops[i] < pops[b]) ? i : b, -1));
  [...names.keys()].filter(i => pops[i] < 100).forEach(i => type(names[i].split('/')[0]));
  tesori.forEach(i => type(names[i].split('/')[0]));
  const fi = foundIdx(), rarShown = $('rar').textContent, rarExpected = fi.reduce((a,i)=>a+rar[i],0).toLocaleString('it-IT');
  const small = achText(), borghi = fi.filter(i => pops[i] < 1000).length;
  console.log(' rarità:', rarShown, '| borghi:', borghi, '| tesori:', (small.match(/Tesori di provincia\s*\d+\/\d+/)||['?'])[0]);
  console.log(' secrets:', [sec60, sec69, sec420].map(t => (t.match(/Segreti\s*\d+\/\d+/)||['?'])[0]).join(' -> '));
  // pannello laterale: schede, filtro dei traguardi, ordinamento delle regioni
  const tabs0 = $('paneA').hidden && !$('paneR').hidden; $('tabA').click();
  const tabs1 = !$('paneA').hidden && $('paneR').hidden && $('tabA').getAttribute('aria-selected') === 'true'; $('tabR').click();
  // righe pesate: Italia a piedi vale data-w obiettivi
  const filt = f => { d.querySelector('#achfilt [data-f="' + f + '"]').click(); return [...$('achlist').querySelectorAll('.ai')].reduce((a, e) => a + (+e.dataset.w || 1), 0); };
  const nAll = filt('all'), nDone = filt('done'), nTodo = filt('todo'); filt('all');
  const [achN, achT] = [+$('achn').textContent, +$('acht').textContent];
  const order = () => [...d.querySelectorAll('#regs > .reg')].sort((a,b) => a.style.order - b.style.order).map(e => e.querySelector('.rn').textContent);
  const sortBy = s => { d.querySelector('#regsort [data-s="' + s + '"]').click(); return order(); };
  const numOf = n => { const e = [...d.querySelectorAll('#regs > .reg')].find(x => x.querySelector('.rn').textContent === n); return parseInt(e.querySelector('summary .c').textContent) || 0; };
  const pctOf = n => { const e = [...d.querySelectorAll('#regs > .reg')].find(x => x.querySelector('.rn').textContent === n); return parseInt(e.querySelector('.pc').textContent) || 0; };
  const byPct = sortBy('pct'), byNum = sortBy('num'), numMode = $('regs').dataset.sort + ':' + d.querySelectorAll('#regs > .reg > summary > .c > b').length, byMiss = sortBy('miss'), missPc = [...d.querySelectorAll('#regs .pc')].map(e => e.textContent), byAz = sortBy('az');
  const totRow = d.querySelector('#regs > .regtot'), provPc = [...d.querySelectorAll('#regs .prov .pc, #regs .prov0 .pc')];
  console.log(' side: tabs', tabs0, tabs1, '| traguardi', nDone, '+', nTodo, '=', nAll, '(', achN, '/', achT, ') | % first:', byPct[0], '| az first:', byAz[0]);
  console.log(' errors:', errors.length ? errors : 'none');
  const ok = (cond, msg) => { if (!cond) { console.error('FAIL (' + label + '): ' + msg); process.exitCode = 1; } };
  ok($('tot').textContent === '7896', 'totale comuni');
  ok(time0 === '0:00:00', 'timer a zero al caricamento (era ' + time0 + ')');
  ok(errors.length === 0, 'errori JS');
  ok(/^🔒/.test(mar0) && /^⚓ Le quattro repubbliche marinarei quattro stemmi/.test(mar1) && /^🔒 Non erano solo quattro0\/3$/.test(mar2), 'repubbliche marinare: le quattro, la nota delle altre nascosta');
  ok(/^📜 Repubblica di Cospaiadal 1441/.test(cosp), 'Cospaia sbloccata da San Giustino, con la nota');
  // comuni trovati per traguardo: una riga per gruppo, solo comuni trovati; il gruppo "tutte le isole" (union) non si ripete
  { const subTxt = a => [...d.querySelectorAll('#achlist details[data-a="' + a + '"] li')].map(li => li.textContent), subSum = a => (d.querySelector('#achlist details[data-a="' + a + '"] summary') || {}).textContent || '';
    const mrl = subTxt('mrl'), il = subTxt('il'), gcl = subTxt('gcl');
    ok(mrl.includes('Le quattro repubbliche marinare (4/4): Amalfi, Genova, Pisa, Venezia'), 'comuni trovati delle repubbliche marinare: ' + mrl.join(' | '));
    ok(il.some(t => t.startsWith('Isole Eolie (4/4): Leni, Lipari, Malfa, Santa Marina Salina')) && !il.some(t => /^Tutte le isole/.test(t)) && /^Comuni trovati \(\d+\)$/.test(subSum('il')), 'comuni trovati delle isole: ' + il.slice(0, 2).join(' | '));
    ok(gcl[0] === '1. Roma' && /^Grandi città trovate \(\d+\)$/.test(subSum('gcl')) && /^Tappe trovate \(\d+\)$/.test(subSum('wl')) && ['hl', 'mll', 'nsl', 'nvl', 'fl'].every(a => /^Comuni trovati \(\d+\)$/.test(subSum(a))), 'liste dei comuni trovati in grandi città, cammini, storia, minoranze, nomi in comune, confini');
    const bad = [...d.querySelectorAll('#achlist .sub [data-i]')].flatMap(e => e.dataset.i.split(',')).filter(i => !d.querySelector('#regs li[data-i="' + i + '"]:not(.miss)'));
    ok(bad.length === 0, 'le liste citano solo comuni trovati (' + bad.length + ' no)'); }
  ok(confRows.join() === '39,87,27,25,7,1' && /^🛂 Giro delle frontiere/.test(giro), 'comuni di confine e giro delle frontiere');
  ok(tabs0 && tabs1 && !$('paneR').hidden, 'schede Regioni / Traguardi');
  ok(nDone + nTodo === nAll && nAll === achT && nDone === achN && nDone > 0 && nTodo > 0, 'filtro traguardi: sbloccati + da fare = tutti');
  ok(byAz[0] === 'Abruzzo' && byAz.join() === [...byAz].sort((a,b) => a.localeCompare(b,'it')).join(), 'regioni in ordine alfabetico');
  ok(byPct.every((n,j) => j === 0 || pctOf(byPct[j-1]) >= pctOf(n)) && byMiss.length === 20, 'regioni per percentuale');
  ok(missPc.length === 1 + 20 + provPc.length && missPc.every(t => /^−[\d.]+$|^✓$/.test(t)) && missPc[0] === '−' + (7896 - +$('cnt').textContent).toLocaleString('it-IT'), 'Mancanti: al posto della percentuale quanti ne mancano (' + missPc[0] + ')');
  ok(totRow && totRow.style.order === '-1' && totRow.querySelector('.c').textContent === $('cnt').textContent + '/7896' && /^(<1|\d+)%$/.test(totRow.querySelector('.pc').textContent), 'riga di totale Italia in cima');
  ok(provPc.length === 110 && provPc.every(e => /^(<1|\d+)%$/.test(e.textContent)) && d.querySelectorAll('#regs .prov .c > b, #regs .prov0 .c > b').length === 110, 'percentuale e numero in evidenza anche nelle province');
  ok(byNum.length === 20 && byNum.every((n,j) => j === 0 || numOf(byNum[j-1]) >= numOf(n)) && numOf(byNum[0]) > 0 && numMode === 'num:20' && $('regs').dataset.sort === 'az', 'regioni per numero di comuni trovati (numero in evidenza)');
  ok(before === 8, 'conteggio dopo le risposte di prova');
  ok(afterCastro === before + 2, 'omonimi: entrambi i Castro');
  ok(raf0 === '🔒' && raf1 === '⚡' && rafSaved, 'raffica: 10 comuni in pochi secondi, salvata');
  ok(castroDup === 'Già indovinato: Castro (2 comuni con questo nome)', 'avviso doppione per omonimi');
  ok(/Segreti\s*\d\/7/.test(sec60) && /🔒 Nice\./.test(sec60) && /🔒 Blaze it/.test(sec60) && /🔒 Olimpo/.test(sec60) && /🔒 Urca tirulero/.test(sec60) && !/\?\?\?|Tre comuni con il nome|Tre comuni «gall/.test(sec60), 'segreti bloccati: solo il nome criptico, senza regola');
  // con Roma (2,7 milioni, il 4,7%) si supera subito l'1% della popolazione
  ok(/👥 Un italiano su cento/.test(sec60) && /🔒 Un italiano su dieci/.test(sec60), 'persone beccate: 1% sì, 10% no');
  ok(/Segreti\s*\d\/7/.test(sec69) && /😏 Nice\./.test(sec69) && /🔒 Blaze it/.test(sec69), 'segreto 69: Nice.');
  ok(/Segreti\s*\d\/7/.test(sec420) && /🌿 Blaze it/.test(sec420) && !/Quattro e venti/.test(sec420), 'segreto 420: Blaze it');
  ok(popShown === popExpected.toLocaleString('it-IT') && popExpected > 0, 'persone beccate (' + popShown + ' invece di ' + popExpected + ')');
  ok(tour0 === '🔒 6/' + provs.length && italy0 === '🔒 5/20', 'esplorazione: contatori iniziali');
  ok(italyAfter === '🇮🇹 20/20' && /Esplorazione\s*2\/2/.test(achText()), 'giro d’Italia sbloccato');
  ok(/^🔒/.test(tourBefore) && tourAfter === '🧭 ' + provs.length + '/' + provs.length, 'giro delle province sbloccato');
  // prima: Roma (più grande e più popoloso), Lampedusa (più a sud, già scritta) e Bardonecchia (più a ovest, tra i primi 420)
  ok(rec0.length === 8 && rec0.filter(r => /^🔒/.test(r)).length === 4 && rec0.includes('🏙️ Il più popoloso = Roma') && rec0.includes('🗺️ Il più grande = Roma') && rec0.includes('🔒 Il più a nord = ?'), 'record nascosti finché non trovati');
  ok(['⬆️ Il più a nord = Predoi', '⬇️ Il più a sud = Lampedusa e Linosa', '⬅️ Il più a ovest = Bardonecchia', '🔎 Il più piccolo = Atrani', '🏚️ Il meno popoloso = Morterone'].every(r => rec1.includes(r)) && rec1.filter(r => /^🔒/.test(r)).length === 1, 'record: nord, sud, ovest, piccolo, meno popoloso');
  ok(/^\d+\/119$/.test(capBefore) && capAfter === '🏛️ 119/119' && /Capoluoghi\s*1\/1/.test(achText()), 'capoluoghi');
  ok(rarToast && /il comune meno popoloso d’Italia 49/.test($('rarbox').title) && !/Morterone/.test($('rarbox').title), 'spiegazione dei punti rarità, senza svelare il meno popoloso');
  ok(rarShown === rarExpected,'punti rarità (' + rarShown + ' invece di ' + rarExpected + ')');
  ok(small.includes('Borghi (sotto ' + (1000).toLocaleString('it-IT') + ' ab.)') && small.includes(borghi + '/' + (2023).toLocaleString('it-IT') + ' borghi trovati') && /🔬 Tutti i microcomuni/.test(small), 'borghi e microcomuni');
  ok(/Tesori di provincia\s*3\/3/.test(small) && small.includes('110/110 trovati') && /🗝️ Tutti i tesori/.test(small) && /Lecco: Morterone/.test(small), 'tesori di provincia');
  ok(themes.join('|') === 'light:light:true:1|dark:dark:true:1|auto:-:true:1', 'tema scelto nelle impostazioni');
  ok(setClosed0 && setOpened && setClosed, 'impostazioni: ⚙️ apre il riquadro, Esc lo chiude');
  // licenza dei dati e privacy nel footer
  const foot = d.querySelector('.foot'), links = [...foot.querySelectorAll('a')].map(a=>a.href);
  ok(/ISTAT/.test(foot.textContent) && /semplificati e modificati/.test(foot.textContent), 'attribuzione ISTAT');
  ok(links.includes('https://github.com/openpolis/geojson-italy') && links.includes('https://creativecommons.org/licenses/by/4.0/deed.it'), 'link openpolis e licenza CC BY 4.0');
  ok(/Natural Earth/.test(foot.textContent) && /laghi e fiumi/.test(foot.textContent) && /pubblico dominio/.test(foot.textContent), 'credito Natural Earth (anche laghi e fiumi)');
  ok(/Nessun cookie/.test(foot.textContent) && d.cookie === '', 'nessun cookie');
  const ext = [...d.querySelectorAll('script[src]')];
  ok(/GoatCounter/.test(foot.textContent) && /in forma anonima/.test(foot.textContent), 'footer: contatore di visite anonimo dichiarato');
  ok(d.querySelectorAll('script[src*="zgo.at"]').length === 1 && d.querySelector('script[src*="zgo.at"]').hasAttribute('async') && d.querySelector('script[src*="zgo.at"]').dataset.goatcounter === 'https://dio-castoro.goatcounter.com/count', 'GoatCounter: un solo script, async, codice dio-castoro');
  if(!useFetch) ok(ext.length === 1 && ext[0].src === GC && !d.querySelector('link[rel="stylesheet"], iframe') && d.getElementById('data'), 'file unico: nessuna risorsa esterna oltre al contatore');
  // ricerca: titolo, descrizione, indirizzo canonico, anteprime, dati strutturati, favicon incorporata, testo visibile
  const meta = sel => (d.querySelector(sel)||{}).content || '';
  const site = 'https://piero3vis.github.io/comuni-quiz/';
  ok(/^Quiz dei comuni d’Italia/.test(d.title), 'titolo');
  ok(meta('meta[name="description"]').length > 50 && meta('meta[property="og:description"]') === meta('meta[name="description"]'), 'descrizione');
  ok(d.querySelector('link[rel="canonical"]').href === site && meta('meta[property="og:url"]') === site, 'indirizzo canonico');
  ok(meta('meta[property="og:title"]') === d.title && meta('meta[property="og:locale"]') === 'it_IT', 'anteprime Open Graph');
  let ld = {}; try { ld = JSON.parse(d.querySelector('script[type="application/ld+json"]').textContent); } catch(e){}
  ok(ld['@type'] === 'WebApplication' && ld.inLanguage === 'it' && ld.isAccessibleForFree === true && ld.url === site, 'dati strutturati');
  ok(/^data:image\/svg\+xml,/.test(d.querySelector('link[rel="icon"]').getAttribute('href')), 'favicon incorporata');
  ok(/comuni italiani/.test(d.querySelector('.about').textContent) && /gioco di geografia/.test(d.querySelector('.about').textContent), 'testo visibile');
  ok(/Isole Eolie/.test(al) && /Cammini/.test(al) && /Costa italiana/.test(al), 'sezioni traguardi');
  const islRows = [...d.querySelectorAll('#achlist details[data-a="i"] .ai')].map(r => r.textContent), allIsl = islRows.find(r => /Tutte le isole minori/.test(r)) || '';
  ok(islRows.some(r => /^🔒 Comuni completamente insulari.*\/14$/.test(r)) && /\/33$/.test(allIsl), 'isole: comuni completamente insulari (14), Monte Isola fuori da tutte le isole minori: ' + islRows.join(' | '));
  // ordine per tema: gruppi con titolo, Traguardi prima, Segreti in fondo; con il filtro i gruppi vuoti spariscono
  const heads = () => [...d.querySelectorAll('#achlist h3.ag')].map(h=>h.textContent), cats = () => [...d.querySelectorAll('#achlist details.cat')].map(c=>c.dataset.a);
  const catOrder = cats(), at = k => catOrder.indexOf(k);
  ok(heads().join('|') === 'Progressi|Sfide|Geografia|Città e borghi|Cultura e storia|Nomi in comune|Segreti', 'titoli dei gruppi dei traguardi: ' + heads().join('|'));
  ok(catOrder[0] === 'm' && catOrder[catOrder.length-1] === 's' && at('p50') < at('tm') && at('cc') < at('c') && at('x') < at('w') && catOrder.length === 38 && at('bb') + 1 === at('qt') && at('lg') + 1 === at('i') && at('nm') + 1 === at('nf') && at('nv') + 1 === at('s') && at('mr') + 1 === at('ml') && at('t') + 1 === at('bb') && at('k') + 1 === at('lg') && at('cap') + 1 === at('ext') && at('x') + 1 === at('gc') && at('gc') + 1 === at('b1000') && at('b100') + 1 === at('t') && at('qt') + 1 === at('w'), 'ordine delle categorie: ' + catOrder.join(','));
  d.querySelector('#achfilt button[data-f="done"]').click();
  const orphan = [...d.querySelectorAll('#achlist h3.ag')].filter(h => !(h.nextElementSibling && h.nextElementSibling.matches('details.cat'))).length, doneHeads = heads().length;
  d.querySelector('#achfilt button[data-f="all"]').click();
  ok(doneHeads > 0 && orphan === 0, 'filtro: titoli solo per i gruppi con categorie visibili (' + doneHeads + ')');
  // link per sostenere il progetto (Ko-fi): semplice link esterno, in footer e pannello laterale, mai invadente
  const sup = $('support'), supSide = $('supportSide'), kofi = [...d.querySelectorAll('a[href*="ko-fi"]')];
  ok(sup && foot.contains(sup) && /spritz/.test(sup.textContent) && /^https:\/\/ko-fi\.com\/[A-Za-z0-9_]+$/.test(sup.href) && !/USERNAME/i.test(sup.href), 'link Ko-fi nel footer');
  ok(/si apre Ko-fi, un sito esterno/.test(foot.textContent) && /Nessun cookie/.test(foot.textContent) && /ISTAT/.test(foot.textContent), 'footer: nota sul sito esterno, privacy e attribuzione');
  ok(supSide && d.querySelector('.side').contains(supSide) && supSide.href === sup.href && !$('supportBox').hidden, 'link Ko-fi nel pannello laterale, stesso indirizzo');
  ok(kofi.length === 2 && kofi.every(a => a.target === '_blank' && /noopener/.test(a.rel) && /noreferrer/.test(a.rel) && a.closest('.foot, .side')), 'link Ko-fi: solo due, target _blank e rel noopener noreferrer');
  $('tabA').click(); ok(d.querySelector('.side').contains(supSide) && !$('supportBox').hidden, 'link Ko-fi visibile su entrambe le schede'); $('tabR').click();
  ok(!/spritz|caffè|Ko-fi/.test($('mapbox').textContent) && !d.querySelector('iframe') && ![...d.querySelectorAll('img')].some(i => /^https?:/.test(i.getAttribute('src')||'')), 'nessun invito durante il gioco, nessun iframe o immagine esterna');
  dom.window.close();
}
// timer: riparte dal tempo salvato e lo salva correttamente in pausa
async function runTimer(){
  const html = fs.readFileSync(path.join(root, 'dist/quiz.html'), 'utf8');
  const dom = new JSDOM(html, { runScripts: 'dangerously', url: 'http://localhost/', pretendToBeVisual: true,
    beforeParse(w){
      w.Path2D = class { addPath(){} };
      const noop = new Proxy(function(){}, { get: (t,k)=> k==='isPointInPath' ? ()=>false : (k==='measureText'? ()=>({width:0}) : noop), apply: ()=>undefined, set: ()=>true });
      w.HTMLCanvasElement.prototype.getContext = ()=>noop;
      w.localStorage.clear(); w.localStorage.setItem('comuniQuizV1', JSON.stringify({ f: [0, 1], t: 65000, a: ['raffica', 'sconosciuta'] }));
    }});
  await new Promise(r=>setTimeout(r,1500));
  const w = dom.window, $ = id=>w.document.getElementById(id), shown = ()=>$('time').firstChild.textContent;
  w.document.querySelector('#achfilt button[data-f="done"]').click();
  const doneHeads = [...w.document.querySelectorAll('#achlist h3.ag')].map(h=>h.textContent).join('|');
  w.document.querySelector('#achfilt button[data-f="all"]').click();
  const onLoad = shown(), rafLoaded = /⚡ Raffica/.test($('achlist').textContent) && !/sconosciuta/.test($('achlist').textContent);
  $('go').click(); await new Promise(r=>setTimeout(r,1200)); const running = shown();
  $('go').click(); const saved = JSON.parse(w.localStorage.getItem('comuniQuizV1')).t;
  await new Promise(r=>setTimeout(r,700)); const paused = shown();
  console.log('timer: load', onLoad, '| running', running, '| paused', paused, '| saved', saved);
  const ok = (cond, msg) => { if (!cond) { console.error('FAIL (timer): ' + msg); process.exitCode = 1; } };
  ok(rafLoaded, 'raffica ripristinata dal salvataggio');
  ok(!/Geografia|Cultura|Segreti/.test(doneHeads) && /Progressi/.test(doneHeads), 'filtro Sbloccati: spariscono i gruppi senza traguardi (' + doneHeads + ')');
  ok(onLoad === '0:01:05', 'tempo salvato mostrato al caricamento');
  ok(running === '0:01:06', 'il timer riparte dal tempo salvato');
  ok(saved >= 66000 && saved < 68000, 'tempo salvato in pausa');
  ok(paused === running, 'il timer resta fermo in pausa');
  dom.window.close();
}
// resa: mostra tutti i comuni, resta valida dopo il ricaricamento, "Ricomincia" cancella la partita
async function runGiveUp(){
  const html = fs.readFileSync(path.join(root, 'dist/quiz.html'), 'utf8');
  const open = async (saved, o = {}) => {
    const errors = [];
    const dom = new JSDOM(html, { runScripts: 'dangerously', url: 'http://localhost/', pretendToBeVisual: true,
      beforeParse(w){
        w.Path2D = class { addPath(){} };
        // finto Web Audio: conta le note suonate (w.notes)
        if(o.audio){ w.notes = []; const node = () => ({ connect(){}, start(){}, stop(){}, frequency: { value: 0, setValueAtTime(){}, exponentialRampToValueAtTime(){} }, detune: {}, gain: { value: 0, setValueAtTime(){}, exponentialRampToValueAtTime(){} } });
          w.AudioContext = class { constructor(){ this.currentTime = 0; this.state = 'running'; this.destination = {}; this.sampleRate = 8000; } createOscillator(){ const n = node(); w.notes.push(n); return n; } createGain(){ return node(); } createBiquadFilter(){ return node(); } createDynamicsCompressor(){ return node(); } createBufferSource(){ return node(); } createBuffer(c, n){ const d = new Float32Array(n); return { getChannelData: () => d }; } }; }
        if(o.phone) w.matchMedia = q => ({ matches: /coarse|max-width/.test(q), addEventListener(){}, addListener(){} });
        const noop = new Proxy(function(){}, { get: (t,k)=> k==='isPointInPath' ? ()=>false : (k==='measureText'? ()=>({width:0}) : noop), apply: ()=>undefined, set: ()=>true });
        w.HTMLCanvasElement.prototype.getContext = ()=>noop; w.confirm = ()=>true;
        w.addEventListener('error', e=>errors.push(e.message));
        w.localStorage.clear(); if(o.snd) w.localStorage.setItem('comuniQuizSound', '1'); if(saved) w.localStorage.setItem('comuniQuizV1', saved); if(o.noteOff) w.localStorage.setItem('comuniQuizMobileNote', '1'); if(o.water) w.localStorage.setItem('comuniQuizWater', o.water); if(o.q) w.localStorage.setItem('comuniQuizQuartieri', o.q);
        // salvataggio e condivisione: niente download, appunti o menu di sistema in jsdom
        w.URL.createObjectURL = b => { w.lastBlob = b; return 'blob:x'; }; w.URL.revokeObjectURL = () => {}; w.prompt = (m, v) => { w.prompted = v; };
        if(o.dl) w.HTMLAnchorElement.prototype.click = function(){ w.lastDl = this.download; };
        if(o.share) Object.defineProperty(w.navigator, 'share', { value: x => { w.shared = x; return Promise.resolve(); } });
      }});
    await new Promise(r=>setTimeout(r,1500));
    const w = dom.window, d = w.document, $ = id=>d.getElementById(id);
    const state = () => [$('go').textContent, $('go').disabled, $('giveup').disabled, $('inp').disabled, d.querySelectorAll('#regs li').length, d.querySelectorAll('#regs li.miss').length].join(',');
    return { w, d, $, state, errors, dom };
  };
  let p = await open();
  p.$('go').click(); ['roma', 'milano', 'napoli'].forEach(n => { p.$('inp').value = n; p.$('inp').dispatchEvent(new p.w.Event('input')); });
  p.$('giveup').click();
  const after = p.state(), saved = p.w.localStorage.getItem('comuniQuizV1'); p.dom.window.close();
  p = await open(saved); const reload = p.state();
  p.$('go').click(); const cleared = p.w.localStorage.getItem('comuniQuizV1');
  console.log('resa:', after, '| ricaricata:', reload, '| dopo Ricomincia:', cleared);
  const ok = (cond, msg) => { if (!cond) { console.error('FAIL (resa): ' + msg); process.exitCode = 1; } };
  ok(after === 'Ricomincia,false,true,true,7896,7893', 'dopo la resa: tutti i comuni in elenco e pulsante Ricomincia');
  ok(JSON.parse(saved).g === 1 && reload === after, 'la resa resta dopo il ricaricamento');
  ok(cleared === null, 'Ricomincia cancella la partita salvata');
  ok(p.errors.length === 0, 'errori JS');
  p.dom.window.close();
  // inizio scrivendo: senza premere Inizia la casella è attiva e il primo comune fa partire la partita
  p = await open(); const inp = p.$('inp'), type = v => { inp.value = v; inp.dispatchEvent(new p.w.Event('input')); };
  const fresh = [inp.disabled, inp.placeholder, p.$('go').textContent].join(',');
  inp.value = 'paperopoli'; inp.dispatchEvent(new p.w.KeyboardEvent('keydown', { key: 'Enter' }));
  const nope = p.d.body.textContent.includes('Nessun comune si chiama così') && inp.value === 'paperopoli';
  type('roma'); const started = [p.$('cnt').textContent, p.$('go').textContent, p.$('giveup').disabled, p.$('go').dataset.state].join(',');
  p.$('go').click(); const paused = [inp.disabled, inp.placeholder, p.$('go').textContent, p.$('go').dataset.state].join(',');
  type('milano'); const resumed = [p.$('cnt').textContent, p.$('go').textContent].join(',');
  const saved2 = p.w.localStorage.getItem('comuniQuizV1'); p.dom.window.close();
  p = await open(saved2); const back = [p.$('inp').disabled, p.$('inp').placeholder, p.$('go').textContent].join(','); p.dom.window.close();
  console.log('inizio scrivendo:', fresh, '|', started, '|', paused, '|', resumed, '|', back);
  ok(fresh === 'false,Scrivi il nome di un comune per iniziare…,Inizia', 'casella attiva prima di Inizia');
  ok(nope, 'Invio su un nome sbagliato: avviso, il testo resta');
  ok(started === '1,Pausa,false,run', 'scrivere un comune fa partire la partita');
  ok(paused === 'false,In pausa: scrivi un comune per riprendere…,Riprendi,pause', 'in pausa la casella resta attiva');
  ok(resumed === '2,Pausa', 'scrivere un comune in pausa fa riprendere');
  ok(back === 'false,In pausa: scrivi un comune per riprendere…,Riprendi', 'al ritorno: casella attiva e testo di pausa');
  // avviso sul telefono: solo con puntatore grossolano; la ✕ lo chiude e resta chiuso
  p = await open(); const deskNote = p.$('mobnote').hidden; p.dom.window.close();
  p = await open(null, { phone: true }); const phoneNote = p.$('mobnote').hidden; p.$('mobnote').querySelector('button').click();
  // telefono: pannello a linguetta (una scheda lo apre, la freccia lo chiude), testo corto nella casella
  const side = p.d.querySelector('.side'), sh0 = side.classList.contains('open'); p.$('tabA').click(); const sh1 = [side.classList.contains('open'), p.$('paneA').hidden, p.$('sheet').getAttribute('aria-expanded')].join(',');
  p.$('sheet').click(); const sh2 = side.classList.contains('open'), phPh = p.$('inp').placeholder;
  console.log('telefono: linguetta', sh0, '->', sh1, '->', sh2, '|', phPh);
  ok(!sh0 && sh1 === 'true,false,true' && !sh2 && phPh === 'Scrivi un comune per iniziare…', 'telefono: linguetta del pannello e testo corto');
  ok(side.contains(p.d.querySelector('.foot')) && side.contains(p.d.querySelector('.about')) && /CC BY 4\.0/.test(side.textContent), 'telefono: crediti e presentazione in fondo al pannello');
  const closed = [p.$('mobnote').hidden, p.w.localStorage.getItem('comuniQuizMobileNote')].join(','); p.dom.window.close();
  p = await open(null, { phone: true, noteOff: true }); const again = p.$('mobnote').hidden; p.dom.window.close();
  // suoni dei traguardi: spenti all'inizio; acceso, un traguardo normale suona una nota (bolla), una provincia completa la Vittoria 8-bit (23 note), Arcade il Livello superato (9), il millesimo comune Arpa e coro (49)
  const guess = (q, n) => { q.$('inp').value = n; q.$('inp').dispatchEvent(new q.w.Event('input')); };
  p = await open(null, { audio: true }); guess(p, 'milano'); const off = [p.$('snd').textContent, p.$('snd').getAttribute('aria-pressed'), p.w.notes.length].join(',');
  p.$('snd').click(); const on = [p.$('snd').textContent, p.w.localStorage.getItem('comuniQuizSound'), p.w.notes.length].join(','); p.w.notes.length = 0;
  guess(p, 'roma'); const small = p.w.notes.length; guess(p, 'roma'); const quiet = p.w.notes.length - small; p.dom.window.close();
  const mj = JSON.parse(fs.readFileSync(path.join(root, 'data/map.json'), 'utf8')), ts = mj.p.map((x,i)=>x==='TS' ? i : -1).filter(i=>i>=0 && mj.n[i]!=='Muggia');
  p = await open(JSON.stringify({ f: ts, t: 1000 }), { audio: true, snd: true }); guess(p, 'muggia'); const big = p.w.notes.length; p.w.notes.length = 0; guess(p, 'arcade'); const arc = p.w.notes.length; p.dom.window.close();
  const roma = mj.n.indexOf('Roma'), f999 = mj.n.map((_,i)=>i).filter(i=>i!==roma && mj.p[i]!=='RM').slice(0, 999);
  p = await open(JSON.stringify({ f: f999, t: 1000 }), { audio: true, snd: true }); guess(p, 'roma'); const mille = p.w.notes.length; p.dom.window.close();
  // strato acqua (laghi e fiumi): acceso di default, 💧 lo spegne e lo ricorda in comuniQuizWater; Monte Isola ridisegnata sopra il lago
  const wj = JSON.parse(fs.readFileSync(path.join(root, 'data/water.json'), 'utf8')), inl = JSON.parse(html.match(/<script id="data" type="application\/json">([\s\S]*?)<\/script>/)[1].replace(/<\\\//g, '</'));
  p = await open(); const wb = () => [p.$('water').getAttribute('aria-pressed'), p.$('water').title, p.w.localStorage.getItem('comuniQuizWater')].join(',');
  const wOn = wb(); p.$('water').click(); const wOff = wb(); p.$('water').click(); const wBack = wb(); p.dom.window.close();
  p = await open(null, { water: '0' }); const wReload = wb(); const wErr = p.errors.length; p.dom.window.close();
  console.log('acqua:', wOn, '|', wOff, '|', wBack, '| ricaricata', wReload, '| laghi', wj.lk.split('M').length - 1, 'fiumi', wj.rv.length + '+' + wj.rv2.length);
  ok(wOn === 'true,Laghi e fiumi: visibili,' && wOff === 'false,Laghi e fiumi: nascosti,0' && wBack === wOn && wReload === 'false,Laghi e fiumi: nascosti,0' && !wErr, 'strato acqua: pulsante, etichette e scelta ricordata');
  ok(wj.isl.map(i => mj.n[i]).includes('Monte Isola') && inl.water && inl.water.lk === wj.lk && inl.water.isl.length === wj.isl.length, 'strato acqua: dati incorporati, Monte Isola isola lacustre');
  console.log('suoni: spenti', off, '| acceso', on, '| Roma (record)', small, '| di nuovo', quiet, '| provincia completa', big, '| Arcade', arc, '| 1000 comuni', mille);
  ok(off === '🔇 Spenti,false,0' && on === '🔊 Accesi,1,1' && quiet === 0 && small === 1 && big === 23 && arc === 9 && mille === 49, 'suoni: spenti di default, bolla per i traguardi, Vittoria 8-bit per la provincia, Livello superato per Arcade, Arpa e coro per i 1000');
  // invito spritz: dopo la festa dei 1000 (non subito), link Ko-fi uguale al footer, chiusura con ✕, ricordato in comuniQuizSpritz (una volta sola)
  p = await open(JSON.stringify({ f: f999, t: 1000 })); guess(p, 'roma'); const spNow = !!p.d.querySelector('#mapbox .spritz');
  for(let k = 0; k < 60 && !p.d.querySelector('#mapbox .spritz'); k++) await new Promise(r=>setTimeout(r,500));
  const sp = p.d.querySelector('#mapbox .spritz'), spA = sp && sp.querySelector('a'), spSeen = p.w.localStorage.getItem('comuniQuizSpritz');
  const spOk = !!sp && /Mille comuni/.test(sp.textContent) && /ti sarà venuta sete/.test(sp.textContent) && spA.href === p.$('support').href && spA.target === '_blank' && /noopener/.test(spA.rel) && /noreferrer/.test(spA.rel) && !p.d.querySelector('#mapbox .party');
  if(sp) sp.querySelector('.spx').click(); await new Promise(r=>setTimeout(r,400)); const spGone = !p.d.querySelector('#mapbox .spritz'); p.dom.window.close();
  console.log('spritz: subito', spNow, '| dopo la festa', !!sp, spSeen, '| chiuso', spGone);
  ok(!spNow && spOk && spSeen === '["m1000"]' && spGone, 'invito spritz dopo la festa dei 1000: link Ko-fi, chiusura, ricordato');
  // salvataggio (⚙️): codice e file con la partita e i quartieri, caricati in un browser vuoto; codici sbagliati spiegati; nessun caricamento senza conferma
  const NN = mj.n.length, sv = { f: [0, 5, 100, NN - 1], t: 123456, a: ['raffica'], rb: { raffica: 7 } }, sq = { roma: { f: [17], s: { 17: 'Trastevere' } } };
  p = await open(JSON.stringify(sv), { q: JSON.stringify(sq), dl: true }); p.$('settings').click(); p.$('saveCopy').click(); await new Promise(r=>setTimeout(r,50));
  const code = p.$('saveOut').value, codeShown = !p.$('saveOut').hidden && /Copia il codice/.test(p.$('saveMsg').textContent);
  p.$('saveFile').click(); const dlName = p.w.lastDl, fileTxt = await new Promise(r => { const fr = new p.w.FileReader(); fr.onload = () => r(fr.result); fr.readAsText(p.w.lastBlob); }); p.dom.window.close();
  const fileJ = JSON.parse(fileTxt);
  p = await open(); p.$('settings').click(); p.$('loadOpen').click(); const lmsg = v => { p.$('loadCode').value = v; p.$('loadCode').dispatchEvent(new p.w.Event('input')); return [p.$('loadMsg').textContent, p.$('loadGo').hidden]; };
  const otherMap = 'CQ1-' + Buffer.from(JSON.stringify({ h: 'x', f: '', t: 0 })).toString('base64url');
  const mNo = lmsg('ciao'), mCut = lmsg(code.slice(0, -12)), mOther = lmsg(otherMap), mFile = lmsg(fileTxt), mOk = lmsg(code), untouched = p.w.localStorage.getItem('comuniQuizV1');
  p.$('loadGo').click(); const ls = JSON.parse(p.w.localStorage.getItem('comuniQuizV1') || '{}'), lq = p.w.localStorage.getItem('comuniQuizQuartieri'); p.dom.window.close();
  console.log('salvataggio: codice', code.length, 'caratteri | file', dlName, fileJ.comuni, fileJ.tempo, '|', mOk[0], '| caricato', JSON.stringify(ls), lq);
  ok(/^CQ1-[A-Za-z0-9_-]+$/.test(code) && code.length < 2500 && codeShown && /^comuni-quiz-\d{4}-\d{2}-\d{2}\.json$/.test(dlName) && fileJ.codice === code && fileJ.comuni === 4 && fileJ.tempo === '0:02:03', 'salvataggio: codice e file');
  ok(/non sembra/.test(mNo[0]) && mNo[1] && /incompleto/.test(mCut[0]) && mCut[1] && /altra versione/.test(mOther[0]) && mOther[1] && /^Salvataggio con 4 comuni e 0:02:03/.test(mFile[0]) && !mFile[1] && !mOk[1] && untouched === null, 'salvataggio: controllo del codice prima di caricare');
  ok(JSON.stringify(ls.f) === JSON.stringify(sv.f) && ls.t === sv.t && JSON.stringify(ls.a) === '["raffica"]' && ls.rb.raffica === 7 && lq === JSON.stringify(sq), 'salvataggio: partita e quartieri caricati uguali');
  // condividi: menu di sistema con testo e link del sito, altrimenti il link da copiare
  p = await open(JSON.stringify(sv), { share: true }); p.$('share').click(); await new Promise(r=>setTimeout(r,50)); const shared = p.w.shared, canon = p.d.querySelector('link[rel=canonical]').href; p.dom.window.close();
  p = await open(); p.$('share').click(); await new Promise(r=>setTimeout(r,50)); const prompted = p.w.prompted; p.dom.window.close();
  console.log('condividi:', shared && shared.text, shared && shared.url, '| senza menu:', prompted);
  ok(shared && shared.url === canon && /Ho trovato 4 dei 7\.896 comuni/.test(shared.text) && prompted === canon, 'condividi: menu di sistema o link da copiare');
  console.log('avviso telefono: computer', deskNote, '| telefono', phoneNote, '| chiuso', closed, '| dopo', again);
  ok(deskNote && !phoneNote && closed === 'true,1' && again, 'avviso telefono: solo su telefono, la ✕ lo chiude per sempre');
}
// quartieri: «Già indovinato» e «Nessun quartiere si chiama così» come nel quiz dei comuni (riquadro sulla mappa, bordo rosso, testo cancellato dopo un attimo)
async function runQuartieri(){
  const ok = (cond, msg) => { if (!cond) { console.error('FAIL (quartieri): ' + msg); process.exitCode = 1; } };
  const open = async (c, saved) => {
    const errors = [], dom = new JSDOM(fs.readFileSync(path.join(root, 'quartieri.html'), 'utf8'), { runScripts: 'dangerously', url: 'http://localhost/quartieri.html?c=' + c, pretendToBeVisual: true,
      beforeParse(w){
        w.Path2D = class { addPath(){} }; w.matchMedia = () => ({ matches: false, addEventListener(){}, addListener(){} }); w.fetch = u => Promise.resolve({ json: () => JSON.parse(fs.readFileSync(path.join(root, u), 'utf8')) });
        const noop = new Proxy(function(){}, { get: (t,k)=> k==='isPointInPath' ? ()=>false : (k==='measureText'? ()=>({width:0}) : noop), apply: ()=>undefined, set: ()=>true });
        w.HTMLCanvasElement.prototype.getContext = ()=>noop; w.addEventListener('error', e=>errors.push(e.message)); w.localStorage.clear(); if(saved) w.localStorage.setItem('comuniQuizQuartieri', saved);
      }});
    await new Promise(r=>setTimeout(r,800));
    const w = dom.window, d = w.document, $ = id => d.getElementById(id), inp = $('inp');
    return { w, d, $, inp, dom, errors, dup: $('dup'), type: v => { inp.value = v; inp.dispatchEvent(new w.Event('input')); }, enter: () => inp.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Enter' })) };
  };
  let p = await open('napoli'); const { inp, dup } = p;
  p.type('Bagnoli'); const first = [inp.value, p.$('msg').textContent, dup.style.opacity || '0'].join('|');
  p.type('Fuorigrotta'); const again = [inp.value, dup.textContent, dup.style.opacity, inp.classList.contains('shake')].join('|'); p.enter(); const enterDup = dup.textContent;
  await new Promise(r=>setTimeout(r,2000)); const cleared = [inp.value, dup.style.opacity, inp.classList.contains('shake')].join('|');
  inp.value = 'Atlantide'; p.enter(); const none = [inp.value, dup.textContent, dup.style.opacity].join('|'), nErr = p.errors.slice(); p.dom.window.close();
  console.log('quartieri: trovato', first, '| di nuovo', again, '| invio', enterDup, '| dopo', cleared, '| sconosciuto', none);
  ok(first === '|Trovato: Bagnoli – Fuorigrotta|0' && again === 'Fuorigrotta|Già indovinato: Bagnoli – Fuorigrotta|1|true' && enterDup === 'Già indovinato: Bagnoli – Fuorigrotta', 'quartiere già trovato: avviso sulla mappa, testo ancora nella casella');
  ok(cleared === '|0|false' && none === 'Atlantide|Nessun quartiere si chiama così|1' && !nErr.length, 'quartieri: testo cancellato dopo un attimo, avviso per un nome sconosciuto' + (nErr.length ? ': ' + nErr.join('; ') : ''));
  // Roma, mappa della deliberazione 150/2026: 356 quartieri e rioni (lo stesso totale di QCITY in app.js), 101 zone funzionali fuori dal conteggio
  const rj = JSON.parse(fs.readFileSync(path.join(root, 'data/quartieri/roma.json'), 'utf8')), appQ = fs.readFileSync(path.join(root, 'app.js'), 'utf8').match(/\['roma','Roma',(\d+)/);
  p = await open('roma'); const tot = p.$('tot').textContent;
  p.type('Rebibbia'); const reb = p.$('msg').textContent; p.type('Ostia'); const ostia = p.$('msg').textContent; p.type('Torpignattara'); const tp = p.$('msg').textContent;
  p.type('Villa Borghese'); const zfMsg = p.dup.textContent; p.inp.value = 'Villa Borghese'; p.enter(); const zfEnter = p.dup.textContent;
  const st = JSON.parse(p.w.localStorage.getItem('comuniQuizQuartieri')).roma, rErr = p.errors.slice(); p.dom.window.close();
  console.log('roma:', tot, 'quartieri,', rj.zf.length, 'zone funzionali |', reb, '|', ostia, '|', tp, '|', zfMsg, '| salvati', JSON.stringify(st.f));
  ok(tot === '356' && rj.nil.length === 356 && rj.zf.length === 101 && appQ && +appQ[1] === 356, 'roma: 356 quartieri e rioni come in app.js, 101 zone funzionali');
  ok(reb === 'Trovato: Rebibbia' && ostia === 'Trovato: Ostia Levante e Ostia Ponente' && tp === 'Trovato: Tor Pignattara' && /^Villa Borghese è una zona funzionale/.test(zfMsg) && zfEnter === zfMsg, 'roma: Rebibbia, Ostia su due quartieri, nomi attaccati, zone funzionali non contate');
  ok(st.f.length === 4 && st.f.every(id => typeof id === 'string') && st.s['QU.IV.14'] === 'Rebibbia' && !rErr.length, 'roma: progressi salvati con i codici della delibera' + (rErr.length ? ': ' + rErr.join('; ') : ''));
  // progressi della mappa di prima (id numerici di OpenStreetMap): restano i nomi scritti che esistono ancora (Testaccio, Garbatella), gli altri si perdono
  p = await open('roma', JSON.stringify({ roma: { f: [5454344, 5460386, 5451815], s: { 5454344: 'Testaccio', 5460386: 'Garbatella', 5451815: 'Tor di Quinto' } }, milano: { f: [1], s: {} } }));
  const mig = [p.$('cnt').textContent, p.$('msg').textContent].join('|'), ms = JSON.parse(p.w.localStorage.getItem('comuniQuizQuartieri')), mErr = p.errors.slice(); p.dom.window.close();
  console.log('roma, mappa di prima:', mig, '|', JSON.stringify(ms.roma.f), '| milano', JSON.stringify(ms.milano.f));
  ok(mig === '2|Nuova mappa di Roma: dai nomi che avevi scritto restano 2 quartieri trovati.' && ms.roma.f.length === 2 && ms.roma.f.every(id => typeof id === 'string') && JSON.stringify(ms.milano.f) === '[1]' && !mErr.length, 'roma: progressi di prima convertiti dai nomi scritti');
}
// curiosità: nessun testo contiene il nome del comune; il riquadro del clic mostra il menu chiuso (indizio prima, curiosità dopo)
async function runFacts(){
  const map = JSON.parse(fs.readFileSync(path.join(root, 'data/map.json'), 'utf8')), facts = JSON.parse(fs.readFileSync(path.join(root, 'data/facts.json'), 'utf8'));
  const ok = (cond, msg) => { if (!cond) { console.error('FAIL (curiosità): ' + msg); process.exitCode = 1; } };
  const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
  // formato { testo, fonte }: fonte obbligatoria, niente capoluoghi, una curiosità per ogni provincia del Veneto
  const caps = new Set(JSON.parse(fs.readFileSync(path.join(root, 'data/extra.json'), 'utf8')).cap);
  const at = nm => { const m = /^(.*) \(([A-Z]{2})\)$/.exec(nm); return m ? map.n.findIndex((n, i) => n === m[1] && map.p[i] === m[2]) : map.n.indexOf(nm); };
  const noSrc = Object.entries(facts).filter(([, f]) => !f || typeof f.testo !== 'string' || !/^https:\/\/\S+$/.test(f.fonte || '')).map(([nm]) => nm);
  ok(noSrc.length === 0, 'curiosità senza testo o senza fonte https: ' + noSrc.join(', '));
  const capFacts = Object.keys(facts).filter(nm => caps.has(at(nm)));
  ok(capFacts.length === 0, 'curiosità su capoluoghi: ' + capFacts.join(', '));
  const provs = [...new Set(map.p)], withFact = new Set(Object.keys(facts).map(nm => map.p[at(nm)]));
  const veneto = provs.filter(q => map.regs[map.r[map.p.indexOf(q)]] === 'Veneto');
  ok(veneto.length === 7 && veneto.every(q => withFact.has(q)), 'Veneto: una curiosità per provincia, mancano ' + veneto.filter(q => !withFact.has(q)).join(', '));
  console.log('curiosità: province coperte', withFact.size + '/' + provs.length, '| senza:', provs.filter(q => !withFact.has(q)).sort().join(' '));
  const leaks = Object.entries(facts).filter(([nm, f]) => nm.replace(/ \([A-Z]{2}\)$/, '').split('/').some(part => norm(f.testo).includes(norm(part))));
  ok(leaks.length === 0, 'il nome compare nella curiosità: ' + leaks.map(x => x[0]).join(', '));
  ok(Object.values(facts).every(f => f.testo.length <= 200 && !/'/.test(f.testo)), 'curiosità brevi, con l’apostrofo tipografico');
  const html = fs.readFileSync(path.join(root, 'dist/quiz.html'), 'utf8'), errors = [];
  const dom = new JSDOM(html, { runScripts: 'dangerously', url: 'http://localhost/', pretendToBeVisual: true,
    beforeParse(w){
      w.Path2D = class { constructor(s){ this.s = s; } addPath(){} };
      const noop = new Proxy(function(){}, { get: (t,k)=> k==='isPointInPath' ? (p => !!p && p.s === w.hit) : (k==='measureText'? ()=>({width:0}) : noop), apply: ()=>undefined, set: ()=>true });
      w.HTMLCanvasElement.prototype.getContext = ()=>noop; w.HTMLElement.prototype.setPointerCapture = ()=>{};
      w.addEventListener('error', e=>errors.push(e.message)); w.localStorage.clear();
    }});
  await new Promise(r=>setTimeout(r,1500));
  const w = dom.window, d = w.document, $ = id=>d.getElementById(id), cv = $('cv');
  const click = nm => { w.hit = map.d[map.n.indexOf(nm)]; ['pointerdown','pointerup'].forEach(t => cv.dispatchEvent(new w.MouseEvent(t, { clientX: 100, clientY: 100 }))); return [...d.querySelectorAll('#mapbox > div')].find(el => el.style.display === 'block' && el.querySelector('#infoMain, b')); };
  let box = click('Elva'); const before = box && box.querySelector('details.fact');
  const hint = before && !before.open && before.querySelector('summary').textContent === '💡 Indizio: una curiosità' && before.querySelector('p').textContent === facts['Elva'].testo;
  $('go').click(); $('inp').value = 'elva'; $('inp').dispatchEvent(new w.Event('input'));
  box = click('Elva'); const after = box && box.querySelector('details.fact');
  const shown = after && !after.open && after.querySelector('summary').textContent === '💡 Curiosità' && /abitanti/.test(box.textContent);
  box = click('Milano'); const none = box && !box.querySelector('details.fact');
  // livelli (⚙️): normale di default (iniziale e lettere, curiosità, niente «Rivela nome» ma il rimando alle impostazioni), facile con «Rivela nome», difficile solo regione e provincia
  const lv = nm => { const b = click(nm), m = b.querySelector('#infoMain').textContent; return [/inizia con/.test(m), !!b.querySelector('details.fact'), !!b.querySelector('#reveal'), !!b.querySelector('#lvlink')].map(Number).join(''); };
  const setLv = v => d.querySelector('#levelSeg button[data-lv="'+v+'"]').click();
  const lvNorm = lv('Ostana'), lvStore0 = w.localStorage.getItem('comuniQuizLevel');
  click('Ostana').querySelector('#lvlink').click(); const lvOpens = !$('setbox').hidden && d.querySelector('#levelSeg [aria-pressed="true"]').dataset.lv === 'normale';
  setLv('facile'); const lvEasy = lv('Ostana'), lvStoreE = w.localStorage.getItem('comuniQuizLevel'), rv = click('Ostana');
  rv.querySelector('#reveal').click(); const revealed = rv.querySelector('#infoMain b') && rv.querySelector('#infoMain b').textContent;
  setLv('difficile'); const lvHard = lv('Ostana'), lvStoreH = w.localStorage.getItem('comuniQuizLevel'), hardFound = click('Elva').querySelector('details.fact') && /abitanti/.test(click('Elva').textContent);
  setLv('normale'); const lvStoreN = w.localStorage.getItem('comuniQuizLevel');
  console.log('livelli: normale', lvNorm, '| facile', lvEasy, revealed, '| difficile', lvHard, '| salvati', [lvStore0, lvStoreE, lvStoreH, lvStoreN].join(','), '| rimando', lvOpens);
  ok(facts['Ostana'] && lvNorm === '1101' && lvEasy === '1110' && revealed === 'Ostana' && lvHard === '0000' && !!hardFound && lvOpens, 'livelli: riquadro di un comune non trovato a ogni livello');
  ok(lvStore0 === null && lvStoreE === 'facile' && lvStoreH === 'difficile' && lvStoreN === null, 'livelli: scelta salvata in comuniQuizLevel, normale di default');
  console.log('curiosità:', Object.keys(facts).length, '| indizio:', !!hint, '| dopo:', !!shown, '| senza:', !!none);
  ok(hint, 'indizio chiuso per un comune non trovato'); ok(shown, 'curiosità chiusa sotto abitanti e rarità'); ok(none, 'nessun menu senza curiosità');
  ok(errors.length === 0, 'errori JS: ' + errors.join('; '));
  dom.window.close();
}
// geografia: confinanti, mari, isole (data/geo.json); da costa a costa, Giro d’Italia a tappe, Italia a piedi
async function runChallenges(){
  const ok = (cond, msg) => { if (!cond) { console.error('FAIL (sfide geografiche): ' + msg); process.exitCode = 1; } };
  const read = f => JSON.parse(fs.readFileSync(path.join(root, f), 'utf8'));
  const map = read('data/map.json'), geo = read('data/geo.json'), caps = new Set(read('data/extra.json').cap), N = map.n.length;
  const idx = nm => map.n.indexOf(nm), NB = map.n.map(() => []);
  geo.nb.forEach((ds, i) => ds.forEach(dj => { NB[i].push(i + dj); NB[i + dj].push(i); }));
  const co = new Set(map.co), ins = new Set(geo.ins), sea = i => geo.seas[geo.sea[i]], reg = i => map.regs[map.r[i]];
  // dati
  const bo = NB[idx('Bologna')].map(i => map.n[i]).sort().join(', ');
  ok(bo === "Anzola dell'Emilia, Calderara di Reno, Casalecchio di Reno, Castel Maggiore, Castenaso, Granarolo dell'Emilia, Pianoro, San Lazzaro di Savena, Sasso Marconi, Zola Predosa", 'confinanti di Bologna: ' + bo);
  ok(NB[idx('Messina')].every(i => reg(i) === 'Sicilia'), 'Messina non confina con la Calabria');
  const SEA = { Rimini: 'Adriatico', Gallipoli: 'Ionio', 'Villa San Giovanni': 'Tirreno', 'Reggio di Calabria': 'Ionio', Messina: 'Ionio', Agrigento: 'Canale di Sicilia', Alghero: 'Mar di Sardegna', Olbia: 'Tirreno', Livorno: 'Ligure', Follonica: 'Tirreno' };
  const badSea = Object.entries(SEA).filter(([nm, s]) => sea(idx(nm)) !== s).map(([nm]) => nm + '=' + sea(idx(nm)));
  ok(!badSea.length, 'mari di riferimento: ' + badSea.join(', '));
  ok(map.co.every(i => geo.sea[i] >= 0) && geo.sea.filter(s => s >= 0).length === map.co.length, 'un mare per ogni comune costiero, nessuno per gli altri');
  ok(['Palermo', 'Cagliari', 'Portoferraio', 'Lipari'].every(nm => ins.has(idx(nm))) && !ins.has(idx("Campione d'Italia")) && !ins.has(idx('Venezia')), 'comuni delle isole');
  // percorsi calcolati sui dati: nomi senza omonimi, cosi' ogni risposta trova un solo comune
  const norm = s => s.normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
  const keyCount = new Map(); map.n.forEach(nm => new Set(nm.split('/').concat([nm])).forEach(p => keyCount.set(norm(p), (keyCount.get(norm(p)) || 0) + 1)));
  const uniq = i => map.n[i].split('/').every(p => keyCount.get(norm(p)) === 1), allowed = i => !ins.has(i) && !caps.has(i);
  const bfs = (from, ok2, isGoal) => { const prev = new Map(from.map(s => [s, -1])), q = [...from]; for (let h = 0; h < q.length; h++) { const u = q[h]; if (isGoal(u)) { const p = []; for (let x = u; x >= 0; x = prev.get(x)) p.unshift(x); return p; } NB[u].forEach(v => { if (!prev.has(v) && ok2(v)) { prev.set(v, u); q.push(v); } }); } return null; };
  const html = fs.readFileSync(path.join(root, 'dist/quiz.html'), 'utf8');
  const open = async saved => {
    const errors = [], dom = new JSDOM(html, { runScripts: 'dangerously', url: 'http://localhost/', pretendToBeVisual: true,
      beforeParse(w){
        w.Path2D = class { addPath(){} };
        const noop = new Proxy(function(){}, { get: (t,k)=> k==='isPointInPath' ? ()=>false : (k==='measureText'? ()=>({width:0}) : noop), apply: ()=>undefined, set: ()=>true });
        w.HTMLCanvasElement.prototype.getContext = ()=>noop; w.addEventListener('error', e=>errors.push(e.message));
        const st = w.setTimeout.bind(w); w.setTimeout = (f, ms, ...a) => st(f, 0, ...a);   // gli avvisi in coda si mostrano subito
        w.localStorage.clear(); if (saved) w.localStorage.setItem('comuniQuizV1', saved);
      }});
    await new Promise(r=>setTimeout(r,1500));
    const w = dom.window, d = w.document, $ = id => d.getElementById(id);
    $('go').click();
    const type = i => { $('inp').value = map.n[i].split('/')[0]; $('inp').dispatchEvent(new w.Event('input')); };
    const row = re => ([...$('achlist').querySelectorAll('.ai')].find(e => re.test(e.textContent)) || {}).textContent || '?';
    const info = () => (d.querySelector('#achlist details[data-a="ch"] .info') || {}).textContent || '';
    const st = re => { const e = [...$('achlist').querySelectorAll('.ai')].find(x => re.test(x.textContent)); return e && e.querySelector('.st') ? e.querySelector('.st').textContent : '?'; };
    const toasts = []; new w.MutationObserver(() => [...d.querySelectorAll('#mapbox > div')].forEach(el => { if (/^(⛵|🚴|🚲|🚶|💡|⚡|🔥|🎯|🔤|📈|🐓|🦌|💬|🔱|🏞️|🌸|🗣️|🎉|🏷️|🌊|😇|🔢|🗺️|🔁) /.test(el.textContent) && toasts[toasts.length - 1] !== el.textContent) toasts.push(el.textContent); })).observe(d.getElementById('mapbox'), { subtree: true, childList: true, characterData: true });
    return { w, d, $, type, row, info, st, toasts, errors, dom, saved: () => w.localStorage.getItem('comuniQuizV1'), settle: async () => { let n = -1; while (n !== toasts.length) { n = toasts.length; await new Promise(r => setTimeout(r, 300)); } } };   // finché arrivano avvisi
  };
  // 1. da costa a costa: lungo la costa intorno a Leuca non vale, con un comune dell'entroterra si'
  let p = await open();
  const ga = idx('Gagliano del Capo'), ca = idx('Castrignano del Capo');
  ok(co.has(ga) && co.has(ca) && NB[ga].includes(ca) && sea(ga) === 'Adriatico' && sea(ca) === 'Ionio', 'Leuca: due comuni costieri confinanti su mari diversi');
  [ga, ca].forEach(p.type); const leucaCoast = p.row(/Adriatico – Ionio/);
  // traversata piu' breve: comune costiero sul primo mare, comuni dell'entroterra, comune costiero sul secondo
  const on = s1 => j => co.has(j) && sea(j) === s1;
  const cross = (s1, s2) => { const mid = bfs([...map.n.keys()].filter(i => !co.has(i) && NB[i].some(on(s1))), i => !co.has(i), i => NB[i].some(on(s2))); return [NB[mid[0]].find(on(s1)), ...mid, NB[mid[mid.length - 1]].find(on(s2))]; };
  const ai = cross('Adriatico', 'Ionio'); ai.forEach(p.type); const leucaLand = p.row(/Adriatico – Ionio/);
  // Tirreno – Adriatico, scritto dall'Adriatico al Tirreno: l'ordine non conta
  const ta = cross('Tirreno', 'Adriatico');
  [...ta].reverse().forEach(p.type); const crossTA = p.row(/Tirreno – Adriatico/); await p.settle();
  console.log('costa a costa: Leuca', leucaCoast.slice(0, 2), '| A-I:', ai.map(i => map.n[i]).join(' > '), leucaLand, '| T-A:', ta.length, 'comuni,', crossTA, '|', p.toasts.filter(t => t.startsWith('⛵')).join(' / '));
  ok(/^🔒/.test(leucaCoast), 'lungo la costa non vale'); ok(/^⛵ Adriatico – Ionioda /.test(leucaLand), 'via terra vale, con "da … a …"');
  ok(/^⛵ Tirreno – Adriatico/.test(crossTA) && ta.slice(1, -1).every(i => !co.has(i)), 'Tirreno – Adriatico attraverso l’entroterra');
  ok(p.toasts.some(t => /^⛵ Da costa a costa: Tirreno – Adriatico, da .+ a .+!$/.test(t)), 'avviso da costa a costa');
  ok(p.errors.length === 0, 'errori JS: ' + p.errors.join('; ')); p.dom.window.close();
  // curiosità: avviso quando si trova un comune che ne ha una, nessun avviso per gli altri
  const facts = read('data/facts.json');
  p = await open(); p.type(idx('Elva')); p.type(idx('Milano')); await p.settle();
  const factToast = p.toasts.find(t => t.startsWith('💡')) || '-';
  console.log('curiosità sullo schermo:', factToast.slice(0, 60), '| totale', p.toasts.filter(t => t.startsWith('💡')).length);
  ok(factToast === '💡 Curiosità su Elva: ' + facts['Elva'].testo && p.toasts.filter(t => t.startsWith('💡')).length === 1, 'avviso con la curiosità solo per Elva');
  p.dom.window.close();
  // 2. Giro d’Italia a tappe
  const RADJ = map.regs.map(() => new Set()); NB.forEach((a, i) => a.forEach(j => { if (!ins.has(i) && !ins.has(j) && map.r[i] !== map.r[j]) RADJ[map.r[i]].add(map.r[j]); }));
  const R = nm => map.regs.indexOf(nm), used = new Set();
  const pickBy = test => { const i = map.n.findIndex((_, j) => test(j) && allowed(j) && uniq(j) && !used.has(j)); used.add(i); return i; };
  const pick = k => pickBy(j => map.r[j] === k), pickP = q => pickBy(j => map.p[j] === q);
  const mainRegs = [...new Set(map.r.filter((_, i) => !ins.has(i)))];
  const tour = []; (function dfs(k, seen){ seen.add(k); tour.push(k); [...RADJ[k]].sort((a, b) => a - b).forEach(x => { if (!seen.has(x)) { dfs(x, seen); tour.push(k); } }); })(R('Veneto'), new Set());
  // i giri a tappe sono in pausa finché vale TOURS_ON = false in app.js
  if (/const TOURS_ON = true;/.test(fs.readFileSync(path.join(root, 'app.js'), 'utf8'))) {
    p = await open();
    const GIRO = /^(🔒|🚴) Giro d’Italia a tappe/, GIROP = /^(🔒|🚲) Giro delle province a tappe/;
    const n18 = t => (/In corso: (\d+)\/18/.exec(t) || [])[1];
    const start0 = p.st(GIRO), help = p.row(GIRO);
    [R('Veneto'), R('Emilia-Romagna'), R('Toscana')].forEach(k => p.type(pick(k))); const g3 = p.st(GIRO);
    p.type(pick(R('Puglia'))); const jump = p.st(GIRO); await p.settle(); const jumpToast = p.toasts.find(t => /interrotto/.test(t)) || '-';
    p.type(pick(R('Campania'))); p.type(pick(R('Lazio'))); p.type(idx('Latina')); const capo = p.st(GIRO);
    let mid = null;
    let near = '';
    tour.forEach((k, s) => { p.type(pick(k)); if (s === 4) mid = { saved: p.saved(), next: tour[5] }; if (n18(p.st(GIRO)) === '13' && !near) near = p.st(GIRO); });
    const giroDone = p.row(GIRO), giroSaved = JSON.parse(p.saved()).a.includes('giro');
    console.log('giro:', start0, '|', g3, '|', jump, '|', jumpToast, '|', capo, '|', tour.length, 'tappe ->', giroDone.slice(0, 26), giroDone.slice(-5));
    ok(/^Per iniziare: /.test(start0) && /Parti da una regione qualsiasi/.test(help) && /puoi tornare in regioni già toccate/.test(help), 'regola e come iniziare');
    ok(/^In corso: 3\/18, ultima tappa in Toscana\. Prossima tappa in: Emilia-Romagna, Lazio, Liguria, Marche, Toscana, Umbria\. Mancano 15 regioni\.$/.test(g3), 'tre regioni confinanti di fila, con le prossime tappe');
    ok(/^In corso: 1\/18, ultima tappa in Puglia/.test(jump) && /^🚴 Giro d’Italia a tappe interrotto dopo 3 regioni: da Toscana a Puglia è un salto$/.test(jumpToast), 'un salto fa ripartire il giro');
    ok(/^Per iniziare: /.test(capo), 'un capoluogo interrompe il giro');
    ok(mainRegs.length === 18 && /^🚴 Giro d’Italia a tappe.*18\/18$/s.test(giroDone) && giroSaved, 'giro completo e salvato');
    ok(/ Mancano: [^,]+(, [^,]+){4}\.$/.test(near), 'con poche regioni mancanti si vede l’elenco: ' + near);
    ok(p.errors.length === 0, 'errori JS: ' + p.errors.join('; ')); p.dom.window.close();
    // il giro in corso resta dopo il ricaricamento (formato tr); un vecchio salvataggio gr si legge ancora
    const midN = JSON.parse(mid.saved).tr.giro; p = await open(mid.saved); const reload = p.st(GIRO);
    p.type(pick(mid.next)); const after = p.st(GIRO); p.dom.window.close();
    const fr = R('Friuli-Venezia Giulia'); p = await open(JSON.stringify({ f: [], t: 0, gr: [fr, 1 << fr] })); const old = p.st(GIRO); p.dom.window.close();
    console.log('giro ricaricato:', n18(reload), '->', n18(after), '| vecchio gr:', old);
    ok(Array.isArray(midN) && n18(reload) === String(midN[1].length), 'giro in corso ripristinato');
    ok(+n18(after) >= +n18(reload), 'la tappa successiva continua il giro');
    ok(old === 'In corso: 1/18, ultima tappa in Friuli-Venezia Giulia. Prossima tappa in: Friuli-Venezia Giulia, Veneto. Mancano 17 regioni.', 'vecchio salvataggio gr e prossime tappe dal Friuli');
    // 3. Giro delle province a tappe: Verona -> Mantova continua, Bari e' un salto; resta dopo il ricaricamento
    p = await open();
    const p0 = p.st(GIROP); p.type(pickP('VR')); p.type(pickP('MN')); const pVM = p.st(GIROP), pRow = p.row(GIROP), pSaved = p.saved();
    p.type(pickP('BA')); const pBA = p.st(GIROP); p.dom.window.close();
    p = await open(pSaved); const pReload = p.st(GIROP); p.dom.window.close();
    console.log('giro province:', pVM, '|', pBA.slice(0, 40), '| ricaricato:', pReload.slice(0, 40));
    ok(/^Per iniziare: /.test(p0) && /^In corso: 2\/93, ultima tappa in Mantova\. Prossima tappa in: .*Verona.*\. Mancano 91 province\.$/.test(pVM) && /2\/93$/.test(pRow), 'province confinanti di fila');
    ok(/^In corso: 1\/93, ultima tappa in Bari\./.test(pBA), 'salto tra province');
    ok(pReload === pVM, 'giro delle province ripristinato');
  } else {
    // giri in pausa (TOURS_ON = false): nessuna riga, e un giro salvato resta nel salvataggio dopo una risposta
    const tr0 = { giro: [R('Veneto'), [R('Veneto')]], giroP: ['VR', ['VR']] };
    p = await open(JSON.stringify({ f: [], t: 0, a: ['giro'], tr: tr0 }));
    const sfide = [...p.$('achlist').querySelectorAll('details[data-a="ch"] .ai')].map(e => e.textContent);
    p.type(pick(R('Veneto'))); const kept = JSON.parse(p.saved());
    console.log('giri in pausa:', sfide.map(t => t.slice(0, 18)).join(' | '), '| tr salvato:', JSON.stringify(kept.tr));
    ok(sfide.length === 1 && /Italia a piedi/.test(sfide[0]), 'giri nascosti nelle sfide');
    ok(JSON.stringify(kept.tr) === JSON.stringify(tr0) && kept.a.includes('giro') && kept.f.length === 1, 'giro salvato e id giro conservati');
    ok(p.errors.length === 0, 'errori JS: ' + p.errors.join('; ')); p.dom.window.close();
  }
  // 5. sfide a tempo: 20 comuni con iniziali diverse (al massimo 2 per lettera), poi 10 con la B, poi 10 capoluoghi; il record resta dopo il ricaricamento
  {
    p = await open();
    const ini = i => norm(map.n[i].split('/')[0])[0], perL = new Map(), mixed = [], bs = [], capL = [], seen = new Set();
    const free = i => uniq(i) && !seen.has(i);
    for (let i = 0; i < N && mixed.length < 20; i++) if (free(i) && !caps.has(i) && ini(i) !== 'b' && (perL.get(ini(i)) || 0) < 2) { perL.set(ini(i), (perL.get(ini(i)) || 0) + 1); mixed.push(i); seen.add(i); }
    for (let i = 0; i < N && bs.length < 10; i++) if (free(i) && !caps.has(i) && ini(i) === 'b') { bs.push(i); seen.add(i); }
    for (const i of caps) { if (capL.length < 10 && free(i)) { capL.push(i); seen.add(i); } }
    const T = { raf: /^(🔒|⚡) Raffica/, raf20: /^(🔒|🔥) Raffica doppia/, let: /^(🔒|🔤) Stessa lettera/, cap: /^(🔒|🎯) Raffica di capoluoghi/, t50: /^(🔒|⏱️) Cinquanta in cinque/ };
    const rec0 = p.st(T.raf), cat = p.d.querySelector('#achlist details[data-a="tm"]'), nRows = cat ? cat.querySelectorAll('.ai').length : 0;
    mixed.forEach(p.type); const after20 = [p.row(T.raf), p.row(T.raf20), p.row(T.let)].map(r => [...r][0]);
    bs.forEach(p.type); const letDone = p.row(T.let);
    capL.forEach(p.type); const capDone = p.row(T.cap), t50 = p.st(T.t50); await p.settle();
    const saved = JSON.parse(p.saved()), tToasts = p.toasts, tErr = p.errors; p.dom.window.close();
    p = await open(JSON.stringify(saved)); const recLoaded = p.st(T.raf20), rafLoaded = p.row(T.raf); p.dom.window.close();
    console.log('a tempo:', nRows, 'sfide |', rec0, '| dopo 20:', after20.join(' '), '|', letDone.slice(0, 2), capDone.slice(0, 2), '|', t50, '| rb', JSON.stringify(saved.rb), '| ricaricato:', recLoaded);
    ok(nRows === 9 && rec0 === 'Nessun tentativo per ora.' && /Trova 10 comuni in un minuto\./.test(rafLoaded), 'categoria A tempo con 9 sfide e regola');
    ok(after20[0] === '⚡' && after20[1] === '🔥' && after20[2] === '🔒', '20 comuni veloci: Raffica e Raffica doppia, ma non Stessa lettera');
    ok(/^🔤 Stessa lettera/.test(letDone) && /^🎯 Raffica di capoluoghi/.test(capDone), 'Stessa lettera e Raffica di capoluoghi');
    ok(t50 === 'Il tuo record: 40 in 5 minuti.' && saved.rb.raffica === 40 && saved.rb.tlet === 10 && saved.rb.tcap === 10 && ['raffica', 'raffica20', 'tlet', 'tcap'].every(id => saved.a.includes(id)), 'record e sfide salvati');
    ok(recLoaded === 'Il tuo record: 40 in un minuto.' && /^⚡ Raffica/.test(rafLoaded), 'record ripristinato dopo il ricaricamento');
    ok(['⚡ Raffica: 10 comuni in un minuto!', '🔥 Raffica doppia: 20 comuni in un minuto!', '🔤 Stessa lettera: 10 comuni con la stessa iniziale in un minuto!', '🎯 Raffica di capoluoghi: 10 capoluoghi di provincia in un minuto!'].every(t => tToasts.includes(t)), 'avvisi delle sfide a tempo');
    ok(tErr.length === 0, 'errori JS: ' + tErr.join('; '));
  }
  // 6. occhiolini segreti: serie di risposte giuste sullo stesso tema; una risposta fuori tema azzera la serie
  {
    p = await open();
    const I = nm => idx(nm), wink = re => p.row(re) !== '?' ? '✓' : '🔒', G = /^🐓 Urca tirulero/, S = /^📈 Jesus increasing/, C = /^🦌 310 gradi/, P = /^💬 Elementare/, O = /^🔱 Olimpo/;
    ['Cantagallo', 'Gallodoro', 'Roma', 'Montegallo'].map(I).forEach(p.type); const gBroken = wink(G);
    ['Gargallo', 'Gallo Matese'].map(I).forEach(p.type); const gDone = wink(G);
    ['San Didero', 'San Gillio', 'San Ponso', "Sant'Olcese"].map(I).forEach(p.type); const s4row = wink(S); p.type(I('Sanremo')); p.type(I('Santo Stefano Belbo')); const sBroken = wink(S);
    ['San Mauro Torinese', 'San Germano Chisone', 'San Raffaele Cimena', "Sant'Ambrogio di Torino"].map(I).forEach(p.type); const sDone = wink(S);
    ['Cervia', 'Cerveteri', 'Cervinara'].map(I).forEach(p.type); const cDone = wink(C);
    ['Laghi', 'Paese', 'Lettere'].map(I).forEach(p.type); const pDone = wink(P);
    ['Giove', 'Nettuno', 'Martellago', 'Ercolano'].map(I).forEach(p.type); const oBroken = wink(O);
    ['Portovenere', "Giano dell'Umbria"].map(I).forEach(p.type); const oDone = wink(O); await p.settle();
    const saved = JSON.parse(p.saved()), wToasts = p.toasts, wErr = p.errors; p.dom.window.close();
    p = await open(JSON.stringify(saved)); const gLoaded = wink(G); p.dom.window.close();
    p = await open(); ['Gallicano', 'Senigallia', 'Galliera'].map(I).forEach(p.type); const gGall = wink(G); p.dom.window.close();
    console.log('occhiolini:', [gBroken, gDone, s4row, sBroken, sDone, cDone, pDone, gLoaded, oBroken, oDone].join(' '), '|', saved.a.filter(id => id.startsWith('sw:')).join(','));
    ok(gBroken === '🔒' && gDone === '✓', 'gallo: tre di fila, una risposta fuori tema azzera');
    ok(gGall === '✓', 'gallo: valgono tutti i nomi con «gall» (Gallicano, Senigallia, Galliera)');
    ok(s4row === '🔒' && sBroken === '🔒' && sDone === '✓', 'santi: quattro non bastano, Sanremo azzera, cinque di fila sì');
    ok(cDone === '✓' && pDone === '✓', 'cervi e parole comuni: tre di fila');
    ok(oBroken === '🔒' && oDone === '✓' && wToasts.includes('🔱 Only Giano can judge me.'), 'divinità: Martellago non vale e azzera, poi tre di fila con l’avviso');
    ok(['sw:gallo', 'sw:santi', 'sw:cervi', 'sw:parole', 'sw:dei'].every(id => saved.a.includes(id)) && gLoaded === '✓', 'occhiolini salvati e ripristinati');
    ok(wToasts.some(t => /^🐓 Robin Hood e Little John van per la foresta\n.*\nUrca urca tirulero oggi splende il sol$/s.test(t)) && wToasts.includes('📈 Jesus increasing') && wToasts.includes('💬 Bravo. Ora passiamo alle parole con più di tre sillabe, va bene?'), 'avvisi: Robin Hood, Jesus increasing, Elementare');
    ok(wErr.length === 0, 'errori JS: ' + wErr.join('; '));
  }
  // 7. laghi: solo i comuni con il nome identico al lago (Castelnuovo del Garda no)
  {
    p = await open();
    ['Garda', 'Castelnuovo del Garda', 'Iseo', 'Como', 'Nemi'].map(idx).forEach(p.type); const lk4 = p.row(/^🏞️ 5 laghi/);
    p.type(idx('Bracciano')); const lk5 = p.row(/^🏞️ 5 laghi/); await p.settle();
    const info = p.d.querySelector('#achlist details[data-a="lg"]').textContent, lToasts = p.toasts; p.lgInfo = p.d.querySelector('#achlist details[data-a="lg"] .info').textContent; p.dom.window.close();
    console.log('laghi:', lk4, '->', lk5, '|', (info.match(/\d+\/39 trovati/)||['?'])[0]);
    ok(lk4 === '?' && lk5 !== '?' && /5\/39 trovati/.test(info) && !/Garda/.test(p.lgInfo) && /Laghi trovati \(5\)/.test(info) && lToasts.includes('🏞️ 5 comuni-lago trovati'), 'laghi: 5 comuni-lago, Castelnuovo del Garda non conta');
  }
  // 10. parole di tutti i giorni (colori, oggetti) e festa per i 1000 comuni
  {
    p = await open(); const parl0 = p.d.querySelector('#achlist details[data-a="parl"]');
    ['Rossa', 'Viola', 'Nave'].map(idx).forEach(p.type); const elem = p.row(/^💬 Elementare/), parl = [...p.d.querySelectorAll('#achlist details[data-a="parl"] li')].map(li => li.textContent); p.dom.window.close();
    ok(!parl0 && parl.join('|') === '🎨 Colori e aspetto (2/12): Rossa, Viola|🧰 Oggetti (1/15): Nave', 'Elementare: dopo lo sblocco solo le parole trovate, per tema: ' + parl.join('|'));
    const f999 = map.n.map((nm, i) => i).filter(i => !caps.has(i)).slice(0, 999), next = map.n.findIndex((nm, i) => !f999.includes(i) && map.n.filter(x => x === nm).length === 1 && !/\//.test(nm));
    p = await open(JSON.stringify({ f: f999, t: 1000 })); const before = p.d.querySelector('.party');
    p.type(next); const party = p.d.querySelector('.party'), big = party && party.querySelector('b').textContent; await p.settle();
    const pToasts = p.toasts, pSaved = p.saved(), pErr = p.errors; p.dom.window.close();
    p = await open(pSaved); const again = p.d.querySelector('.party'); p.dom.window.close();
    console.log('festa 1000:', big, '|', pToasts.filter(t => t.startsWith('🎉')).join(' | '), '| Elementare con i colori:', elem.slice(0, 12));
    ok(/^💬 Elementare/.test(elem), 'Elementare: Rossa, Viola, Nave di fila');
    ok(!before && big === '1.000' && pToasts.includes('🎉 Mille comuni! Un comune italiano su otto è già tuo.') && !again, 'festa per i 1000 comuni, una volta sola');
    ok(pErr.length === 0, 'errori JS: ' + pErr.join('; '));
  }
  // 12. id unici: la sfida "Cinquanta in cinque" (t50) sbloccava anche "50 tesori"
  {
    p = await open(JSON.stringify({ f: [idx('Roma'), idx('Morterone')], t: 1000, a: ['t50'] }));
    const t50 = p.row(/50 tesori/), c50 = p.row(/Cinquanta in cinque/), tErr = p.errors; p.dom.window.close();
    console.log('id unici:', t50, '|', c50.slice(0, 22));
    ok(/^🔒/.test(t50) && /^⏱️ Cinquanta in cinque/.test(c50), 'Cinquanta in cinque non sblocca 50 tesori');
    ok(tErr.length === 0, 'errori JS (anche traguardi con id doppio): ' + tErr.join('; '));
  }
  // 11. nomi in comune (data/nomi.json da scripts/build_nomi.py): temi di comuni-italiani.it/nomi, comuni da map.json; un gruppo completo sblocca il traguardo
  {
    const nomi = read('data/nomi.json').temi, grp = (k, nm) => nomi.find(t => t.k === k).gruppi.find(g => g.name === nm), flat = nomi.flatMap(t => t.gruppi);
    ok(nomi.map(t => t.k).join() === 'nf,ns,no,nz,nv' && flat.length >= 150 && flat.every(g => g.comuni.length >= 3 && !g.nota), 'nomi in comune: 5 temi, almeno 3 comuni per gruppo');
    ok(grp('nf', 'Adda').comuni.includes("Cassano d'Adda") && grp('nf', 'Po').comuni.every(nm => /(^|[^A-Za-zÀ-ÿ])Po([^A-Za-zÀ-ÿ]|$)/.test(nm)) && grp('nz', 'Torino e Torinese').comuni.length === 22
      && !grp('no', 'Nuovo e Nuova').comuni.some(nm => /Castelnuov/.test(nm)) && grp('nv', 'Acqua').comuni.includes('Bevilacqua') && grp('ns', 'San Nicola e San Nicolò').comuni.length >= 10, 'nomi in comune: parole intere, composti, gruppi uniti');
    p = await open();
    const nRow = re => ([...p.d.querySelectorAll('#achlist details[data-a="no"] .ai')].find(e => re.test(e.textContent)) || {}).textContent || '?';
    const primo = grp('no', 'Primo').comuni.map(idx); primo.slice(0, -1).forEach(p.type); const v0 = nRow(/Primo/);
    p.type(primo[primo.length - 1]); const v1 = nRow(/Primo/); await p.settle();
    const nToasts = p.toasts, nErr = p.errors, nSaved = p.saved(); p.dom.window.close();
    p = await open(nSaved); const vLoaded = nRow(/Primo/); p.dom.window.close();
    console.log('nomi in comune:', nomi.map(t => t.k + ' ' + t.gruppi.length).join(', '), '|', v0, '->', v1, '|', nToasts.filter(t => t.startsWith('🔢')).join(' | '));
    ok(/^🔒.*2\/3/s.test(v0) && /^🔢 Primo/.test(v1) && nToasts.includes('🔢 Primo: tutti i 3 comuni con questo nome!') && v1 === '🔢 Primo3/3', 'nomi in comune: Primo completo con l’avviso');
    ok(/^🔢 Primo/.test(vLoaded), 'nomi in comune: ripristinati al caricamento');
    ok(nErr.length === 0, 'errori JS: ' + nErr.join('; '));
  }
  // 9. minoranze linguistiche: dati con fonte, un traguardo per minoranza, Giro delle minoranze
  {
    const mn = read('data/groups.json').minoranze, vda = map.n.map((nm, i) => i).filter(i => /^Valle d'Aosta/.test(map.regs[map.r[i]]));
    ok(mn.map(g => g.name).join('|') === 'Francoprovenzale|Occitana|Ladina|Albanese (arbëreshë)|Slovena|Greca|Croata|Catalana', 'minoranze: 8 gruppi in ordine');
    ok(mn.every(g => [].concat(g.fonte).every(u => /^https:\/\/\S+$/.test(u)) && g.nota), 'minoranze: fonte https e nota per ogni gruppo');
    ok(mn[7].comuni.join() === 'Alghero' && vda.every(i => mn[0].comuni.includes(map.n[i])), 'minoranze: Alghero da solo, tutta la Valle d’Aosta nel francoprovenzale');
    p = await open();
    const mlRow = re => ([...p.d.querySelectorAll('#achlist details[data-a="ml"] .ai')].find(e => re.test(e.textContent)) || {}).textContent || '?';
    const croati = mn[6].comuni.map(idx); croati.slice(0, -1).forEach(p.type); const cr0 = mlRow(/Minoranza croata/);
    p.type(croati[croati.length - 1]); const cr1 = mlRow(/Minoranza croata/);
    mn.slice(0, 6).forEach(g => p.type(idx(g.comuni.find(nm => !/[/(]/.test(nm) && map.n.filter(x => x === nm).length === 1)))); const g0 = mlRow(/Giro delle minoranze/);
    p.type(idx('Alghero')); const g1 = mlRow(/Giro delle minoranze/); await p.settle();
    const mToasts = p.toasts, mErr = p.errors, mSaved = p.saved(); p.dom.window.close();
    p = await open(mSaved); const crLoaded = mlRow(/Minoranza croata/); p.dom.window.close();
    console.log('minoranze:', mn.map(g => g.comuni.length).join(','), '|', cr0, '->', cr1, '|', g0, '->', g1);
    ok(/^🔒/.test(cr0) && /^🗣️ Minoranza croata/.test(cr1) && mToasts.some(t => /^🗣️ Minoranza croata: /.test(t)), 'minoranze: croati completi, con la nota');
    ok(/7\/8$/.test(g0) && /^🗣️ Giro delle minoranze.*8\/8$/s.test(g1) && mToasts.includes('🗣️ Giro delle minoranze: un comune per ogni minoranza linguistica!'), 'minoranze: Giro delle minoranze');
    ok(/^🗣️ Minoranza croata/.test(crLoaded), 'minoranze: ripristinate al caricamento');
    ok(mErr.length === 0, 'errori JS: ' + mErr.join('; '));
  }
  // 8. Borghi più belli d'Italia: passi nazionali, regioni complete, frazioni attribuite al comune, ripristino al caricamento
  {
    const bb = read('data/borghi.json'), nB = Object.values(bb.reg).flat().length;
    ok(/^https:\/\/\S+$/.test(bb.fonte) && /^\d{4}-\d{2}-\d{2}$/.test(bb.agg) && nB === new Set(Object.values(bb.reg).flat()).size && Object.keys(bb.reg).length === 20 && !Object.values(bb.reg).flat().some(nm => /San Marino/.test(nm)), 'borghi.json: fonte, data, nessun doppione, 20 regioni, niente San Marino');
    p = await open();
    const bbRow = re => ([...p.d.querySelectorAll('#achlist details[data-a="bb"] .ai')].find(e => re.test(e.textContent)) || {}).textContent || '?', r10 = () => bbRow(/^(🔒|🌸) 10 borghi/), mol = () => bbRow(/^(🔒|🌸) Molise/);
    ['Fornelli', 'Frosolone', 'Oratino', 'Sepino'].map(idx).forEach(p.type); const mol4 = mol();
    p.type(idx('Termoli')); const mol5 = mol(), r10a = r10();
    ['Bard', 'Etroubles', 'Fontainemore', 'Lerici'].map(idx).forEach(p.type); const r10b = r10();
    p.type(idx('Apricale')); const r10c = r10(); await p.settle();
    const bInfo = p.d.querySelector('#achlist details[data-a="bb"]').textContent, bList = [...p.d.querySelectorAll('#achlist details[data-a="bbl"] li')].map(li => li.textContent);
    const bSaved = p.saved(), bToasts = p.toasts, bErr = p.errors; p.dom.window.close();
    p = await open(bSaved); const molLoaded = bbRow(/^(🔒|🌸) Molise/), loadToasts = p.toasts.filter(t => t.startsWith('🌸')); p.dom.window.close();
    console.log('borghi più belli:', nB, '|', mol4, '->', mol5, '|', r10b, '->', r10c, '|', bList.join(', '));
    ok(/^🔒 Molise.*4\/5$/s.test(mol4) && /^🌸 Molise.*5\/5$/s.test(mol5) && bToasts.includes('🌸 Borghi più belli: Molise al completo!'), 'borghi: Molise completo con Termoli (Borgo Vecchio)');
    ok(/^🔒/.test(r10a) && /^🔒/.test(r10b) && /^🌸/.test(r10c) && bToasts.includes('🌸 10 Borghi più belli d’Italia trovati'), 'borghi: 10 borghi');
    ok(bList.includes('Termoli (Borgo Vecchio)') && bList.includes('Lerici (Tellaro)') && bList.includes('Bard') && new RegExp('10/' + nB + ' trovati').test(bInfo) && /elenco al \d+ \S+ \d{4}/.test(bInfo), 'borghi: elenco dei trovati con le frazioni e info');
    ok(/^🌸 Molise/.test(molLoaded) && loadToasts.length === 0, 'borghi: ripristinati al caricamento senza avvisi');
    ok(bErr.length === 0, 'errori JS: ' + bErr.join('; '));
  }
  // 4. Italia a piedi: i capoluoghi uniscono le catene; poi una catena attraverso le 18 regioni
  p = await open();
  const WALK = /^(🔒|🚶) Italia a piedi/, walkRow = () => p.row(WALK);
  let trio = null;
  for (const c of caps) { if (ins.has(c)) continue; const ns = NB[c].filter(allowed); for (const a of ns) { const b = ns.find(b => map.r[b] !== map.r[a] && !NB[a].includes(b) && !NB[a].some(x => NB[b].includes(x) && allowed(x))); if (b !== undefined) { trio = [a, c, b]; break; } } if (trio) break; }
  const walk0 = p.st(WALK); trio.forEach(p.type); const viaCap = walkRow(), viaCapSt = p.st(WALK);
  const start = trio[0], walk = new Set([start]);
  mainRegs.forEach(k => { const path2 = bfs([...walk], allowed, i => map.r[i] === k); path2.forEach(i => walk.add(i)); });
  let half = null; [...walk].forEach((i, s, all) => { p.type(i); if (s === Math.floor(all.length / 2)) half = walkRow(); });
  const walkDone = walkRow(); await p.settle();
  const okRows = [...p.$('achlist').querySelectorAll('.ai.ok')], wRow = okRows.find(e => /^🚶 Italia a piedi/.test(e.textContent));
  const weighted = okRows.reduce((a, e) => a + (+e.dataset.w || 1), 0) === +p.$('achn').textContent && +p.$('acht').textContent === p.$('achlist').querySelectorAll('.ai').length + 9;
  console.log('italia a piedi: via capoluogo', viaCapSt, '| a metà', half.slice(-5), '| fine', walkDone.slice(-5), '(', walk.size, 'comuni )');
  ok(walk0 === 'Nessuna catena per ora.' && /i capoluoghi valgono, le isole no/.test(viaCap), 'regola di Italia a piedi');
  ok(/^🔒 Italia a piedi.*2\/18$/s.test(viaCap) && /^La catena più lunga tocca 2\/18 regioni\. Mancano 16 regioni\.$/.test(viaCapSt), 'un capoluogo unisce due catene');
  ok(/^🔒 Italia a piedi.*\d+\/18$/s.test(half) && /^🚶 Italia a piedi.*18\/18$/s.test(walkDone), 'catena attraverso le 18 regioni');
  ok(p.toasts.some(t => /^🚶 Italia a piedi: /.test(t)), 'avviso Italia a piedi');
  ok(wRow && wRow.dataset.w === '10' && /Vale 10 obiettivi/.test(wRow.textContent) && weighted, 'Italia a piedi vale 10 nel totale');
  ok(p.errors.length === 0, 'errori JS: ' + p.errors.join('; ')); p.dom.window.close();
}
// grandi città e comuni più estesi: da un salvataggio con tutti tranne Roma, poi si scrive "roma"
async function runBig(){
  const ex = JSON.parse(fs.readFileSync(path.join(root, 'data/extra.json'), 'utf8')), map = JSON.parse(fs.readFileSync(path.join(root, 'data/map.json'), 'utf8'));
  const roma = map.n.indexOf('Roma'), big = ex.pop.map((x,i)=>x>=100000 ? i : -1).filter(i=>i>=0), f = [...new Set(big.concat(ex.ext.slice(0,10)))].filter(i=>i!==roma);
  const html = fs.readFileSync(path.join(root, 'dist/quiz.html'), 'utf8'), errors = [];
  const dom = new JSDOM(html, { runScripts: 'dangerously', url: 'http://localhost/', pretendToBeVisual: true,
    beforeParse(w){
      w.Path2D = class { addPath(){} };
      const noop = new Proxy(function(){}, { get: (t,k)=> k==='isPointInPath' ? ()=>false : (k==='measureText'? ()=>({width:0}) : noop), apply: ()=>undefined, set: ()=>true });
      w.HTMLCanvasElement.prototype.getContext = ()=>noop; w.addEventListener('error', e=>errors.push(e.message));
      w.localStorage.clear(); w.localStorage.setItem('comuniQuizV1', JSON.stringify({ f, t: 1000 }));
    }});
  await new Promise(r=>setTimeout(r,1500));
  const w = dom.window, d = w.document, $ = id=>d.getElementById(id);
  const row = l => ([...d.querySelectorAll('#achlist .ai')].find(r => r.textContent.includes(l)) || { textContent: '' }).textContent;
  const before = [row('sopra i 100.000'), row('I 10 comuni più estesi'), row('I 25 comuni più estesi'), row('I 10 comuni più popolosi'), row('I 50 comuni più popolosi')];
  $('go').click(); $('inp').value = 'roma'; $('inp').dispatchEvent(new w.Event('input'));
  const after = [row('sopra i 100.000'), row('sopra i 50.000'), row('I 10 comuni più estesi'), row('I 10 comuni più popolosi'), row('I 25 comuni più popolosi'), row('I 50 comuni più popolosi')];
  const gcRows = [...d.querySelectorAll('#achlist details[data-a="gc"] .ai')].map(r=>r.textContent.replace(/^\S+ /,'').split(/\d/)[0].trim());
  const extList = [...d.querySelectorAll('#achlist details[data-a="extl"] li')].map(li=>li.textContent), extSum = d.querySelector('#achlist details[data-a="extl"] summary').textContent;
  console.log('grandi città:', before.join(' | '), '->', after.join(' | '));
  const ok = (cond, msg) => { if (!cond) { console.error('FAIL (grandi città): ' + msg); process.exitCode = 1; } };
  ok(big.length === 44 && /^🔒.*43\/44$/.test(before[0]) && /^🔒.*9\/10$/.test(before[1]) && /^🔒/.test(before[2]), 'bloccati prima di Roma');
  ok(/^🏙️.*44\/44$/.test(after[0]) && /^🔒.*\/137$/.test(after[1]) && /^📐.*10\/10$/.test(after[2]), 'sbloccati trovando Roma');
  ok(/^🔒.*9\/10$/.test(before[3]) && /^🔒.*\/50$/.test(before[4]) && /^🏙️.*10\/10$/.test(after[3]) && /^🏙️.*25\/25$/.test(after[4]) && /^🔒.*44\/50$/.test(after[5]), 'i comuni più popolosi: ' + after.slice(3).join(' | '));
  ok(gcRows.join('|') === 'I|I|Tutti i comuni sopra i|I|I|Tutti i comuni sopra i', 'grandi città in ordine di numero: ' + gcRows.join('|'));
  ['ne', 'vo', 're', 'san valentino in abruzzo citeriore'].forEach(v => { $('inp').value = v; $('inp').dispatchEvent(new w.Event('input')); });
  const nmRows = [row('Il nome più lungo'), row('nomi più lunghi'), row('Due lettere'), row('Tre lettere o meno')];
  const nmList = [...d.querySelectorAll('#achlist details[data-a="nml"] li')].map(li=>li.textContent);
  console.log('nomi:', nmRows.join(' | '), '|', nmList.join(', '));
  ok(/^🔤 Il nome più lungo.*1\/1$/.test(nmRows[0]) && /^🔒 Gli 11 nomi più lunghi.*1\/11$/.test(nmRows[1]) && /^🔤 Due lettere.*3\/3$/.test(nmRows[2]) && /^🔒 Tre lettere o meno.*3\/23$/.test(nmRows[3]), 'nomi: più lungo, 11 più lunghi, due e tre lettere');
  ok(nmList[0] === 'San Valentino in Abruzzo Citeriore (30)' && nmList.length === 4 && nmList.includes("Vo' (2)"), 'elenco dei nomi trovati, dal più lungo');
  // passando sopra una lista di comuni trovati si evidenziano sulla mappa (cv.dataset.hl): una voce, tutta la lista, poi niente
  { const cv = $('cv'), det = d.querySelector('#achlist details[data-a="extl"]'), lis = [...det.querySelectorAll('li')], over = el => el.dispatchEvent(new w.MouseEvent('mouseover', { bubbles: true }));
    const roma = JSON.parse(fs.readFileSync(path.join(root, 'data/map.json'), 'utf8')).n.indexOf('Roma'), saved = new Set(JSON.parse(w.localStorage.getItem('comuniQuizV1')).f);
    over(lis[0]); const one = cv.dataset.hl; over(det.querySelector('summary')); const all = (cv.dataset.hl||'').split(' ').map(Number);
    over(d.querySelector('#achlist .ai')); const none = cv.dataset.hl; over(lis[1]); $('achlist').dispatchEvent(new w.MouseEvent('mouseleave')); const left = cv.dataset.hl;
    over(d.querySelector('#achlist details[data-a="extl"] li')); const subs = [...d.querySelectorAll('#achlist .sub [data-i]')].flatMap(e => e.dataset.i.split(',').map(Number));
    ok(one === String(roma) && all.length === lis.length && all[0] === roma && none === undefined && left === undefined, 'evidenziazione dalla lista dei più estesi (' + one + ', ' + all.length + ')');
    ok(subs.length > lis.length && subs.every(i => saved.has(i)), 'nelle liste solo comuni già trovati'); }
  ok(extList[0] === '1. Roma' && extList[1] === '2. Ravenna' && extSum === 'Più estesi trovati (' + extList.length + ')' && extList.length >= 10, 'elenco dei più estesi trovati, in ordine di superficie');
  ok(errors.length === 0, 'errori JS: ' + errors.join('; ')); dom.window.close();
}
(async()=>{ await runQuartieri(); await runBig(); await runChallenges(); await runFacts(); await runTimer(); await runGiveUp(); await run('single-file', 'dist/quiz.html', false); await run('multi-file', 'index.html', true); console.log('contatore di visite: richieste bloccate nei test', gcCalls.length); console.log(process.exitCode ? 'TEST FALLITO' : 'OK'); process.exit(process.exitCode || 0); })();
