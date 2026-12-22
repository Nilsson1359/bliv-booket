#!/usr/bin/env python3
"""Pre-call-siderne (Oskar 22/12 2026): /tak (dansk), /resultater, /inden-samtalen og /samlet. Køres af build.sh.

  precall/sider/*.html      sidernes indhold ({{...}} = fælles blokke herfra)
  precall/precall.css/.js   fælles udseende og opførsel (lægges i _site/precall/)
  precall/anmeldelser.json  Trustpilot-anmeldelserne, ordret
  precall/cases.json        kundecases. Tom liste = afsnittet findes ikke på siden. Udfyldes, når Oskar sender dem:
                            [{"navn": "", "rolle": "", "overskrift": "", "tekst": "", "billede": "/precall/img/x.jpg"}]

/tak får Metas pixel, track.js og ?v=-scriptet som før. gen_newform.py --live sætter ansøgningsformen ind (FBM-INLINE) og laver
/bekraeftet. Åbnes en side med et personligt link (?m=), kører hverken pixel eller track.js: gensynet må ikke tælle som en ny
booking i /admin eller Meta, og token må ikke sendes videre til nogen."""
import hashlib, html, json, pathlib, re, shutil, sys

R = pathlib.Path(__file__).resolve().parent
P, OUT = R / 'precall', R / '_site'
rd = lambda p: p.read_text(encoding='utf-8')
e = html.escape
ver = lambda n: hashlib.sha1((P / n).read_bytes()).hexdigest()[:8]

PIL = '<span class="ar" aria-hidden="true"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg></span>'
SPIL = '<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M7 4.5v15l13-7.5z"/></svg>'
STJERNE = '<svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M10 1.5l2.6 5.6 6.1.7-4.5 4.2 1.2 6-5.4-3-5.4 3 1.2-6L1.3 7.8l6.1-.7z"/></svg>'

VIDEOER = [  # id, fil, længde, spørgsmål, undertekst
    ('v01', 'v01-bookingbureau', '0:51', 'Er I et bookingbureau?', 'Nej. Se forskellen, og hvorfor den betyder noget for dig.'),
    ('v02', 'v02-gambling', '0:58', 'Er Facebook-annoncer ikke bare gambling?', 'Vi måler på det hele. Se, hvad vi kigger på.'),
    ('v03', 'v03-penge', '0:42', 'Hvordan tjener I penge?', 'Vi tager en procentdel af det salg, vi skaffer dig.'),
    ('v04', 'v04-tid', '0:47', 'Hvad skal jeg selv lave, og hvor meget tid tager det?', 'En optagedag i studiet, og så et fast kald om ugen. Resten klarer vi.'),
    ('v05', 'v05-genre', '0:30', 'Virker det for min genre og besætning?', 'Det handler mest om, hvem du spiller for.'),
]


def video(fil, navn, preload, billede=None):
    return (f'<video class="ov" controls playsinline preload="{preload}" data-4k="/media/precall4k/{fil}/master.m3u8" poster="/precall/img/{billede or fil}.jpg" aria-label="{e(navn)}">'
            f'<source src="/media/precall/{fil}.mp4" type="video/mp4"></video>')


def stor_spil(tekst, navn):   # den store gule afspilknap: på Oscars video øverst og i videovinduet
    return f'<button class="h-play" type="button" aria-label="{e(navn)}">{SPIL}<span>{tekst}</span></button>'


def sek(laengde):
    m, s = laengde.split(':')
    return int(m) * 60 + int(s)


def anmeldelse(a, lang):
    c = lang and a['clamp']
    mere = '<button class="r-more" type="button" aria-expanded="false">Læs hele</button>' if c else ''
    return (f'<article class="tcard{" clamp" if c else ""}"><span class="tpstars" role="img" aria-label="{a["stjerner"]} ud af 5 stjerner">{STJERNE * a["stjerner"]}</span><p class="ttitle">{e(a["titel"], False)}</p><p class="ttext">{e(a["tekst"], False)}</p>{mere}'
            f'<p class="twho"><b>{e(a["navn"], False)}</b><span>{a["dato"]}</span></p></article>')


ANM = json.loads(rd(P / 'anmeldelser.json'))
UDVALG = [next(a for a in ANM if a['navn'] == n) for n in ('Camilla Vive Holmgren Vigsø', 'Laura Norup Tolmer', 'Heidi', 'Benjamin Henriksen', 'Henrik Rasmussen', 'Emma')]
CASES = json.loads(rd(P / 'cases.json'))

KEVINVIDEO = ('<div class="kv" data-hls="/media/kevin4k/master.m3u8" data-reserve="/media/kevin2/master.m3u8"><button type="button" aria-label="Afspil interviewet med Kevin">'
              '<img src="/precall/img/kevin-interview.jpg" alt="" loading="lazy" decoding="async"><span class="kv-play">' + SPIL + '17 min</span></button>'
              '<p class="kv-fejl" role="alert" hidden>Videoen kunne ikke indlæses. Prøv igen om lidt.</p></div>')

TAL = '''<dl class="tal"><div><dt>For et job, da han startede</dt><dd>4-5.000&nbsp;kr.</dd></div><div><dt>For hans første bryllup gennem systemet, 7&#8209;8&nbsp;timers spil</dt><dd>25.000 kr.</dd></div></dl>'''
STJERNER = '<span class="tpstars" role="img" aria-label="4,5 ud af 5 stjerner">' + STJERNE * 4 + '<span class="halv">' + STJERNE + '</span></span>'

KEVIN = f'''<div class="tk-proof">
      <div class="tk-kv" id="kevin">{KEVINVIDEO}<p class="kv-cap">Kevin, musiker. 17 minutter, ikke klippet.</p></div>
      {TAL}
      <p class="tk-kline">Det eneste Kevin selv skulle: en dag i studiet. Kunderne ringede vi op, og han skulle bare møde op og spille.</p>
      <p class="tk-disc">Tallene er Kevins egne og ikke et løfte om, hvad du kommer til at tjene. Resultater afhænger af din indsats og dit marked.</p>
    </div>'''

# anmeldelserne har deres eget afsnit højt på /tak og /samlet (Oskar 22/12: "tak-siden mangler reviews")
ANMAFSNIT = f'''<section class="lys tk-anm" id="anmeldelser"><div class="wrap">
  <div class="delt">
    <h2>Det siger folk, der har booket Oscar</h2>
    <div><p class="lead">Oscar lever selv af at spille og bruger det samme system, som du hører om på samtalen.</p>
    <p class="tk-tp">{STJERNER}<span><b>4,5 ud af 5</b> på Trustpilot fra 14 anmeldelser</span></p></div>
  </div>
  <div class="tk-revs">{''.join(anmeldelse(a, True) for a in UDVALG)}</div>
  <a class="lnk" href="/resultater#anmeldelser">Læs alle anmeldelserne {PIL}</a>
</div></section>'''

VIDEOKORT = '\n'.join(f'''      <button class="vcard" id="{i}" type="button" data-modal="{i}" aria-haspopup="dialog">
        <span class="vthumb"><img src="/precall/img/{f}.jpg" alt="" width="1200" height="900" loading="lazy" decoding="async"><span class="vplay">{SPIL}{l}</span></span>
        <span class="vmeta"><span class="vtit">{e(s)}</span><span class="vsub">{e(u)}</span></span>
      </button>''' for i, f, l, s, u in VIDEOER)

MODAL = '''<div class="modal" id="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" hidden>
  <div class="modal-box"><button class="modal-close" type="button" aria-label="Luk">&times;</button><div id="modal-content"></div></div>
</div>
''' + '\n'.join(f'<template id="m-{i}"><div class="ov-m h-video">{video(f, s, "none", f + "-9x16")}{stor_spil(f"Afspil, {sek(l)} sek.", f"Afspil videoen, {sek(l)} sekunder")}</div><div class="modal-body"><h3 id="modal-title">{e(s)}</h3></div></template>' for i, f, l, s, u in VIDEOER)

BEKRAEFT = f'''<section id="bekraeft" class="be" data-uden="aflyst forbi">
  <div class="wrap">
    <div class="cta-box">
      <p class="bigserif" data-uden="bekr">Har du ikke bekræftet endnu, så svar bare JA på SMS'en fra Oscar. Så ved han, at du kommer.</p>
      <p class="bigserif" data-har="bekr" hidden>Du har bekræftet. Vi ses på samtalen.</p>
      <div class="act">
        <a class="btn gold lg" data-sms data-uden="bekr" href="sms:+4552516837?&amp;body=JA">Bekræft min samtale {PIL}</a>
        <p class="naar" data-t="{{Dag}} d. {{dato}} kl. {{tid}}">Tidspunktet står i din SMS og mail.</p>
        <a class="meet" data-meet data-har="meet" hidden target="_blank" rel="noopener">Åbn mødelinket</a>
      </div>
    </div>
  </div>
</section>'''

AFLYST = '''<section class="aflyst" data-har="aflyst" hidden><div class="wrap narrow">
  <h1>Samtalen er aflyst</h1>
  <p class="lead" data-uden="flyt">Vil du have en ny tid, så skriv til Oscar på <a href="sms:+4552516837">52&nbsp;51&nbsp;68&nbsp;37</a>.</p>
  <div data-har="flyt" hidden>
    <p class="lead">Vil du have en ny tid, så vælg den her. Du kan også skrive til Oscar på <a href="sms:+4552516837">52&nbsp;51&nbsp;68&nbsp;37</a>.</p>
    <a class="btn gold lg" data-flyt>Vælg en ny tid ''' + PIL + '''</a>
  </div>
</div></section>'''

# når tiden er gået (også ved udeblivelse): siden må ikke bede om et JA til et møde, der har været
FORBI = '''<section class="aflyst" data-har="forbi" hidden><div class="wrap narrow">
  <h1>Tiden for samtalen er gået</h1>
  <p class="lead">Nåede I ikke at snakke sammen, så skriv til Oscar på <a href="sms:+4552516837">52&nbsp;51&nbsp;68&nbsp;37</a>. Så finder I en ny tid.</p>
</div></section>'''

LOGO = '<span class="logo"><span class="bars" aria-hidden="true"><i></i><i></i><i></i><i></i></span>Fuldt Booket Musiker</span>'
top = lambda knap='': f'<header class="topnav"><div class="wrap">{LOGO}{knap}</div></header>'
bund = lambda tekst: f'<footer class="foot">{tekst}<br><a href="/privacy" hreflang="en">Privatlivspolitik (engelsk)</a> · <a href="/terms" hreflang="en">Vilkår (engelsk)</a></footer>'


def cases():
    if not CASES:
        return ''
    k = ''.join(f'<article class="r-case">{f"""<img src="{e(c["billede"])}" alt="" loading="lazy">""" if c.get('billede') else ''}<div class="r-ctekst"><h3>{e(c["overskrift"])}</h3>'
                f'<p>{e(c["tekst"])}</p><span class="small">{e(c["navn"])}{", " + e(c["rolle"]) if c.get("rolle") else ""}</span></div></article>' for c in CASES)
    return f'''<section class="lys" id="cases" aria-labelledby="cases-h">
  <div class="wrap">
    <h2 id="cases-h">Musikere, der allerede er i gang</h2>
    <div class="r-cases">{k}</div>
  </div>
</section>'''


PIXEL = '''<!-- Meta Pixel Code -->
<script>
if(!/[?&](nt=1\\b|m=)/.test(location.search)){   // ?m= = personligt link fra SMS/mail: gensyn tæller ikke, og token sendes ikke til Meta
!function(f,b,e,v,n,t,s)
{if(f.fbq)return;n=f.fbq=function(){n.callMethod?
n.callMethod.apply(n,arguments):n.queue.push(arguments)};
if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
n.queue=[];t=b.createElement(e);t.async=!0;
t.src=v;s=b.getElementsByTagName(e)[0];
s.parentNode.insertBefore(t,s)}(window, document,'script',
'https://connect.facebook.net/en_US/fbevents.js');
fbq.disablePushState = true;   // ingen ekstra PageView, når adressen ændres (#ansoeg-…, ankre); én sidevisning = én PageView
fbq('init', '1708597793574696');
fbq('track', 'PageView');
}
</script>
<noscript><img height="1" width="1" style="display:none"
src="https://www.facebook.com/tr?id=1708597793574696&ev=PageView&noscript=1"
/></noscript>
<!-- End Meta Pixel Code -->
'''

VSCRIPT = '''<!-- Konvertering: sendes IKKE herfra (22/11 2026). Bookingen sendes til Meta (Schedule + Lead) fra formen (fbm-form.js fireConv) og fra
     serveren (CAPI) med samme event_id'er, så det aldrig tælles dobbelt. -->
<script>
// tilbudssiderne (14/12): /180 og /5jobs sender ?v= med, så tak-siden siger det samme løfte som siden, man kom fra
(function () { var v = new URLSearchParams(location.search).get('v') || '', f = document.getElementById('tk-forlob'), ft = document.getElementById('tk-foot');
  if (v === 'lp-180') { if (f) f.textContent = 'Forløbet er 180 dage.'; if (ft) ft.textContent = 'Lev af din spillejobsforretning inden for 180 dage'; }
  else if (v.indexOf('lp-5jobs') === 0) { if (ft) ft.textContent = '5 spillejobs til mindst 10.000 kr. på 90 dage'; } })();
</script>
'''

SIDER = {
    'tak': ('Tak for din booking · Fuldt Booket Musiker', 'Du er booket. Se den korte video fra Oscar, inden I snakker.'),
    'resultater': ('Det siger mine klienter · Fuldt Booket Musiker', "Anmeldelser af Oscar og Kevins historie. Til dig, der skal have en Strategisamtale med Oscar."),
    'inden-samtalen': ('Inden du snakker med Oscar · Fuldt Booket Musiker', 'Korte videoer og svar på det, musikere tit spørger om.'),
    'samlet': ('Alt samlet inden samtalen · Fuldt Booket Musiker', 'Alt det vigtigste på én side: Oscars video, Kevins historie og svar på spørgsmålene.'),
}
NAVN = {'inden-samtalen': 'faq'}   # sidens navn over for platformen (POST /pc/<token>/set)
BLOKKE = {
    'TOP': top(), 'TOP_RESULTATER': top('<a class="btn ghost sm" data-sms data-uden="aflyst forbi bekr" href="sms:+4552516837?&amp;body=JA">Svar JA</a>'),
    'TOP_INDEN': top('<a class="btn ghost sm" data-uden="aflyst forbi bekr" href="#bekraeft">Bekræft samtalen</a>'),
    'TAKVIDEO': video('tak-video', 'Oscar: det er mig, du taler med', 'metadata') + stor_spil('Afspil, 2 min', 'Afspil Oscars video, 2 minutter'), 'KEVINVIDEO': KEVINVIDEO, 'TAL': TAL, 'STJERNER': STJERNER, 'KEVIN': KEVIN, 'ANMAFSNIT': ANMAFSNIT,
    'ANMELDELSER': '\n'.join(anmeldelse(a, True) for a in ANM), 'VIDEOKORT': VIDEOKORT, 'MODAL': MODAL, 'BEKRAEFT': BEKRAEFT, 'AFLYST': AFLYST, 'FORBI': FORBI, 'CASES': cases(),
}
FORBUDT = re.compile(r'PLADSHOLDER|TJEK MED|ph-tag|pv-bar|Preview|ikke live|edit\.js|nav\.js|\{\{|\}\}|\[(?:Ugedag|Dato|Klokkeslæt|Mødelink|Fornavn)|200\.000|[—–]')


def byg(navn):
    titel, besk = SIDER[navn]
    s = rd(P / 'sider' / f'{navn}.html')
    b = dict(BLOKKE, BUND=bund('Fuldt Booket Musiker · <span id="tk-foot">Fuldt booket musiker på 90 dage</span>' if navn == 'tak' else 'Fuldt Booket Musiker · Strategisamtale med Oscar'))
    s = re.sub(r'\{\{([A-Z_]+)\}\}', lambda m: b[m[1]], s)
    ud = f'''<!doctype html>
<html lang="da" data-side="{NAVN.get(navn, navn)}">
<head>
<meta charset="utf-8">
<script>if(location.protocol==="http:"&&!/^(localhost|127\\.)/.test(location.hostname))location.replace("https://"+location.host+location.pathname+location.search+location.hash)</script>
<meta name="referrer" content="strict-origin">
{PIXEL if navn == 'tak' else ''}<script>if(!/[?&]m=/.test(location.search)){{var s=document.createElement('script');s.src='/track.js';s.async=true;document.head.appendChild(s)}}</script>
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="robots" content="noindex,nofollow">
<title>{e(titel)}</title>
<meta name="description" content="{e(besk)}">
<meta property="og:title" content="{e(titel.split(' · ')[0])}">
<meta property="og:description" content="{e(besk)}">
<meta name="color-scheme" content="dark">
<meta name="theme-color" content="#0C0D0E">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@700&family=Schibsted+Grotesk:wght@400;500;600;700;800&display=swap">
<link rel="stylesheet" href="/precall/precall.css?v={ver('precall.css')}">
</head>
<body>
{s.strip()}
{VSCRIPT if navn == 'tak' else ''}<script src="/precall/precall.js?v={ver('precall.js')}" defer></script>
</body>
</html>
'''
    fejl = FORBUDT.search(re.sub(r'<!--.*?-->|<script>.*?</script>', '', ud, flags=re.S))
    if fejl:
        sys.exit(f'gen_precall: "{fejl[0]}" står stadig på /{navn}')
    (OUT / f'{navn}.html').write_text(ud, encoding='utf-8')


(OUT / 'precall').mkdir(parents=True, exist_ok=True)
for f in ('precall.css', 'precall.js'):
    shutil.copy(P / f, OUT / 'precall' / f)
shutil.copytree(P / 'img', OUT / 'precall' / 'img', dirs_exist_ok=True)
for n in SIDER:
    byg(n)
print('gen_precall: ' + ' '.join('/' + n for n in SIDER) + (f' ({len(CASES)} cases)' if CASES else ' (ingen kundecases endnu)'))
