#!/usr/bin/env python3
"""fuldtbooketmusiker.dk/5jobs og /180 (Charlie 14/12 2026): forsiden med to nye tilbud, hver med egne annoncer.
  /5jobs: "De næste 5 spillejobs til mindst 10.000 kr. stykket inden for 90 dage, ellers er det gratis"
          (Oskar: 5 jobs à mindst 10.000 kr.; "ellers er det gratis" står ordret og uddybes IKKE. Ingen andre garantivilkår.)
  /180:   "Lev af din spillejobsforretning inden for 180 dage" (forløbets 90 dage bliver til 180 overalt på siden).
Bygges fra _site/index.html (kul & sølv + ansøgningsformen), så design, video, formular, pixel og tracking er præcis som
forsiden. Kun teksterne med tilbuddet er skiftet. Forsiden "/" viser 50/50 den nuværende side eller /5jobs (LP_SPLIT i
worker.js, cookie fbm_ab). Workeren sætter window.FBM_VER i head, så ansøgningen får varianten med. Køres af build.sh."""
import sys

SRC = '_site/index.html'
BASE = open(SRC, encoding='utf-8').read()
NW = lambda t: f'<span class="nw">{t}</span>'


def build(name, out, reps):
    s = BASE
    for old, new, count in reps:
        n = s.count(old)
        if n != count:
            sys.exit(f'gen_offers ({name}): fandt "{old[:70]}" {n} gange, ventede {count}. Forsiden er ændret; ret gen_offers.py.')
        s = s.replace(old, new)
    # gammelt tilbud må ikke stå tilbage nogen steder i den synlige tekst eller i head
    for gone in ('Fuldt booket musiker på 90 dage',) + (('90 dage', '90-dages', 'e*90') if name == '180' else ()):
        if gone in s:
            sys.exit(f'gen_offers ({name}): "{gone}" står stadig på siden.')
    open(out, 'w', encoding='utf-8').write(s)
    print(f'gen_offers: {out}')


# fælles: sider, der deles som links (annoncer), skal have deres eget og:title; ingen canonical (Meta ville så hente forsidens)
HEAD_OLD = '<meta property="og:title" content="Bliv Booket: Fuldt booket musiker på 90 dage">'
TITLE_OLD = '<title>Bliv Booket</title>'

# ───────── /5jobs ─────────
J5 = 'De næste 5 spillejobs til mindst 10.000 kr. stykket inden for 90 dage, ellers er det gratis'
build('5jobs', '_site/5jobs.html', [
    (TITLE_OLD, f'<title>Bliv Booket: {J5}</title>', 1),
    (HEAD_OLD, f'<meta property="og:title" content="Bliv Booket: {J5}">', 1),
    ('<h1 id="heroTitle"><em>Fuldt booket musiker</em>: gå fra tilfældige jobs til et fast system, der skaffer dig nye spillemuligheder</h1>',
     '<h1 id="heroTitle"><em>De næste 5 spillejobs</em> til mindst 10.000 kr. stykket inden for 90 dage, ellers er det gratis</h1>', 1),
    ('På 90 dage hjælper vi dig med at finde de rigtige kunder, vise hvorfor de skal vælge dig og bygge et system, der skaber nye henvendelser, også når du ikke selv leder efter jobs.',
     'På 90 dage hjælper vi dig med at finde de rigtige kunder, vise hvorfor de skal vælge dig og bygge et system, der skaffer dig dine næste 5 spillejobs til mindst 10.000 kr. stykket.', 1),
    ('<div><b>90 dage</b>fra start til fuld kalender</div>',
     '<div><b>5 spillejobs</b>til mindst 10.000 kr. stykket på 90 dage</div>', 1),
    ('<p class="fx-sub">90 dage · Gjort for dig · Du møder op til de gigs, vi booker ind til dig.</p>',
     '<p class="fx-sub">5 spillejobs til mindst 10.000 kr. stykket på 90 dage · Gjort for dig · Du møder op til de gigs, vi booker ind til dig.</p>', 1),
    ('<p class="big">Fem dele. Ét system. Bygget for dig på 90 dage.</p>',
     f'<p class="big">Fem dele. Ét system. Dine næste 5 spillejobs til mindst {NW("10.000 kr.")} stykket på 90 dage.</p>', 1),
    ('<span class="eyebrow">Løftet</span><h2>På 90 dage hjælper vi dig med at:</h2>',
     f'<span class="eyebrow">Løftet</span><h2>De næste 5 spillejobs til mindst {NW("10.000 kr.")} stykket inden for 90 dage, ellers er det gratis.</h2><p class="lead">For at nå dertil hjælper vi dig med at:</p>', 1),
    ('<span class="tagpill dark rv"><span>Et 90-dages <span class="nw">gjort-for-dig-system</span></span></span>',
     f'<span class="tagpill dark rv"><span>5 spillejobs til mindst {NW("10.000 kr.")} på 90 dage</span></span>', 1),
    ('Bliv Booket™ · Et 90-dages <span class="nw">gjort-for-dig-system</span> for musikere, DJs og bands · Du møder op, vi sørger for alt',
     'Bliv Booket™ · De næste 5 spillejobs til mindst 10.000 kr. stykket inden for 90 dage, ellers er det gratis · Du møder op, vi sørger for alt', 1),
    ('<span>Fuldt booket musiker på 90 dage</span>', '<span>5 spillejobs til mindst 10.000 kr. på 90 dage</span>', 1),
])

# ───────── /180 ─────────
L180 = 'Lev af din spillejobsforretning inden for 180 dage'
build('180', '_site/180.html', [
    (TITLE_OLD, f'<title>Bliv Booket: {L180}</title>', 1),
    (HEAD_OLD, f'<meta property="og:title" content="Bliv Booket: {L180}">', 1),
    ('Et 90-dages <span class="nw">gjort-for-dig-system</span>', 'Et 180-dages <span class="nw">gjort-for-dig-system</span>', 4),
    ('<h1 id="heroTitle"><em>Fuldt booket musiker</em>: gå fra tilfældige jobs til et fast system, der skaffer dig nye spillemuligheder</h1>',
     '<h1 id="heroTitle"><em>Lev af din spillejobsforretning</em> inden for 180 dage</h1>', 1),
    ('På 90 dage hjælper vi dig med at finde de rigtige kunder,', 'På 180 dage hjælper vi dig med at finde de rigtige kunder,', 1),
    ('<div><b>90 dage</b>fra start til fuld kalender</div>', '<div><b>180 dage</b>til du lever af dine spillejobs</div>', 1),
    ('<p class="fx-sub">90 dage · Gjort for dig ·', '<p class="fx-sub">180 dage · Gjort for dig ·', 1),
    ('<h2>På 90 dage bygger vi Bliv Booket-systemet', '<h2>På 180 dage bygger vi Bliv Booket-systemet', 1),
    ('<div class="counter" id="counter" aria-label="90 dage"><span id="counterNum">90</span>',
     '<div class="counter" id="counter" aria-label="180 dage"><span id="counterNum">180</span>', 1),
    ('cn.textContent=Math.round(e*90)', 'cn.textContent=Math.round(e*180)', 1),
    ('<p class="big">Fem dele. Ét system. Bygget for dig på 90 dage.</p>',
     '<p class="big">Fem dele. Ét system. Så du kan leve af din spillejobsforretning inden for 180 dage.</p>', 1),
    ('<span class="eyebrow">Løftet</span><h2>På 90 dage hjælper vi dig med at:</h2>',
     f'<span class="eyebrow">Løftet</span><h2>{L180}.</h2><p class="lead">For at nå dertil hjælper vi dig med at:</p>', 1),
    ('<span class="eyebrow">Efter de 90 dage</span>', '<span class="eyebrow">Efter de 180 dage</span>', 1),
    ('<span>Fuldt booket musiker på 90 dage</span>', f'<span>{L180}</span>', 1),
])
