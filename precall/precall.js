/* Pre-call-siderne (/tak, /resultater, /inden-samtalen, /samlet). Bygges ind af gen_precall.py.
   ?m=<token> = personligt link fra SMS og mail: tid, fornavn og mødelink hentes fra platformen (GET <pc>/<token>), og vi melder
   tilbage, hvilken side der er set (POST <pc>/<token>/set). Uden token vises den generelle tekst, der allerede står i html'en.
   Lige efter bookingen sender formen ?first_name=&start= med (fbm-form.js), så kender siden også tiden dér. */
(function () {
  'use strict';
  var PC = window.FBM_PC || 'https://client.fuldtbooketmusiker.dk/pc/';
  var SIDE = document.documentElement.getAttribute('data-side') || '';
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var q = new URLSearchParams(location.search);
  var token = /^[\w-]{16,200}$/.test(q.get('m') || '') ? q.get('m') : '';
  var store = function (k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { } return null; };
  var MEET = /^https:\/\/meet\.google\.com\/[a-z0-9-]+(\?[\w=&-]*)?$/i;
  var TITEL = 'Strategisamtale med Oscar';

  // ── personlige oplysninger ──
  var D = { navn: '', start: 0, min: 30, meet: '', bekr: false, aflyst: false, flyt: false, holdt: false };
  var fmt = function (o) { return new Intl.DateTimeFormat('da-DK', Object.assign({ timeZone: 'Europe/Copenhagen' }, o)); };
  var felter = function () {
    var d = new Date(D.start), dag = fmt({ weekday: 'long' }).format(d);
    return {
      dag: dag, Dag: dag.charAt(0).toUpperCase() + dag.slice(1), dato: fmt({ day: 'numeric', month: 'long' }).format(d),
      tid: fmt({ hour: '2-digit', minute: '2-digit', hour12: false }).format(d).replace(':', '.'),
      link: D.meet ? D.meet.replace(/^https:\/\//, '') : 'meet.google.com/ ...'
    };
  };
  var vis = function () {
    var forbi = !D.aflyst && (D.holdt || (!!D.start && D.start + D.min * 60000 < Date.now())), ok = !D.aflyst && !forbi;
    var har = { tid: !!D.start && ok, meet: !!D.meet && ok, bekr: D.bekr, aflyst: D.aflyst, flyt: D.flyt, forbi: forbi };
    har.cal = har.tid;
    $$('[data-har]').forEach(function (e) { e.hidden = !har[e.getAttribute('data-har')]; });
    $$('[data-uden]').forEach(function (e) { e.hidden = e.getAttribute('data-uden').split(' ').some(function (k) { return har[k]; }); });
    document.body.classList.toggle('er-aflyst', D.aflyst || (forbi && SIDE === 'tak'));
    if (!har.tid) return;
    var f = felter();
    $$('[data-t]').forEach(function (e) {
      e.textContent = e.getAttribute('data-t').replace(/\\n/g, '\n').replace(/\{( ?\w+)\}/g, function (_, k) { return k === ' navn' ? (D.navn ? ' ' + D.navn : '') : f[k] || ''; }).replace(/\b(d\.|kl\.) (?=\d)/g, '$1\u00a0');   // 'kl. 14.00' brydes aldrig over to linjer
    });
    $$('[data-meet]').forEach(function (a) { if (D.meet) { a.href = D.meet; if (a.hasAttribute('data-meettekst')) a.textContent = f.link; } });
    var z = function (ms) { return new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, ''); };
    var tekst = (D.meet ? 'Mødelink: ' + D.meet : 'Linket til Google Meet står i din SMS og mail.') + '\n\nSid gerne ved en computer, så kan Oscar vise dig det hele på skærmen.';
    var g = 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(TITEL) + '&dates=' + z(D.start) + '/' + z(D.start + D.min * 60000) +
      '&details=' + encodeURIComponent(tekst) + '&location=' + encodeURIComponent(D.meet || 'Google Meet');
    // .ics kommer fra serveren: iPhone åbner den direkte i Kalender (data:-filer virker ikke i alle browsere)
    var i = '/api/samtale.ics?s=' + Math.round(D.start / 1000) + (token ? '&m=' + token : '');
    $$('[data-cal=google]').forEach(function (a) { a.href = g; });
    $$('[data-cal=ics]').forEach(function (a) { a.href = i; });
  };

  // links mellem siderne beholder det personlige token
  if (token) $$('a[href^="/"]').forEach(function (a) {
    var u = new URL(a.getAttribute('href'), location.origin);
    if (!/^\/(tak|resultater|inden-samtalen|samlet)$/.test(u.pathname)) return;
    u.searchParams.set('m', token); a.href = u.pathname + u.search + u.hash;
  });

  var synlig = function (f) {
    var g = function () { if (document.visibilityState !== 'visible') return; document.removeEventListener('visibilitychange', g); f(); };
    document.addEventListener('visibilitychange', g); g();
  };
  var set = function (side) {
    try { return fetch(PC + token + '/set', { method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ side: side }), keepalive: true }).then(function (r) { return r.ok; }, function () { return false; }); } catch (e) { return Promise.resolve(false); }
  };
  // lige efter bookingen har /tak intet token. Browseren husker mødets starttid (intet andet), og næste gang en side åbnes med det
  // personlige link til netop det møde, meldes /tak som set. Passer tiden ikke, sker der ingenting
  var SET_TAK = 'fbm-tak-set-v1';

  if (token) {
    fetch(PC + token, { credentials: 'omit', referrerPolicy: 'no-referrer' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (x) {
      if (!x) return;
      var s = Number(x.start) || 0, st = String(x.status || '');
      D.start = s > 1e12 ? s : s * 1000; D.min = Number(x.min) > 0 ? Number(x.min) : 30;
      D.navn = String(x.fornavn || '').trim().slice(0, 40); D.meet = MEET.test(x.meet || '') ? x.meet : '';
      D.aflyst = /aflys|cancel/i.test(st); D.holdt = /afholdt/i.test(st);
      D.flyt = D.aflyst && x.flyt === true;   // leadet aflyste selv og må vælge en ny tid (platformen afgør det)
      if (D.flyt) $$('[data-flyt]').forEach(function (a) { a.href = PC + token + '/flyt'; });
      D.bekr = !D.aflyst && /bekr|confirm/i.test(st);
      vis(); tjek(); document.documentElement.setAttribute('data-pc', 'ok');
      if (D.start && store(SET_TAK) === String(D.start)) (SIDE === 'tak' ? Promise.resolve(true) : set('tak')).then(function (ok) { if (ok) try { localStorage.removeItem(SET_TAK); } catch (e) { } });
    }).catch(function () { });
    // "set" meldes først, når siden faktisk er synlig (ikke ved forhåndsindlæsning)
    synlig(function () { set(SIDE); });
  } else {
    // GHL sender nogle gange flettefelter uudfyldt ({{contact.first_name}}): behandl dem som tomme
    var qv = function (k) { var v = (q.get(k) || '').trim(); return /\{\{|\}\}/.test(v) ? '' : v; };
    // ISO fra vores form, eller det GHL ellers sender: "29/09/2026 14:00" (dag først), "Sep 29, 2026 2:00 PM", dato og tid hver for sig,
    // og et "+01:00", hvor plusset er blevet til et mellemrum
    var hvornaar = function (s) {
      s = s.replace(/ (\d\d:?\d\d)$/, function (m, z) { return /T\d\d:\d\d/.test(s) ? '+' + z : m; });
      var m = /^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})(?:[ T,]+(\d{1,2})[:.](\d{2})\s*(am|pm)?)?$/i.exec(s);
      if (!m) return Date.parse(s);
      return new Date(+m[3], m[2] - 1, +m[1], m[6] ? m[4] % 12 + (/pm/i.test(m[6]) ? 12 : 0) : +(m[4] || 0), +(m[5] || 0)).getTime();
    };
    var t = hvornaar(qv('start') || qv('appointment_start') || qv('start_time') || (qv('date') && qv('time') ? qv('date') + ' ' + qv('time') : ''));
    if (!isNaN(t) && Math.abs(t - Date.now()) < 400 * 86400000) D.start = t;
    if (SIDE === 'tak' && D.start > Date.now()) synlig(function () { store(SET_TAK, String(D.start)); });
    D.navn = (qv('first_name') || qv('name')).split(/\s+/)[0].slice(0, 40);
  }

  // ── svar JA: på telefonen åbnes en SMS med JA; på computeren peger vi på telefonen ──
  var computer = window.matchMedia && matchMedia('(hover:hover) and (pointer:fine)').matches, toastT = 0;
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-sms]');
    if (!a || !computer) return;
    e.preventDefault();
    var m = a.getAttribute('data-desk') && $(a.getAttribute('data-desk'));
    if (m) {
      m.scrollIntoView({ behavior: rolig() ? 'auto' : 'smooth', block: 'start' });
      m.classList.remove('flash'); void m.offsetWidth; m.classList.add('flash');
      return;
    }
    var o = $('#pcToast'); if (!o) { o = document.createElement('div'); o.id = 'pcToast'; o.className = 'pc-toast'; o.setAttribute('role', 'status'); document.body.appendChild(o); }
    o.textContent = "Svar JA på SMS'en på din telefon. Den kommer fra 52 51 68 37."; void o.offsetWidth; o.classList.add('on');
    clearTimeout(toastT); toastT = setTimeout(function () { o.classList.remove('on'); }, 6000);
  });
  var rolig = function () { return !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); };

  // ── tjeklisten på /tak (gemmes på enheden) ──
  var KEY = 'fbm-tak-tjekliste-v1', ticks = $$('.tick'), state = {};
  try { state = JSON.parse(store(KEY) || '{}') || {}; } catch (e) { state = {}; }
  function tjek() {
    if (!ticks.length) return;
    // en ny tid = en ny SMS at svare på: fluebenene fra den gamle booking gælder ikke
    if (D.start && state.t !== D.start) { if (state.t) state = {}; state.t = D.start; store(KEY, JSON.stringify(state)); }
    var n = 0;
    ticks.forEach(function (c) {
      var i = c.getAttribute('data-i'), on = !!state[i] || (i === '1' && D.bekr);
      c.checked = on; if (on) n++;
      $('#punkt-' + i).classList.toggle('done', on);
      $('[data-state="' + i + '"]').textContent = on ? 'Klaret' : 'Markér som klaret';
    });
    $('#prog-t').textContent = n === ticks.length ? 'Alle ' + n + ' klaret. Vi ses på samtalen.' : n + ' af ' + ticks.length + ' klaret';
    $('#prog-b').style.width = (n / ticks.length * 100) + '%';
    $('#stick').classList.toggle('hide', !!state['1'] || D.bekr);
  }
  ticks.forEach(function (c) { c.addEventListener('change', function () { state[c.getAttribute('data-i')] = c.checked; store(KEY, JSON.stringify(state)); tjek(); }); });

  // valgte leadet "kun egen musik" (fbm-form.js), er mødet aflyst: så må siden ikke sige, at det er booket
  var form = $('#fbmTak');
  if (form && window.MutationObserver) {
    var se = function () { var af = !!$('.fcancel', form) && !form.hidden; document.body.classList.toggle('kun-egen', af && !token); if (af && token) form.hidden = true; };
    new MutationObserver(se).observe(form, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] }); se();
  }

  // ── Kevins interview: HLS, indlæses først ved klik (samme kilde og hls.js som forsiden) ──
  // hls.js hentes først, når nogen trykker afspil (Safari og iPhone kan selv)
  var hlsKlar = null, hentHls = function () {
    return hlsKlar || (hlsKlar = new Promise(function (ok, nej) {
      var s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/hls.js@1.7.3/dist/hls.min.js'; s.integrity = 'sha384-cciJ0zi8d1uMKC2zJd7jvPY4HQt7W4ByUI/FlMkltvBi31aW61rcpVBhpmW8/NwX'; s.crossOrigin = 'anonymous';
      s.onload = function () { ok(window.Hls); }; s.onerror = function () { hlsKlar = null; nej(); }; document.head.appendChild(s);
    }));
  };
  // Oscars videoer i 4K: streamen vælger selv 4K, 1080p eller 720p efter forbindelsen. Fejler den, spiller mp4'en (1080p) videre fra samme sted
  var spil4k = function (v) {
    var src = v.getAttribute('data-4k'), h = null, spil = function () { var p = v.play(); if (p && p.catch) p.catch(function (e) { if (e && e.name === 'NotAllowedError' && v._nej) v._nej(); }); };
    if (!src) return spil();
    v.removeAttribute('data-4k');
    var mp4 = $('source', v), mp4src = mp4 && mp4.getAttribute('src');
    var tilbage = function () { if (!mp4src) return; var t = v.currentTime || 0; if (h) { h.destroy(); h = null; } v.src = mp4src; v.load(); if (t) v.addEventListener('loadedmetadata', function () { v.currentTime = t; }, { once: true }); spil(); mp4src = ''; };
    if (v.canPlayType('application/vnd.apple.mpegurl')) { v.src = src; v.addEventListener('error', tilbage, { once: true }); return spil(); }
    hentHls().then(function (Hls) {
      if (!v.isConnected) return; if (!Hls || !Hls.isSupported()) return tilbage();
      h = new Hls({ abrEwmaDefaultEstimate: 9e6, maxBufferLength: 20 }); v._hls = h;
      h.on(Hls.Events.MANIFEST_PARSED, spil); h.on(Hls.Events.ERROR, function (_, d) { if (d && d.fatal) tilbage(); });
      h.loadSource(src); h.attachMedia(v);
    }, tilbage);
  };

  // den store gule knap (Oscars video øverst og i videovinduet) starter videoen; så snart den spiller, overtager videoens egne knapper.
  // Siger browseren nej til at starte (videoen er åbnet fra et link i en mail, ikke med et tryk), står knappen der stadig
  var storKnap = function (box) {
    var v = $('video', box), b = $('.h-play', box); if (!v || !b) return null;
    v.controls = false;
    var frem = function () { box.classList.add('spiller'); v.controls = true; };
    v._nej = function () { box.classList.remove('spiller'); v.controls = false; };
    b.addEventListener('click', function () { frem(); v.focus(); spil4k(v); });
    v.addEventListener('click', function () { if (!v.controls) b.click(); });
    v.addEventListener('playing', frem);
    return frem;
  };
  $$('.h-video').forEach(storKnap);

  // telefon: bjælken på /tak må ikke dække afspilknappen. Den kommer, når man har rullet knappen fri af den, eller videoen er startet
  var stick = $('#stick'), hv = $('.tk-video');
  if (stick && hv) {
    var hp = $('.h-play', hv), startet = false, venter = function () {
      stick.classList.toggle('vent', !startet && !(window.scrollY > 40 && hp.getBoundingClientRect().bottom <= window.innerHeight - stick.offsetHeight - 8));
    };
    $('video', hv).addEventListener('playing', function () { startet = true; venter(); });
    window.addEventListener('scroll', venter, { passive: true }); window.addEventListener('resize', venter); venter();
  }

  $$('[data-hls]').forEach(function (box) {
    var b = $('button', box), src = box.getAttribute('data-hls');
    b.addEventListener('click', function () {
      if ($('video', box)) return;
      var v = document.createElement('video'), h = null; v.controls = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.preload = 'auto'; v.poster = $('img', box).getAttribute('src');
      v.setAttribute('aria-label', 'Interview med Kevin');
      var spil = function () { var p = v.play(); if (p && p.catch) p.catch(function () { }); };
      var fejl = function () { var res = box.getAttribute('data-reserve'); if (h) { h.destroy(); h = null; } if (res) { box.removeAttribute('data-reserve'); src = res; start(); return; } v.remove(); b.hidden = false; var s = $('.kv-fejl', box); if (s) s.hidden = false; };
      box.appendChild(v); b.hidden = true; v.focus();
      var start = function () {   // først 4K-streamen, så den gamle i 1080p, og først derefter en fejlbesked
        if (v.canPlayType('application/vnd.apple.mpegurl')) { v.addEventListener('error', fejl, { once: true }); v.src = src; spil(); return; }
        hentHls().then(function (Hls) {
          h = new Hls({ abrEwmaDefaultEstimate: 9e6, maxBufferLength: 20 }); h.on(Hls.Events.MANIFEST_PARSED, spil);
          h.on(Hls.Events.ERROR, function (_, d) { if (d && d.fatal) fejl(); }); h.loadSource(src); h.attachMedia(v);
        }).catch(fejl);
      };
      start();
    });
  });

  // kun én video ad gangen
  document.addEventListener('play', function (e) { $$('video').forEach(function (v) { if (v !== e.target) v.pause(); }); }, true);

  // ── videokort: afspiller i et vindue ──
  var modal = $('#modal'), ind = $('#modal-content'), sidst = null;
  if (modal) {
    var luk = function () { modal.classList.remove('open'); modal.hidden = true; var gl = $('video', ind); if (gl && gl._hls) gl._hls.destroy(); ind.innerHTML = ''; document.body.style.overflow = ''; if (sidst && sidst.focus) sidst.focus(); };
    document.addEventListener('click', function (e) {
      var b = e.target.closest('[data-modal]');
      if (b) {
        var t = document.getElementById('m-' + b.getAttribute('data-modal')); if (!t) return;
        $$('video').forEach(function (v) { v.pause(); });
        sidst = b; ind.innerHTML = ''; ind.appendChild(t.content.cloneNode(true)); modal.hidden = false; modal.classList.add('open'); document.body.style.overflow = 'hidden';
        $('.modal-close', modal).focus(); var v = $('video', ind), frem = storKnap($('.h-video', ind)); if (e.isTrusted) frem();   // et rigtigt tryk: videoen starter med det samme
        spil4k(v);
        return;
      }
      if (e.target === modal || e.target.closest('.modal-close')) luk();
    });
    document.addEventListener('keydown', function (e) {
      if (modal.hidden) return;
      if (e.key === 'Escape') return luk();
      if (e.key !== 'Tab') return;
      var f = $$('button,video', modal).filter(function (x) { return x.getClientRects().length; }), i = f.indexOf(document.activeElement); e.preventDefault(); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
    });
  }

  // link direkte til én video (gambling-mailen: /inden-samtalen?m=…#v02) åbner den
  var fraHash = function () { var k = /^#v0\d$/.test(location.hash) && document.getElementById(location.hash.slice(1)); if (k && modal) k.click(); };
  window.addEventListener('hashchange', fraHash); fraHash();

  // ── /resultater: "Læs hele" og bjælken, der først kommer efter toppen ──
  $$('.r-more').forEach(function (b) { b.addEventListener('click', function () { var o = !b.closest('.tcard').classList.toggle('clamp'); b.textContent = o ? 'Vis mindre' : 'Læs hele'; b.setAttribute('aria-expanded', String(o)); }); });
  var bj = $('#rSticky'), top = $('.r-hero'), bund = $('#svar');
  if (bj && top && bund && 'IntersectionObserver' in window) {
    var syn = { t: true, b: false }, io = new IntersectionObserver(function (es) { es.forEach(function (e) { syn[e.target === top ? 't' : 'b'] = e.isIntersecting; }); bj.classList.toggle('on', !syn.t && !syn.b); });
    io.observe(top); io.observe(bund);
  }

  // tilbudssiden /180 lover 180 dage: så skal svaret om 90 dage ikke vises (valget huskes fra /tak?v=)
  if (SIDE === 'tak' && q.get('v')) store('fbm_v', q.get('v'));
  if (store('fbm_v') === 'lp-180' && $('#de-90-dage')) $('#de-90-dage').hidden = true;

  if (location.hash === '#kevin' || location.hash === '#anmeldelser') setTimeout(function () { var e = $(location.hash); if (e) e.scrollIntoView(); }, 0);
  vis(); tjek();
})();
