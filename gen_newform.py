"""Ansøgningsformen (fbm-form.js) sat ind i forsiden i stedet for GHL-kalender-pop-up'en (4/11 2026).

  python3 gen_newform.py            -> _site/new-form-setup.html (forhåndsvisning: ingen GTM/pixel/track.js, noindex)
  python3 gen_newform.py --live     -> _site/index.html bliver den nye version (tracking bevares)
  python3 gen_newform.py --intl     -> engelsk (8/11 2026): _site/international/index.html + thanks.html + confirmed.html (live, tracking bevares)

Kør efter build.sh har lagt forsiden i _site/index.html. Selve siden ændres ikke, kun pop-up'en.
"""
import re
import sys

INTL = '--intl' in sys.argv
LIVE = '--live' in sys.argv or INTL
D = '_site/international/' if INTL else '_site/'
src = open(D + 'index.html', encoding='utf-8').read()
css = open('fbm-form.css', encoding='utf-8').read()

MODAL = '''<!-- ANSØGNINGSFORM (fbm-form.js) -->
<div class="fbm" id="fbmModal" hidden role="dialog" aria-modal="true" aria-labelledby="fbmTitle">
  <div class="fbm-back" data-fbm-close></div>
  <div class="fbm-card">
    <div class="fbm-head">
      <div class="fbm-t"><b id="fbmTitle">Ansøg om en plads</b><span id="fbmStep">Gratis samtale · under 1 minut</span></div>
      <button class="fbm-x" type="button" aria-label="Luk" data-fbm-close><svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 3l10 10M13 3L3 13"/></svg></button>
    </div>
    <div class="fbm-prog" aria-hidden="true"><i id="fbmBar"></i></div>
    <div class="fbm-body" id="fbmBody"></div>
    <div class="fbm-foot"><span><b>Under 1 minut.</b> Dine svar gemmes undervejs.</span><span>Samtalen er gratis og uforpligtende.</span></div>
  </div>
</div>
<script>window.FBM_LIVE=%s;</script>
<script src="/fbm-form.js" defer></script>
</body>''' % ('true' if LIVE else 'false')
if INTL:
    for a, b in [('Ansøg om en plads', 'Apply for a spot'), ('Gratis samtale · under 1 minut', 'Free call · under 1 minute'), ('aria-label="Luk"', 'aria-label="Close"'),
                 ('<b>Under 1 minut.</b> Dine svar gemmes undervejs.', '<b>Under 1 minute.</b> Your answers are saved as you go.'),
                 ('Samtalen er gratis og uforpligtende.', 'The call is free, with no obligation.'), ('ANSØGNINGSFORM', 'ANSØGNINGSFORM (engelsk)')]:
        assert a in MODAL, a
        MODAL = MODAL.replace(a, b)
    MODAL = MODAL.replace('<script>window.FBM_LIVE=true;</script>', "<script>window.FBM_LIVE=true;window.FBM_LANG='en';</script>")

start = src.index('<!-- BOOKING MODAL -->')
end = src.index('</body>', start) + len('</body>')
out = src[:start] + MODAL + src[end:]
out = out.replace('<link rel="preconnect" href="https://link.zency.dk">\n', '')
out = out.replace('</head>', '<style>\n' + css + '</style>\n</head>', 1)

if not LIVE:
    # forhåndsvisning: ingen annonce-tracking og ingen besøgstal i /admin
    out, n1 = re.subn(r'<!-- Google Tag Manager -->.*?<!-- End Google Tag Manager -->\n', '', out, count=1, flags=re.S)
    out, n2 = re.subn(r'<!-- Meta Pixel Code -->.*?<!-- End Meta Pixel Code -->\n', '', out, count=1, flags=re.S)
    out, n3 = re.subn(r'<!-- Google Tag Manager \(noscript\) -->.*?<!-- End Google Tag Manager \(noscript\) -->\n', '', out, count=1, flags=re.S)
    out, n4 = re.subn(r'<script src="/track.js" async></script>\n', '', out, count=1)
    assert n1 in (0, 1) and n3 in (0, 1) and (n2, n4) == (1, 1), ('tracking-blokke ikke fundet', n1, n2, n3, n4)   # GTM fjernet 22/11 2026
    out = out.replace('<meta name="robots" content="noindex">', '<meta name="robots" content="noindex,nofollow">')
    out = out.replace('<title>Bliv Booket</title>', '<title>Bliv Booket · ny ansøgningsform</title>')

assert 'link.zency.dk' not in out, 'GHL-widget hænger stadig ved'

if LIVE:
    # tak-siden: fra 14/11 2026 lander ALLE her, når spørgsmålene efter bookingen er besvaret. Konverteringen (Meta Schedule + Lead,
    # GTM, CAPI) sendes allerede ved bookingen fra formen; sessionStorage bk_conv gør, at tak-sidens egen Lead ikke sendes igen.
    # fbm-form.js i inline-tilstand øverst: "Din ansøgning er komplet" (eller resten af spørgsmålene, hvis de mangler).
    # /bekraeftet (før: C-scorer uden tracking) bygges stadig, så gamle links virker, men formen sender ingen dertil længere.
    tak = open(D + ('thanks.html' if INTL else 'tak.html'), encoding='utf-8').read()
    INL = ('<section class="fbm-tak"><div class="wrap"><div id="fbmTak" class="fbm-inline" hidden></div></div></section>\n')
    def with_inline(page):
        hero = page.find('<!-- FBM-INLINE')   # den danske tak-side (gen_precall.py, 22/12 2026) har sit eget mærke
        if hero < 0: hero = page.index('<section class="ty-hero')   # øverst, før "Din samtale er booket", så det ses uden at scrolle
        page = page[:hero] + INL + page[hero:]
        page = page.replace('</head>', '<style>\n' + css + TAK_CSS + '</style>\n</head>', 1)
        return page.replace('</body>', ("<script>window.FBM_LANG='en';</script>\n" if INTL else '') + '<script src="/fbm-form.js" defer></script>\n</body>', 1)
    TAK_CSS = """.fbm-tak{padding:calc(var(--navh,68px) + clamp(16px,3vw,32px)) 0 0}.fbm-tak:has(#fbmTak[hidden]){display:none}.fbm-tak+.ty-hero{padding-top:clamp(28px,4vw,56px)}
.fbm-inline{max-width:760px;margin:0 auto;background:var(--card);border:1px solid var(--line2);border-radius:var(--rc,24px);padding:clamp(22px,4vw,40px);box-shadow:0 40px 80px -50px rgba(0,0,0,.6)}
.fbm-inline .fstep{min-height:0}.fbm-inline .fnav{position:static;margin:4px 0 0;padding:0;background:none}
@media (max-width:720px){.fbm-inline .fnav .fbtn{flex:1;justify-content:center}}
"""
    open(D + ('thanks.html' if INTL else 'tak.html'), 'w', encoding='utf-8').write(with_inline(tak))
    c = tak
    c, a1 = re.subn(r'<!-- Google Tag Manager -->.*?<!-- End Google Tag Manager -->\n', '', c, count=1, flags=re.S)
    c, a2 = re.subn(r'<!-- Meta Pixel Code -->.*?<!-- End Meta Pixel Code -->\n', '', c, count=1, flags=re.S)
    c, a3 = re.subn(r'<!-- Google Tag Manager \(noscript\) -->.*?<!-- End Google Tag Manager \(noscript\) -->\n', '', c, count=1, flags=re.S)
    c, a4 = re.subn(r'<!-- Konvertering \(24/9\).*?</script>\n', '', c, count=1, flags=re.S)
    # a4: tak-sidens egen Lead-blok er fjernet 22/11 2026 (konverteringen sendes fra formen + CAPI), så 0 er også ok
    assert a2 == 1 and a1 in (0, 1) and a3 in (0, 1) and a4 in (0, 1), ('tracking på tak-siden ikke fundet', a1, a2, a3, a4)   # GTM fjernet 22/11 2026
    assert 'fbq(' not in c and 'googletagmanager' not in c and '/api/conv' not in c, 'tracking hænger ved på /bekraeftet'
    if '<meta name="robots"' not in c: c = c.replace('</head>', '<meta name="robots" content="noindex,nofollow">\n</head>', 1)
    open(D + ('confirmed.html' if INTL else 'bekraeftet.html'), 'w', encoding='utf-8').write(with_inline(c))
    print(D + ' tak/bekraeftet ok')

dst = D + 'index.html' if LIVE else '_site/new-form-setup.html'
open(dst, 'w', encoding='utf-8').write(out)
print(dst, 'ok', len(out))
