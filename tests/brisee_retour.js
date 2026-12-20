// (v9.94) Au bois, on revient sur sa brisée : on brise une voie, on s'éloigne (on fait le tour de l'enceinte), on revient ; la loupe
// rouvre sur la même brisée avec le premier jugement, l'état de l'enceinte (il y est / il a vidé) ; on la corrige (même brisée, nouveau
// jugement, pas de doublon), puis on la relève (elle disparaît du rapport et du bois). Capture : captures/brisee_retour.png
// Usage : node tests/brisee_retour.js   (FILE=autre.html, ANIMAL=CERF)
const { chromium } = require('playwright'); const path = require('path');
const JEU = 'file://' + path.resolve(__dirname, '..') + '/', FILE = process.env.FILE || 'simulateur_venerie_pro.html', ANIMAL = process.env.ANIMAL || 'SANGLIER';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const ko = [];
  const p = await b.newPage({ viewport: { width: 1000, height: 640 } }); const errs = []; p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1]));
  await p.goto(JEU + FILE, { timeout: 240000 });
  await p.evaluate((A) => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: pickMapFor(A), seed: 12, animal: A, level: 'DEBUTANT', hareMount: 'PIED', autostart: true })), ANIMAL);
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 });
  await p.evaluate(() => { window.NO_FILM = true; startBois('MOI', Object.keys(SECTORS)[0]); });
  await p.waitForFunction(() => state.phase === 'BOIS', null, { timeout: 300000 });
  const r = await p.evaluate(() => {
    const o = { etapes: [] }, put = (x, z) => { camera.position.set(x, groundHeight(x, z) + CONFIG.foot.eye, z); limier.mesh.position.set(x + 1, groundHeight(x, z), z); limier.alert = null; };
    // une voie de l'animal (pas un riot) où le pied marque
    let at = null; for (const c of BOIS.cands) { if (c.riot) continue; for (let i = 3; i < c.pts.length - 3 && !at; i += 2) if (printVis(c.pts[i].x, c.pts[i].z) > 0.3) at = { c, i, x: c.pts[i].x, z: c.pts[i].z }; if (at) break; }
    if (!at) return { err: 'pas de voie lisible' };
    put(at.x, at.z); openLoupe(); if (!state.loupe) return { err: 'la loupe ne s\'ouvre pas sur la voie' };
    const sel = document.getElementById('loupe-cls'), k1 = sel.options[0].value; sel.value = k1; document.getElementById('loupe-conf').value = '60';
    loupeBrisee(false); const R0 = BOIS.reports.filter(q => q.who === 'vous'); o.apres1 = R0.length; const rep = R0[0]; o.nom1 = rep && rep.name;
    o.marque = !!(rep && rep.mark && rep.mark.parent);
    // on s'éloigne : on fait le tour, puis on fait l'enceinte depuis la brisée
    put(at.x + 300, at.z + 300); put(rep.at.x + 3, rep.at.z + 2); boisEnceinte(); o.sure = rep.sure;
    // on revient sur la brisée : la loupe rouvre en « retour », avec le premier jugement
    put(rep.at.x + 2, rep.at.z - 1); openLoupe(); const L = state.loupe; o.retour = !!(L && L.rev === rep);
    o.prerempli = document.getElementById('loupe-cls').value === k1 && document.getElementById('loupe-conf').value === '60';
    o.enceinteDite = /Enceinte faite/.test(document.getElementById('loupe-desc').innerHTML);
    o.boutons = document.getElementById('loupe-btns').textContent.replace(/\s+/g, ' ').trim();
    // on corrige : une autre classe, plus sûr
    const sel2 = document.getElementById('loupe-cls'), k2 = sel2.options[Math.min(1, sel2.options.length - 2)].value; sel2.value = k2; document.getElementById('loupe-conf').value = '90';
    loupeBrisee(false); const R1 = BOIS.reports.filter(q => q.who === 'vous'); o.apres2 = R1.length; o.conf2 = R1[0] && R1[0].conf; o.nom2 = R1[0] && R1[0].name; o.sureGardee = R1[0] && R1[0].sure === o.sure; o.corrigee = R1[0] && R1[0].corrigee;
    // on la relève
    put(rep.at.x - 1, rep.at.z + 1); openLoupe(); loupeBrisee(false, true); o.apres3 = BOIS.reports.filter(q => q.who === 'vous').length; o.marqueOtee = !rep.mark.parent;
    o.loupeFermee = !state.loupe;
    return o; });
  console.log(JSON.stringify(r));
  if (!r.err) { await p.evaluate(() => { const c = BOIS.cands.find(q => !q.riot); let i = 3; while (i < c.pts.length - 3 && printVis(c.pts[i].x, c.pts[i].z) < 0.3) i++; const x = c.pts[i].x, z = c.pts[i].z; camera.position.set(x, groundHeight(x, z) + CONFIG.foot.eye, z); limier.alert = null;
      openLoupe(); if (state.loupe) { loupeBrisee(false); boisEnceinte(); openLoupe(); } });   // (la loupe rouverte sur la brisée, pour la planche)
    await p.waitForTimeout(300); await p.screenshot({ path: path.resolve(__dirname, '..', 'captures', 'brisee_retour.png') }); }
  if (r.err) ko.push(r.err);
  else {
    if (r.apres1 !== 1 || !r.marque) ko.push('la brisée n\'est pas faite (ou sans branche posée)');
    if (typeof r.sure !== 'boolean') ko.push('l\'enceinte n\'a rien dit (il y est / il a vidé)');
    if (!r.retour) ko.push('en revenant sur la brisée, la loupe ne la reprend pas');
    if (!r.prerempli) ko.push('le premier jugement n\'est pas repris dans le formulaire');
    if (!r.enceinteDite) ko.push('la loupe ne rappelle pas le résultat de l\'enceinte');
    if (!/CORRIGER/.test(r.boutons) || !/Relever/.test(r.boutons)) ko.push('pas de bouton pour corriger ou relever : ' + r.boutons);
    if (r.apres2 !== 1 || r.conf2 !== 90 || !r.corrigee || !r.sureGardee) ko.push('la correction n\'a pas mis à jour la même brisée (ou a perdu l\'enceinte)');
    if (r.apres3 !== 0 || !r.marqueOtee) ko.push('la brisée relevée reste au rapport ou au bois');
  }
  console.log('erreurs', JSON.stringify(errs.slice(0, 3))); if (errs.length) ko.push('erreurs de page');
  console.log(ko.length ? 'KO : ' + ko.join(' ; ') : 'OK'); await b.close(); process.exit(ko.length ? 1 : 0);
})();
