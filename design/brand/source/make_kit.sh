#!/bin/zsh
# Rebuild the Sevent logo kit: masters (kit.mjs) + skill exports. Run from the scratchpad folder.
set -e
S=ext-logo-skill/repo/skills/logo-design/scripts
rm -rf kit && node kit.mjs kit >/dev/null
python3 -I $S/export_variants.py kit/sevent-logo.svg --title "Sevent logo" --only black white mono --mono "#FF5F00" --png 1200 >/dev/null
python3 -I $S/export_variants.py kit/sevent-stacked.svg --title "Sevent logo" --only black white --png 800 >/dev/null
python3 -I $S/export_variants.py kit/sevent-symbol.svg --title "Sevent symbol" --only black white mono square --mono "#FF5F00" --png 512 >/dev/null
mkdir -p kit/web
python3 -I $S/export_variants.py kit/sevent-symbol.svg --name sevent-icon --out-dir kit/web --title "Sevent" --only favicon app-icon \
  --favicon-source kit/sevent-symbol-small-tile.svg --icon-bg "#17150F" --icon-fg keep --icon-scale 0.94 --web-icons >/dev/null
for n in sevent-logo sevent-logo-on-dark; do python3 -I $S/render_png.py kit/$n.svg -o kit/$n-1200.png --width 1200 >/dev/null; done
for n in sevent-stacked sevent-stacked-on-dark; do python3 -I $S/render_png.py kit/$n.svg -o kit/$n-800.png --width 800 >/dev/null; done
for n in sevent-symbol sevent-symbol-on-dark; do python3 -I $S/render_png.py kit/$n.svg -o kit/$n-512.png --size 512 >/dev/null; done
echo "kit: $(ls kit | wc -l) files, web: $(ls kit/web | wc -l) files"
