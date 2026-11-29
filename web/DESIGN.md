# Sevent: design and voice, v1

## Concept: "dusk to night"

The car is the hero, set on a dark warm-asphalt stage, like a configurator rather than a chat app.
The home screen opens at sunset: the car drives towards you on an endless road out of a SIXT-orange sky, headlights on. Once a trip starts, the car moves into a dark studio with a pool of warm light on the floor.
The AI does not talk in bubbles: it **composes the screen** below the car, like a bottom sheet in a maps app. That matches the persona bet that Lukas trusts AI the way he trusts a maps app with the route.
The one orchestrated moment comes at the end. After the swipe the studio lights go out, the stage drops to night, and the key glows orange.

## Tokens

The app is dark throughout. The darks are warm (taken from the sunset scene), never a cool or flat black.

| Name | Hex | Use |
|---|---|---|
| Studio | `#0E0B0A` | stage and app background (asphalt) |
| Sheet | `#181412` | the composed sheet the AI fills |
| Raised | `#261F1C` | cards, inputs and chips on the sheet |
| Ink | `#F4EFEA` | text and primary buttons |
| On ink | `#120E0C` | text on a primary button |
| Graphite | `#A69C94` | secondary text (6.1:1 on Raised) |
| Hairline | `#3A322D` | borders and dividers |
| Signal | `#FF5F00` | SIXT orange. Action and "heads up" only, never decoration |
| Signal ink | `#FF7A2F` | orange for text (6.3:1 on Raised) |
| On signal | `#120E0C` | text on orange: white only reaches 3:1, so it fails AA |
| Night | `#070605` | key screen only, darker than Studio so the lights still go out |

- **Type:** one family, Archivo (Google Fonts, width axis 62–125%). It's a free stand-in for SIXT's Helvetica Now, which is licensed to sixt.com only, so never copy their font files.
  - **Headline** (`font-headline`): Archivo at 75% width, Black 900, sentence case, line height 0.96. It's SIXT's Display Condensed Black weight without the caps, so it doesn't fight the lowercase logo. Use it for the home hero and page titles only, one per screen.
  - **Display** (`font-display`): Archivo at 87.5% width, semibold. Use it for card titles, prices and numbers (`tnum`), with tracking no tighter than -0.015em.
  - **UI and body** (`font-sans`): Archivo at normal width.
  - The logo stays Lexend Black outlines. It's a drawing, not set type, the same way SIXT's wordmark isn't Helvetica.
  - No all-caps labels or headlines.
  - No eyebrow labels above headings.
- **Layout:** a phone column, max 430px, centred on desktop. The 3D stage takes the top ~42% and the sheet slides up over it. Text is left-aligned. Primary actions sit at the bottom, in the thumb zone.
- **Radius hierarchy:** the sheet 28px, cards 20px, chips fully round. There's no shared soft shadow on everything; elevation comes only from the sheet edge.

## Principles

1. **AI proposes, Lukas decides.** Everything the AI inferred is a chip he can tap. Every option can be swapped.
2. **One price, all-in.** A single big number, with "what's in it" one tap away. The under-23 fee is always shown, never hidden.
3. **Protection in trip words.** Show "stone chip on the pass: covered", not product names.
4. **Spend boldness once.** Orange marks the action. The car is the image. Everything else stays quiet.

## Voice

Lukas is 22, rents twice a year and is scared of hidden costs. The app should sound like a friend who works at SIXT.

- Sentence case, short, second person, plain verbs. No exclamation marks, no emojis, no "insurance package" or other jargon.
- Same words everywhere: **trip**, **cover**, **all-in**, **key**.
- **CTAs:**
  - Input: `Plan my trip`
  - Plan: `Show my options`
  - Offer: `Take this one`
  - Confirm: `Swipe to book`
  - Key: `Unlock`
- **Loading copy** names what is actually happening ("Reading your trip", "Matching cars to your route"). It doesn't joke.
- **Errors:** what happened and what to do next. No apologies.
