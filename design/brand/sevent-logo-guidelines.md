# Sevent: logo guidelines

## 1. The logo
- **Idea**: Sevent is the next generation of SIXT. The right arm of the "v" rises into an orange 7, so the word reads
  Se7ent: the number after six. It keeps SIXT's family traits: heavy geometric letters, SIXT orange, and one arm that
  rises above the others, like the arm of SIXT's "x".
- **Versions**: horizontal (primary) · stacked · symbol (the "v7") · icon on an ink tile
- **Files**: all in `repo/web/public/brand/` (served at `/brand/…` in the app)

| Use | File |
|---|---|
| Default, light backgrounds | `sevent-logo.svg` |
| Dark backgrounds | `sevent-logo-on-dark.svg` (white letters, orange 7) |
| One colour | `sevent-logo-black.svg`, `sevent-logo-white.svg`, `sevent-logo-mono-ff5f00.svg` |
| Square formats, splash, social | `sevent-stacked.svg`, `sevent-stacked-on-dark.svg` |
| Symbol alone (avatars, stamps) | `sevent-symbol.svg`, `sevent-symbol-on-dark.svg`, `sevent-symbol-square.svg` |
| Small sizes, favicon, app icon | `sevent-symbol-small-tile.svg` and the set in `web/` |
| Raster copies | the matching `*-1200.png`, `*-800.png`, `*-512.png` |

## 2. Clear space
Keep a clear zone of **1 × the height of the 7's top bar** around the logo on every side. That is about a fifth of the
height of the capital S. The zone scales with the logo.

## 3. Minimum size
| Version | Screen | Print |
|---|---|---|
| Horizontal | 96 px wide | 25 mm wide |
| Stacked | 64 px wide | 18 mm wide |
| Symbol | 24 px (below that, use the ink-tile icon) | 8 mm |
| Ink-tile icon | 16 px (`web/favicon.ico`, `web/favicon.svg`) | 6 mm |

## 4. Colour
| Name | HEX | RGB | CMYK (approx.) | Pantone (closest, check against a swatch book) |
|---|---|---|---|---|
| SIXT orange | `#FF5F00` | 255 95 0 | 0 63 100 0 | 1505 C |
| Ink | `#17150F` | 23 21 15 | 0 9 35 91 | Black 6 C |
| White | `#FFFFFF` | 255 255 255 | 0 0 0 0 | — |

These match the app's `--signal` and `--ink` tokens in `src/app/globals.css`.

**Approved logo/background pairs**: full colour on white or the app's light greys · white with orange 7 on ink or
other near-black · all-white on SIXT orange · all-black or all-white when only one colour can be printed.
On photos, use the white version on a calm, dark area.

## 5. Typography
- The letters are Lexend Black (SIL Open Font License, which allows logo use), converted to outlines. The "v7" is
  custom-drawn. Never retype the logo in a font.
- The app's own fonts stay as they are: Bricolage Grotesque for headings, Instrument Sans for body text.

## 6. Don'ts
- Don't close the thin gap between the black arm and the orange 7. It keeps the one-colour versions readable.
- Don't make the 7 any other colour than SIXT orange, white or the one-colour ink.
- Don't stretch, rotate, outline or add shadows or gradients.
- Don't rearrange the stacked version or separate the 7 from the word.
- Don't place the full-colour version on orange: the 7 disappears. Use the all-white version.

## 7. Source
The masters are built by `source/kit.mjs` (Lexend outlines plus the custom v7) and exported with the logo-design skill
(github.com/kaankiziltug/logo-design-skill). See `source/README.md`. Presentation: `sevent-presentation.html` and
`slides/`.

Trademark: not checked. "Sevent" and its closeness to SIXT should be cleared with SIXT before any public use.
