// Skærmbilleder af pre-call-siderne: node tools/shoot_precall.mjs <base-url> <ud-mappe> [filter]
// Kræver playwright-core (PW=<sti til playwright-core/index.mjs>), Chrome, `wrangler dev --local` og tools/mock_pc.mjs. Facebook spærres.
const { chromium } = await import(process.env.PW || 'playwright-core');
const base = process.argv[2] || 'http://localhost:8797', out = process.argv[3], filter = process.argv[4] || '';
const PC = process.env.PC || 'http://localhost:8899/pc/', m = '?m=test-booket-1234567890';
const S = [['tak', '/tak' + m], ['tak-uden-token', '/tak'], ['tak-bekraeftet', '/tak?m=test-bekraeftet-1234567890'], ['tak-aflyst', '/tak?m=test-aflyst-1234567890'],
  ['tak-selvaflyst', '/tak?m=test-selvaflyst-1234567890'], ['tak-afholdt', '/tak?m=test-afholdt-1234567890'], ['resultater-afholdt', '/resultater?m=test-afholdt-1234567890'], ['samlet-afholdt', '/samlet?m=test-afholdt-1234567890'], ['inden-samtalen-v02', '/inden-samtalen' + m + '#v02'], ['tak-langt', '/tak?m=test-langt-1234567890'], ['resultater', '/resultater' + m], ['inden-samtalen', '/inden-samtalen' + m], ['inden-samtalen-uden-token', '/inden-samtalen'], ['samlet', '/samlet' + m]].filter(x => x[0].includes(filter));
const b = await chromium.launch({ channel: 'chrome' });
for (const w of [390, 1440]) for (const [n, u] of S) {
  const c = await b.newContext({ viewport: { width: w, height: w === 390 ? 844 : 900 }, isMobile: w === 390, hasTouch: w === 390, deviceScaleFactor: w === 390 ? 2 : 1, locale: 'da-DK', reducedMotion: 'reduce' });
  await c.route(/facebook\.(com|net)|facebook/, r => r.abort()); await c.addInitScript(p => { window.FBM_PC = p; }, PC);
  const p = await c.newPage(); await p.goto(base + u, { waitUntil: 'networkidle' }).catch(() => {}); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(500);
  await p.screenshot({ path: `${out}/${n}-${w}-top.png` });
  const h = await p.evaluate(() => { document.querySelectorAll('.stick,.r-sticky').forEach(e => e.style.display = 'none'); document.querySelectorAll('img').forEach(i => { i.loading = 'eager'; }); return [document.documentElement.scrollWidth - innerWidth, document.documentElement.scrollHeight]; });
  await p.waitForTimeout(400); await p.screenshot({ path: `${out}/${n}-${w}.png`, fullPage: true });
  console.log(n, w, 'overflow', h[0], 'højde', h[1]); await c.close();
}
await b.close();
