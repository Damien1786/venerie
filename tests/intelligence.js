// (v9.82) L'intelligence de chasse : la voie que l'animal se trace dans le pays, avec et sans (NO_IQ).
// Pour chaque espèce, sur sa carte (ou MAP=…), depuis 40 départs tirés toujours les mêmes, on trace sa voie de fuite (rebuildPathFrom, ~600 m),
// animal frais puis sur ses fins, et on mesure le pays qu'elle emprunte (un point tous les 5 m) :
//   couvert (bois, fourré, ronces), tenue de la voie au sol, chiens gênés (sa vitesse sur ce sol / celle des chiens), montée / descente (pente sur 10 m > 3 %),
//   dénivelé moyen par rapport au départ (m : + il est monté, − il est descendu), hors de vue par le relief depuis 35 m en arrière (là où sont les chiens), le long d'une haie, clôtures passées au km, plaine rase.
// Usage : node tests/intelligence.js [ESPÈCE ...]   (par défaut les sept) ; SEED=n pour le pays (défaut 4242)
const { chromium } = require('playwright');
const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/';
const SPS = process.argv.slice(2).length ? process.argv.slice(2) : ['LIEVRE', 'LAPIN', 'RENARD', 'CHEVREUIL', 'SANGLIER', 'CERF', 'LOUP'];
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const sp of SPS) {
    const page = await browser.newPage({ viewport: { width: 640, height: 400 } });
    const errors = []; page.on('pageerror', e => errors.push(e.message));
    await page.goto(JEU + (process.env.FILE || 'simulateur_venerie_pro.html')); await page.waitForTimeout(200);
    await page.evaluate(([a, M, SD]) => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: M || ({ LIEVRE: 'PLAINE_VALLONS', LAPIN: 'BOCAGE', RENARD: 'BOCAGE', CHEVREUIL: 'VIGNOBLE', SANGLIER: 'VALLEE_MARAIS', CERF: 'FORET_DOMANIALE', LOUP: 'PLATEAU' }[a] || pickMapFor(a)), seed: SD, animal: a, level: 'INTERMEDIAIRE', hareMount: 'PIED', autostart: true })), [sp, process.env.MAP, +(process.env.SEED || 4242)]);
    await page.reload({ timeout: 240000 }); await page.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 180000 });
    await page.evaluate(() => { window.NO_FILM = true; startGame(); });
    await page.waitForFunction(() => state.gameStarted && state.profile, null, { timeout: 300000 }).catch(() => {});
    const res = await page.evaluate(() => {
      if (!state.gameStarted) return null;
      const pf = state.profile, keep = { hl: state.hasLaunched, en: state.enduAnim, parti: state.parti, ronde: state.ronde, home: state.home, mc: mainCurve, pg: pathGen, co: state.curveOffset, ru: pf.ruse };
      state.parti = null; state.ronde = null; state.hasLaunched = true; pf.ruse = 1.1;   // un animal ordinairement rusé, le même pour tous
      const IR = { LAPIN: 1.05, RENARD: 0.95, SANGLIER: 1.0 }, aK = t => t.water ? 0.6 : (t.cover >= 0.5 && IR[selectedAnimal] ? Math.max(t.anim, IR[selectedAnimal]) : t.anim);
      const out = {}, Lm = CONFIG.pathLimit * 0.75;
      for (const tired of [false, true]) for (const off of [true, false]) {
        window.NO_IQ = off; state.enduAnim = tired ? 25 : 80;
        let seed = 98765; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
        const A = { n: 0, dz: 0, cov: 0, fac: 0, hnd: 0, up: 0, dn: 0, crt: 0, haie: 0, clo: 0, opn: 0, km: 0 };
        for (let i = 0, ok = 0; i < 400 && ok < 40; i++) {
          const x = (rnd() * 2 - 1) * Lm, z = (rnd() * 2 - 1) * Lm, an = rnd() * 6.283;
          if (getTerrainData(x, z).water || isBlocked(x, z, 1.5)) continue; ok++;
          state.home = { x, z }; rebuildPathFrom(x, z, new THREE.Vector3(Math.cos(an), 0, Math.sin(an)));
          const len = mainCurve.getLength(), P = mainCurve.getSpacedPoints(Math.max(10, Math.floor(len / 5)));
          A.km += len / 1000; const h0 = groundHeight(x, z);
          for (let k = 7; k < P.length; k++) { const p = P[k], t = getTerrainData(p.x, p.z), cv = Math.max(woodDensity(p.x, p.z), t.cover || 0);
            A.n++; A.dz += groundHeight(p.x, p.z) - h0; A.cov += cv; A.fac += Math.min(1, t.factor); A.hnd += aK(t) / (t.hound || 1);
            const g = (groundHeight(p.x, p.z) - groundHeight(P[k - 2].x, P[k - 2].z)) / Math.max(1, Math.hypot(p.x - P[k - 2].x, p.z - P[k - 2].z)); if (g > 0.03) A.up++; else if (g < -0.03) A.dn++;
            if (!lineOfSight(P[k - 7], p)) A.crt++;
            const ux = p.x - P[k - 1].x, uz = p.z - P[k - 1].z, ul = Math.hypot(ux, uz) || 1;
            if ([0, 4, -4].some(o => getTerrainData(p.x - uz / ul * o, p.z + ux / ul * o).key === 'HAIE')) A.haie++;
            if (fenceBetween(P[k - 1].x, P[k - 1].z, p.x, p.z)) A.clo++;
            if (t.open && cv < 0.2) A.opn++; }
        }
        const n = Math.max(1, A.n), pc = v => Math.round(100 * v / n);
        out[(tired ? 'fins ' : 'frais ') + (off ? 'sans' : 'AVEC')] = { couvert: +(A.cov / n).toFixed(2), voie: +(A.fac / n).toFixed(2), chiensGenes: +(A.hnd / n).toFixed(3), monte: pc(A.up), descend: pc(A.dn), horsVue: pc(A.crt), haie: pc(A.haie), cloturesKm: +(A.clo / Math.max(0.1, A.km)).toFixed(1), plaine: pc(A.opn), deniv: +(A.dz / n).toFixed(1) };
      }
      window.NO_IQ = false; Object.assign(state, { hasLaunched: keep.hl, enduAnim: keep.en, parti: keep.parti, ronde: keep.ronde, home: keep.home, curveOffset: keep.co }); mainCurve = keep.mc; pathGen = keep.pg; pf.ruse = keep.ru;
      return { carte: MAP_KEY, out };
    });
    if (!res) { console.log(`${sp} : la chasse n'a pas démarré`); await page.close(); continue; }
    console.log(`== ${sp} (${res.carte})`);
    for (const k in res.out) console.log(`   ${k.padEnd(10)} ${Object.entries(res.out[k]).map(([a, b]) => `${a} ${b}`).join(' · ')}`);
    if (errors.length) console.log('   ERREURS: ' + errors.slice(0, 3).join(' ; '));
    await page.close();
  }
  await browser.close();
})();
