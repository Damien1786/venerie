const { chromium } = require('playwright');
const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/';
// (v9.52) les à-coups : 240 s de chasse, chaque pas chronométré ; pour les pas de plus de 40 ms, les fonctions qui ont pris le temps (temps propre) et la mémoire libérée (gcMB)
(async () => {
  const b = await chromium.launch({ args: ['--enable-precise-memory-info','--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(JEU + (process.env.FILE || 'simulateur_venerie_pro.html'), { timeout: 240000 }); await p.waitForTimeout(200);
  await p.evaluate(() => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: pickMapFor('CHEVREUIL'), seed: 7, animal: 'CHEVREUIL', level: 'INTERMEDIAIRE', autostart: true })));
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 });
  await p.evaluate(() => startGame()); await p.waitForFunction(() => state.gameStarted, null, { timeout: 300000 });
  const r = await p.evaluate((SECS) => { state.isPaused = true;
    const names = Object.keys(window).filter(k => { try { return typeof window[k] === 'function' && !/^[A-Z]/.test(k) && window[k].toString().includes('{') && !['simStep','setTimeout','fetch','requestAnimationFrame'].includes(k) && window[k].toString().length < 400000 && !/native code/.test(window[k].toString()); } catch (e) { return false; } });
    const T = {}, ST = []; let wrapped = 0; const depth = { d: 0 };
    for (const k of names) { const f = window[k]; try { window[k] = function () { const t0 = performance.now(); const fr = { c: 0 }; ST.push(fr); try { return f.apply(this, arguments); } finally { ST.pop(); const d = performance.now() - t0; T[k] = (T[k] || 0) + d - fr.c; if (ST.length) ST[ST.length - 1].c += d; } }; wrapped++; } catch (e) {} }
    const long = []; let ms = 0, n = 0, mx = 0;
    for (let i = 0; i < 30 * SECS; i++) { if (isMounted()) state.autoRide = true; for (const k in T) T[k] = 0; const h0 = performance.memory.usedJSHeapSize; const t0 = performance.now(); simStep(1 / 30); if (i % 2 == 0) streamWorld(false); const d = performance.now() - t0;
      if (i > 30 * 20) { ms += d; n++; mx = Math.max(mx, d); }
      if (d > 40) long.push({ gcMB: Math.round((h0 - performance.memory.usedJSHeapSize) / 1e6), heapMB: Math.round(h0 / 1e6), i, t: Math.round(i / 30), d: Math.round(d), top: Object.entries(T).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, v]) => k + ':' + Math.round(v)).join(' ') }); }
    return { wrapped, simMs: +(ms / n).toFixed(2), simMax: Math.round(mx), nLong: long.length, long: long.slice(0, 60) }; }, +(process.env.SECS || 240));
  console.log(JSON.stringify(r, null, 1)); console.log(errs.slice(0, 3)); await b.close();
})();
