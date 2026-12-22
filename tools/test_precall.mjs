// Test af pre-call-siderne mod `wrangler dev --local` (PC_BASE -> tools/mock_pc.mjs). Kør: PW=<playwright-core/index.mjs> node tools/test_precall.mjs [base]
// Intet rigtigt rammes: Facebook spærres (men tælles), /api/lead, /api/t og /api/egen-musik besvares af testen.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
const { chromium } = await import(process.env.PW || 'playwright-core');
const base = process.argv[2] || 'http://localhost:8797', PC = process.env.PC || 'http://localhost:8899/pc/';
const TOK = 'test-booket-1234567890', SIDER = ['tak', 'resultater', 'inden-samtalen', 'samlet'];
let ok = 0, fejl = 0; const t = (n, v, x = '') => { v ? ok++ : fejl++; if (!v) console.log('FEJL', n, x); };
const sha = b => createHash('sha1').update(b).digest('hex');

// ── filer og byte-range ──
for (const s of [...SIDER, 'bekraeftet']) { const r = await fetch(`${base}/${s}`); const h = await r.text(); t(s + ' 200', r.status === 200); t(s + ' noindex', /noindex/.test(r.headers.get('x-robots-tag') || '') && /name="robots" content="noindex/.test(h)); t(s + ' intet preview', !/PLADSHOLDER|TJEK MED|Preview|pv-bar|edit\.js|nav\.js|200\.000|—|–/.test(h.replace(/<!--[\s\S]*?-->|<script>[\s\S]*?<\/script>|<style>[\s\S]*?<\/style>/g, ''))); }
t('cases skjult', !/id="cases"/.test(await (await fetch(base + '/resultater')).text()));
t('kundecases har ikke pladsholderens stiplede kant', !/\.r-case\{[^}]*dashed/.test(readFileSync('_site/precall/precall.css', 'utf8')));
const video = readdirSync('_site/media/precall').map(f => 'media/precall/' + f), web = readdirSync('_site/media/web').filter(f => f.endsWith('.mp4')).slice(0, 2).map(f => 'media/web/' + f);
t('6 videoer', video.length === 6);
for (const f of [...video, ...web]) {
  const b = readFileSync('_site/' + f), n = b.length; t(f + ' under 25 MB', statSync('_site/' + f).size <= 25 * 1048576);
  for (const [r, a, e] of [['0-1', 0, 1], ['0-', 0, n - 1], [`${n >> 1}-${(n >> 1) + 70000}`, n >> 1, Math.min(n - 1, (n >> 1) + 70000)], ['-500', n - 500, n - 1], [`${n - 10}-${n + 99}`, n - 10, n - 1]]) {
    const x = await fetch(`${base}/${f}`, { headers: { Range: 'bytes=' + r } }), d = Buffer.from(await x.arrayBuffer());
    t(`${f} range ${r}`, x.status === 206 && x.headers.get('content-range') === `bytes ${a}-${e}/${n}` && d.length === e - a + 1 && sha(d) === sha(b.subarray(a, e + 1)), `${x.status} ${x.headers.get('content-range')} ${d.length}`);
  }
  const o = await fetch(`${base}/${f}`, { headers: { Range: `bytes=${n}-` } }); t(f + ' 416', o.status === 416); await o.arrayBuffer();
  const h = await fetch(`${base}/${f}`); t(f + ' hel fil', h.status === 200 && sha(Buffer.from(await h.arrayBuffer())) === sha(b));
}
const par = await Promise.all(Array.from({ length: 12 }, (_, i) => fetch(`${base}/media/precall/tak-video.mp4`, { headers: { Range: `bytes=${i * 1e6}-${i * 1e6 + 9999}` } }).then(async r => r.status === 206 && (await r.arrayBuffer()).byteLength === 1e4)));
t('12 samtidige range-kald', par.every(Boolean));

// ── .ics ──
const s0 = Math.floor(Date.now() / 1000) + 86400 * 3, I = async q => { const r = await fetch(`${base}/api/samtale.ics?${q}`); return [r.status, await r.text(), r.headers.get('content-type')]; };
let [st, ics, ct] = await I('m=' + TOK); const flad = ics.replace(/\r\n /g, '');
t('ics med token', st === 200 && /text\/calendar/.test(ct) && /URL:https:\/\/meet\.google\.com\/abc-defg-hij\r/.test(flad) && /SUMMARY:Strategisamtale med Oscar\r/.test(flad) && ics.endsWith('END:VCALENDAR\r\n'));
const dt = k => { const m = flad.match(new RegExp(k + ':(\\d{4})(\\d\\d)(\\d\\d)T(\\d\\d)(\\d\\d)(\\d\\d)Z')); return Date.UTC(m[1], m[2] - 1, m[3], m[4], m[5], m[6]); };
t('ics varer 30 min', dt('DTEND') - dt('DTSTART') === 1800000); t('ics linjer højst 75 byte', ics.split('\r\n').every(l => Buffer.byteLength(l) <= 75));
[st, ics] = await I('s=' + s0); t('ics uden token', st === 200 && !/meet\.google\.com/.test(ics) && /LOCATION:Google Meet/.test(ics));
[st, ics] = await I(`s=${s0}&m=ukendt-token-1234567890`); t('ics ukendt token bruger s', st === 200 && !/meet\.google/.test(ics));
[st] = await I('s=abc'); t('ics ugyldig 404', st === 404); [st] = await I('s=1'); t('ics gammel 404', st === 404);
[st, ics] = await I('m=test-ond-12345678901234'); t('ics afviser ondt link', !/javascript/.test(ics));

// ── browser ──
const br = await chromium.launch({ channel: 'chrome' });
const side = async (u, o = {}) => {
  const mob = o.mob; const c = await br.newContext({ viewport: mob ? { width: 390, height: 844 } : { width: 1440, height: 900 }, isMobile: !!mob, hasTouch: !!mob, timezoneId: o.tz || 'Europe/Copenhagen', userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36' });
  const log = { fb: [], t: [], err: [], alert: 0 };
  await c.addInitScript(([p, ls]) => { window.FBM_PC = p; Object.defineProperty(navigator, 'webdriver', { get: () => false }); for (const k in ls) if (!localStorage.getItem(k)) localStorage.setItem(k, ls[k]); }, [PC, o.ls || {}]);
  await c.route(/facebook/, r => { log.fb.push(r.request().url()); return r.abort(); });
  await c.route(/\/api\/(t|lead|egen-musik)$/, r => { let b = {}; try { b = JSON.parse(r.request().postData()); } catch { } if (r.request().url().endsWith('/t')) log.t.push(b); return r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' }); });
  const p = await c.newPage(); p.on('pageerror', e => log.err.push(String(e))); p.on('dialog', d => { log.alert++; d.dismiss(); });
  await p.goto(base + u); await p.waitForLoadState('load'); await p.waitForTimeout(o.vent || 700); return { p, c, log };
};
const txt = (p, s) => p.locator(s).first().innerText(), synlig = (p, s) => p.locator(s).first().isVisible();

for (const s of SIDER) for (const mob of [0, 1]) for (const m of ['', '?m=' + TOK]) {
  const { p, c, log } = await side(`/${s}${m}`, { mob });
  t(`${s}${m} ${mob ? 390 : 1440} ingen JS-fejl`, !log.err.length, log.err[0]); t(`${s}${m} ingen vandret rul`, await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  t(`${s}${m} pixel`, (log.fb.length > 0) === (s === 'tak' && !m), log.fb.length); t(`${s}${m} track.js`, log.t.some(x => x.type === 'pageview' && x.path === '/' + s) === !m);
  const b = await p.evaluate(() => document.body.innerText); t(`${s}${m} ingen rå felter`, !/\{|\}|\[[A-ZÆØÅ]|undefined|NaN/.test(b));
  t(`${s}${m} tidspunkt`, m ? /kl\.\s14\.00/.test(b) && !/Tidspunktet står/.test(b) : /Tidspunktet står i din SMS og mail/.test(b) || s === 'tak');
  if (m) t(`${s} links beholder token`, await p.evaluate(k => [...document.querySelectorAll('a[href]')].filter(a => /^\/(tak|resultater|inden-samtalen|samlet)$/.test(a.pathname) && !a.getAttribute('href').startsWith('#') && a.origin === location.origin).every(a => a.search.includes(k)), TOK));
  await c.close();
}
const set = await (await fetch(PC.replace('/pc/', '/log'))).json(); t('set meldt for alle fire', ['tak', 'resultater', 'faq', 'samlet'].every(x => set.some(y => y.side === x && y.token === TOK)), JSON.stringify(set.slice(-3)));

{ const { p, c } = await side('/tak?m=' + TOK, { tz: 'America/New_York' }); t('dansk tid i udlandet', /kl\.\s14\.00/.test(await txt(p, '.when .t')));
  const g = await p.locator('[data-cal=google]').first().getAttribute('href'); t('google-link', /dates=\d{8}T130000Z\/\d{8}T133000Z/.test(g) && /abc-defg-hij/.test(g), g); t('ics-link', /samtale\.ics\?s=\d+&m=/.test(await p.locator('[data-cal=ics]').first().getAttribute('href')));
  t('mødelink', await p.locator('.when .meet').getAttribute('href') === 'https://meet.google.com/abc-defg-hij'); t('sms-eksempel', /Hej Mikkel, Oscar her/.test(await txt(p, '.bub.in'))); await c.close(); }
{ const { p, c } = await side('/tak'); t('uden token: ingen kalenderknapper', !(await synlig(p, '[data-cal=google]')) && !(await synlig(p, '[data-cal=ics]'))); t('uden token: generel tekst', /Tidspunktet står i din SMS og mail/.test(await txt(p, '.when .t'))); await c.close(); }
{ const { p, c } = await side('/tak?m=ukendt-token-1234567890'); t('ukendt token = generel tekst', /Tidspunktet står/.test(await txt(p, '.when .t'))); await c.close(); }
{ const iso = new Date((s0 - s0 % 3600) * 1000).toISOString(), { p, c } = await side(`/tak?first_name=Mads&start=${encodeURIComponent(iso)}&v=lp-180`); t('lige efter booking: tiden fra formen', /kl\./.test(await txt(p, '.when .t')) && /Hej Mads,/.test(await txt(p, '.bub.in')) && await synlig(p, '[data-cal=google]')); t('?v=lp-180', /180 dage/.test(await txt(p, '#tk-foot')));
  await p.goto(base + '/inden-samtalen'); t('180: svaret om 90 dage skjult', !(await synlig(p, '#de-90-dage'))); await p.goto(base + '/tak?v=lp-5jobs'); t('?v=lp-5jobs', /5 spillejobs/.test(await txt(p, '#tk-foot'))); await c.close(); }
{ const { p, c, log } = await side('/tak?first_name=%7B%7Bcontact.first_name%7D%7D&start=%7B%7Bx%7D%7D'); t('uudfyldte flettefelter', !(await p.evaluate(() => document.body.innerText)).includes('{{') && !log.err.length); await c.close(); }
{ const { p, c, log } = await side('/tak?m=test-ond-12345678901234'); t('ingen XSS', !log.alert && !(await p.locator('.bub img').count()) && !(await synlig(p, '.when .meet'))); await c.close(); }
for (const s of SIDER) { const { p, c } = await side(`/${s}?m=test-aflyst-1234567890`), b = await p.evaluate(() => document.body.innerText); t(s + ' aflyst', /Samtalen er aflyst/.test(b) && !/Du er booket|Svar JA|Bekræft min/.test(b)); await c.close(); }
{ const { p, c } = await side('/tak?m=test-bekraeftet-1234567890'); t('bekræftet: punkt 1 klaret, bjælken væk', await p.locator('#tick-1').isChecked() && !(await synlig(p, '#stick'))); await c.close(); }
{ const { p, c } = await side('/tak'); await p.locator('#tick-4').check(); await p.reload(); t('tjeklisten huskes', await p.locator('#tick-4').isChecked() && /1 af 4/.test(await txt(p, '#prog-t'))); await p.locator('#stick .btn').click(); await p.waitForTimeout(900); t('computer: bjælken ruller til punkt 1', await p.evaluate(() => Math.abs(document.querySelector('#punkt-1').getBoundingClientRect().top) < 60)); await c.close(); }
{ const { p, c } = await side('/resultater'); await p.locator('.topnav .btn').click(); t('computer: svar på telefonen', /på din telefon/.test(await txt(p, '#pcToast'))); const x = p.locator('.r-more').first(); await x.click(); t('Læs hele', await x.innerText() === 'Vis mindre'); await c.close(); }

// ── gennemgang 22/12: tid der er gået, gambling-linket, nye tider, lange navne, midnat ──
for (const s of SIDER) for (const mob of [0, 1]) { const { p, c, log } = await side(`/${s}?m=test-afholdt-1234567890`, { mob }), b = await p.evaluate(() => document.body.innerText);
  t(s + ' afholdt beder ikke om JA', !/Du er booket|er booket|Svar JA|svar(et)? (bare )?JA|Bekræft (min )?samtalen?|Vi ses på/i.test(b) && !log.err.length, b.slice(0, 300)); t(s + ' afholdt: teksten passer', s === 'tak' ? /Tiden for samtalen er gået/.test(b) : b.length > 600); await c.close(); }
{ const iso = new Date(Date.now() - 3 * 86400000).toISOString(), { p, c } = await side('/tak?first_name=Mads&start=' + encodeURIComponent(iso)); t('gammelt tak-link siger ikke booket', !/Du er booket/.test(await p.evaluate(() => document.body.innerText))); await c.close(); }
for (const mob of [0, 1]) { const { p, c } = await side(`/inden-samtalen?m=${TOK}#v02`, { mob }); t('#v02 åbner gambling-videoen ' + mob, /gambling/.test(await txt(p, '#modal-title')) && await synlig(p, '#modal video') && /v02-gambling/.test(await p.locator('#modal video source').getAttribute('src'))); await p.locator('.modal-close').click(); t('#v02 kan lukkes ' + mob, !(await synlig(p, '#modal'))); await c.close(); }
for (const s of SIDER) { const { p, c, log } = await side(`/${s}?m=test-langt-1234567890`, { mob: 1 }), b = await p.evaluate(() => document.body.innerText);
  t(s + ' langt navn: ingen vandret rul', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth) && !log.err.length); t(s + ' efter midnat dansk tid', /kl\.\s00\.30/.test(b)); if (s === 'tak') t('langt navn holder sig i mailboksen', await p.evaluate(() => { const e = document.querySelector('.snip'); return e.scrollWidth <= e.clientWidth; })); if (s === 'tak') t('navn med $& står ordret, datoen er den 16.', /Hej \$&Æøå/.test(b) && /d\.\s16\. januar/.test(b), b.slice(0, 900)); await c.close(); }
{ const y = new Date().getUTCFullYear() + 1; for (const [n, q, vil] of [['dag/måned', `start=05/01/${y} 14:00`, /d\.\s5\. januar kl\.\s14\.00/], ['am/pm', `start=Jan 5, ${y} 2:00 PM`, /d\.\s5\. januar kl\.\s14\.00/], ['dato og tid', `date=05-01-${y}&time=14:00`, /d\.\s5\. januar kl\.\s14\.00/], ['plus blev mellemrum', `start=${y}-01-05T14:00:00+01:00`, /d\.\s5\. januar kl\.\s14\.00/], ['vrøvl', 'start=i morgen', /Tidspunktet står/]]) { const { p, c } = await side('/tak?' + q); const w = await txt(p, '.when .t'); t('tid fra adressen: ' + n, vil.test(w), w); await c.close(); } }
{ const d = n => encodeURIComponent(new Date((s0 - s0 % 3600 + n * 86400) * 1000).toISOString()), { p, c } = await side('/tak?start=' + d(0)); await p.locator('#tick-1').check(); await p.reload(); t('samme tid: fluebenet huskes', await p.locator('#tick-1').isChecked()); await p.goto(base + '/tak?start=' + d(2)); t('ny tid: fluebenene starter forfra, bjælken er der', !(await p.locator('#tick-1').isChecked()) && await synlig(p, '#stick')); await c.close(); }
[st, ics] = await I(`s=${s0}&m=test-aflyst-1234567890`); t('ics: aflyst møde kommer ikke i kalenderen', st === 410 && !/VCALENDAR/.test(ics), st);

// ── videoer afspilles ──
const spiller = async (p, s) => { for (let i = 0; i < 40; i++) { if (await p.evaluate(q => { const v = document.querySelector(q); return !!v && v.currentTime > .4 && v.videoWidth > 0; }, s)) return true; await p.waitForTimeout(250); } return false; };
for (const mob of [0, 1]) {
  { const { p, c } = await side('/tak', { mob }); await p.evaluate(() => { const v = document.querySelector('video.ov'); v.muted = true; v.play(); }); t('tak-video spiller ' + mob, await spiller(p, 'video.ov')); await p.evaluate(() => { document.querySelector('video.ov').currentTime = 90; }); await p.waitForTimeout(1500); t('tak-video spoler ' + mob, await p.evaluate(() => document.querySelector('video.ov').currentTime > 90));
    await p.locator('.kv button').click(); t('Kevin (HLS) spiller ' + mob, await spiller(p, '.kv video')); t('kun én video ad gangen ' + mob, await p.evaluate(() => document.querySelector('video.ov').paused)); await c.close(); }
  { const { p, c } = await side('/inden-samtalen', { mob }); for (const v of ['v01', 'v02', 'v03', 'v04', 'v05']) { await p.locator(`.vcard[data-modal=${v}]`).click(); t(`${v} spiller ${mob}`, await spiller(p, '#modal video')); await p.keyboard.press('Escape'); t(v + ' lukker', !(await synlig(p, '#modal'))); } await c.close(); }
}

// ── ansøgningsformen på tak-siden (artist-filteret) ──
const S = o => ({ fbm_app_v1: JSON.stringify({ lid: '11111111-1111-4111-8111-111111111111', a: {}, name: 'Mikkel Test', email: 't@example.com', phone: '', q: 0, final: false, cSent: true, booked: { start: new Date(s0 * 1000).toISOString() }, ...o }) });
{ const { p, c } = await side('/tak', { ls: S({ final: true }) }); t('formen: komplet', /Din ansøgning er komplet/.test(await txt(p, '#fbmTak')) && await synlig(p, '.tk-hero')); await c.close(); }
for (const mob of [0, 1]) { const { p, c, log } = await side('/tak', { ls: S({}), mob }); t('formen: spørgsmålene mangler', await synlig(p, '#fbmTak .fo')); if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/tak-spoergsmaal-${mob ? 390 : 1440}.png` });
  await p.locator('#fbmTak .fo', { hasText: 'Kun mit eget materiale' }).click(); await p.waitForTimeout(500); await p.locator('#fbmTak .fo', { hasText: 'min egen musik' }).click(); await p.waitForTimeout(900);
  const b = await p.evaluate(() => document.body.innerText); t('kun egen musik: aflyst, siden siger ikke booket', /Vi har desværre aflyst mødet/.test(b) && !/Du er booket|er booket|Husk at svare/.test(b)); t('kun egen musik: ingen Schedule/Lead', !log.fb.some(u => /Schedule|Lead/.test(u)) && !log.err.length, log.err[0]);
  if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/tak-kun-egen-musik-${mob ? 390 : 1440}.png` }); await c.close(); }
{ const { p, c, log } = await side('/bekraeftet'); t('/bekraeftet uden pixel', !log.fb.length && !log.err.length && /Du er booket/.test(await p.evaluate(() => document.body.innerText))); await c.close(); }
await br.close(); console.log(`${ok} ok, ${fejl} fejl`); process.exit(fejl ? 1 : 0);
