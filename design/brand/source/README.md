# Rebuilding the Sevent logo kit

- `kit.mjs` draws the masters: Lexend Black outlines (fonts/lexend-900.woff, SIL OFL) plus the custom v7.
  It needs Node with `opentype.js@1.3.4` installed.
- `make_kit.sh` runs `kit.mjs`, then the export scripts of the logo-design skill
  (https://github.com/kaankiziltug/logo-design-skill, `skills/logo-design/scripts`) for one-colour versions,
  PNGs and the web icon set. Set `S` in the script to wherever that skill is checked out.
- Output lands in `kit/`. Copy it to `repo/web/public/brand/`.
