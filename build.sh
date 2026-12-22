#!/bin/sh
# Bygger _site/ til fuldtbooketmusiker.dk (kul & sølv-temaet). Kør gen_themes.py først.
set -e
cd "$(dirname "$0")"
# Videoerne fylder ca. 5 GB: på Mac klones de (cp -c), så kopien ikke bruger plads
kopi(){ cp -cR "$1" "$2" 2>/dev/null || { rm -rf "$2/$(basename "$1")" 2>/dev/null; cp -R "$1" "$2"; }; }
rm -rf _site && mkdir _site && kopi media _site/
sed 's#<title>Bliv Booket · Kul & sølv · Cormorant + Manrope</title>#<title>Bliv Booket</title>#' charcoal-silver.html > _site/index.html
# Den danske /tak + /resultater, /inden-samtalen og /samlet (22/12 2026): precall/ + gen_precall.py. tak-charcoal-silver.html er den gamle
# tak-side (bruges stadig som tema-kilde til gen_onboarding.py). /bekraeftet laves af gen_newform.py --live ud fra _site/tak.html
python3 gen_precall.py
python3 gen_onboarding.py >/dev/null && mv onboarding.html _site/onboarding.html
cp track.js _site/track.js
# Oscars gig-sider (gen_events.py): valgt retning -> /firmafest + /bryllup, alle retninger som preview i /ev/
# Live-version vælges i LIVE i gen_events.py (fra 21/10 2026: v2 i champagne, firmafest = A, bryllup = B). Oversigt: /ev/
python3 gen_events.py >/dev/null && cp -r ev _site/ev && rm -f _site/ev/_live-*.html && cp ev/_live-firmafest.html _site/firmafest.html && cp ev/_live-bryllup.html _site/bryllup.html && cp ev/_tak-bryllup.html _site/tak-bryllup.html && cp ev/_tak-firmafest.html _site/tak-firmafest.html && rm -f _site/ev/_tak-*.html && cp ev.js _site/ev.js
cp privatliv.html _site/privatliv.html   # linkes fra footeren på v2-siderne
cp privacy.html _site/privacy.html       # engelsk privatlivspolitik for fuldtbooketmusiker.dk (12/11 2026): footer-link + Google OAuth-samtykkeskærm
cp terms.html _site/terms.html           # engelske handelsbetingelser (12/11 2026): footer-link ved siden af Privacy Policy
# ny ansøgningsform (4/11 2026): /new-form-setup = samme form uden annonce-tracking (til test)
cp fbm-form.js _site/fbm-form.js && python3 gen_newform.py >/dev/null
# LIVE fra 4/11 2026 (Oskars ordre): forsiden bruger ansøgningsformen i stedet for GHL-kalender-pop-up'en. Slå fra ved at fjerne linjen.
python3 gen_newform.py --live >/dev/null
# /performance (Oskar 23/11 2026): forsiden med performance-modellen (betal kun for jobs), bygget fra _site/index.html. Forsiden selv er uændret.
python3 gen_performance.py
# /5jobs og /180 (Charlie 14/12 2026): forsiden med to nye tilbud, bygget fra _site/index.html. "/" viser 50/50 forsiden eller /5jobs (LP_SPLIT i worker.js)
python3 gen_offers.py
# ENGELSK version (8/11 2026): /international (+ /international/thanks og /confirmed). Kilde: international.html + tak-international.html
mkdir -p _site/international && cp international.html _site/international/index.html && cp tak-international.html _site/international/thanks.html && perl -pi -e 's#(["\x27(])media/#$1/media/#g' _site/international/index.html _site/international/thanks.html && python3 gen_newform.py --intl >/dev/null
cp _headers _site/_headers
# Oscars pre-call-videoer (22/12 2026): mp4'erne ligger i ~/bliv-booket-cf/public/media/precall (ikke i git), stillbillederne i precall/img
PC=~/bliv-booket-cf/public/media/precall; if [ -d "$PC" ]; then mkdir -p _site/media/precall && cp -c "$PC"/*.mp4 _site/media/precall/; else echo "ADVARSEL: $PC mangler, Oscars videoer på /tak og /inden-samtalen bliver 404"; fi
# 4K-udgaven af de samme videoer (HLS: 2160x3840, 1080x1920 og 720x1280), også uden for git. Mangler den, spiller siderne mp4'en i 1080p
P4=~/bliv-booket-cf/public/media/precall4k; if [ -d "$P4" ]; then kopi "$P4" _site/media/precall4k; else echo "ADVARSEL: $P4 mangler, Oscars videoer spiller kun i 1080p"; fi
# Kevin-HLS (ny version 9/10 2026, 17 min) er for stor til git; ligger lokalt i ~/bliv-booket-cf/public/media/kevin2 (ny sti = ingen gammel cache)
K=~/bliv-booket-cf/public/media/kevin2; if [ -d "$K" ]; then kopi "$K" _site/media/kevin2; else echo "ADVARSEL: $K mangler, Kevin-video bliver 404"; fi
# Kevins interview i 4K til pre-call-siderne (fra originalen på boksen, 22/12 2026). Forsiden bruger stadig kevin2
K4=~/bliv-booket-cf/public/media/kevin4k; if [ -s "$K4/master.m3u8" ]; then kopi "$K4" _site/media/kevin4k; else echo "ADVARSEL: $K4 mangler, Kevins interview spiller i 1080p"; fi
# VSL selvhostet til den engelske side (8/11 2026, før lå den kun på Tella): HLS + en.vtt i ~/bliv-booket-cf/public/media/vsl1 (ikke i git)
V=~/bliv-booket-cf/public/media/vsl1; if [ -d "$V" ]; then kopi "$V" _site/media/vsl1; else echo "ADVARSEL: $V mangler, engelsk VSL bliver 404"; fi
# Engelsk VSL med HeyGen-stemme + engelske slides (9/11 2026): HLS + en.vtt i ~/bliv-booket-cf/public/media/vsl2 (ikke i git). international.html bruger vsl2; vsl1 beholdes som fallback
V2=~/bliv-booket-cf/public/media/vsl2; if [ -d "$V2" ]; then kopi "$V2" _site/media/vsl2; else echo "ADVARSEL: $V2 mangler, engelsk VSL bliver 404"; fi
# Kevin-interview på engelsk (HeyGen, 9/11 2026) til /international: ~/bliv-booket-cf/public/media/kevin-en (ikke i git). Den danske side bruger stadig kevin2
KE=~/bliv-booket-cf/public/media/kevin-en; if [ -d "$KE" ]; then kopi "$KE" _site/media/kevin-en; else echo "ADVARSEL: $KE mangler, engelsk Kevin-video bliver 404"; fi
# /en (gen_en.py, anden session 8/11) er erstattet af /international (engelsk ansøgningsform + GHL); Workeren sender /en/* videre dertil. gen_en.py køres ikke.
# Cloudflare tager højst 25 MB pr. fil: stop her i stedet for midt i en deploy
STOR=$(find _site -type f -size +25600k); if [ -n "$STOR" ]; then echo "FEJL: over 25 MB: $STOR"; exit 1; fi
echo "_site bygget: $(ls _site | tr '\n' ' ')"
