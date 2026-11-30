const { chromium } = require('playwright');
const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/', CAPT = path.resolve(__dirname, '..', 'captures') + '/'; require('fs').mkdirSync(CAPT, { recursive: true });
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: 1200, height: 800 } }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1]));
  p.on('dialog', d => d.accept());
  const URL = JEU + 'simulateur_venerie_pro.html';
  await p.goto(URL, { timeout: 240000 }); await p.waitForFunction(() => typeof openCareer === 'function', null, { timeout: 300000 });
  const W = ms => p.waitForTimeout(ms), E = (f, a) => p.evaluate(f, a);
  const out = [];
  // 1) une ancienne carrière (une seule, à l'ancienne) : elle devient le premier emplacement
  await E(() => { CAREER.ui0 = { mode: 'LIBRE', level: 'INTERMEDIAIRE', eq: 'Rallye Ancien' }; careerCreateScreen(); document.getElementById('car-eq').value = 'Rallye Ancien'; carCreate();
    const json = localStorage.getItem(CAREER_KEY); localStorage.removeItem('venerie-slot'); return new Promise(r => setTimeout(r, 300)).then(() => slotAll()).then(l => Promise.all(l.map(x => slotDel(x.id)))).then(() => localStorage.setItem(CAREER_KEY, json)); });
  await E(() => openCareer()); await W(800);
  out.push('mirror: ' + await E(() => (loadCareer()||{}).equipage + ' act=' + localStorage.getItem('venerie-slot'))); out.push('migration: ' + await E(() => slotAll().then(l => l.map(r => r.eq + '/' + r.season).join(', '))));
  // 2) deux nouvelles carrières
  for (const nm of ['Équipage du Lièvre', 'Vautrait de la Combe']) {
    await E(() => slotNew()); await W(300);
    await E((nm) => { document.getElementById('car-eq').value = nm; carCreate(); }, nm); await W(400);
  }
  out.push('après créations: ' + await E(() => slotAll().then(l => l.map(r => r.eq).join(', '))) + ' | active=' + await E(() => CAREER.data.equipage));
  // 3) reprendre l'ancienne, la modifier
  console.log(out.join('\n')); const id0 = await E(() => slotAll().then(l => l.find(r => r.eq === 'Rallye Ancien').id));
  await E((id) => slotResume(id), id0); await W(400);
  await E(() => { CAREER.data.caisse += 1234; saveCareer(); }); await W(400);
  out.push('ancien repris: ' + await E(() => CAREER.data.equipage) + ' caisse slot=' + await E((id) => slotGet(id).then(r => r.caisse), id0) + ' caisse data=' + await E(() => CAREER.data.caisse));
  out.push('lièvre intact: ' + await E(() => slotAll().then(l => { const r = l.find(x => x.eq === 'Équipage du Lièvre'); return r.caisse; })));
  // 4) recharger la page (comme au départ d'une chasse) : la carrière active se relit, la liste est là
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => typeof openCareer === 'function', null, { timeout: 300000 });
  out.push('après rechargement: active=' + await E(() => (loadCareer() || {}).equipage) + ' slots=' + await E(() => slotAll().then(l => l.length)));
  // 5) dupliquer, supprimer
  await E((id) => slotDup(id), id0); await W(500);
  out.push('après copie: ' + await E(() => slotAll().then(l => l.map(r => r.eq).join(', '))));
  const idc = await E(() => slotAll().then(l => l.find(r => /copie/.test(r.eq)).id));
  await E((id) => slotDelete(id), idc); await W(500);
  out.push('après suppression: ' + await E(() => slotAll().then(l => l.map(r => r.eq).join(', '))));
  await E(() => careerSlotsScreen()); await W(800);
  await p.screenshot({ path: CAPT + 'apercu_v874_mes_carrieres.png' });
  console.log(out.join('\n')); console.log('errors', errs.slice(0, 4)); await b.close();
})();
