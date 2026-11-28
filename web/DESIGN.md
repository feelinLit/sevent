# Sevent: design and voice, v1

## Concept: "studio by day, key at night"

The car is the hero, shot on a seamless concrete-grey studio backdrop, like a configurator rather than a chat app.
The AI does not talk in bubbles: it **composes the screen** below the car, like a bottom sheet in a maps app. That matches the persona bet that Lena trusts AI the way she trusts a maps app with the route.
The one orchestrated moment comes at the end. After the swipe the studio lights go out, the screen turns to night, and the key glows orange.

## Tokens

| Name | Hex | Use |
|---|---|---|
| Studio | `#E6E6E2` | backdrop behind the car, app background |
| Sheet | `#F6F6F4` | the composed sheet the AI fills |
| Ink | `#17150F` | text, primary buttons |
| Graphite | `#6B6860` | secondary text |
| Signal | `#FF5F00` | SIXT-adjacent orange. Action and "heads up" only, never decoration |
| Night | `#121417` | key screen only |

- **Type:** Bricolage Grotesque for display, prices and numbers (tabular, tight tracking), and Instrument Sans for UI and body.
  - No all-caps labels.
  - No eyebrow labels above headings.
- **Layout:** a phone column, max 430px, centred on desktop. The 3D stage takes the top ~42% and the sheet slides up over it. Text is left-aligned. Primary actions sit at the bottom, in the thumb zone.
- **Radius hierarchy:** the sheet 28px, cards 20px, chips fully round. There's no shared soft shadow on everything; elevation comes only from the sheet edge.

## Principles

1. **AI proposes, Lena decides.** Everything the AI inferred is a chip she can tap. Every option can be swapped.
2. **One price, all-in.** A single big number, with "what's in it" one tap away. The under-23 fee is always shown, never hidden.
3. **Protection in trip words.** Show "stone chip on the pass: covered", not product names.
4. **Spend boldness once.** Orange marks the action. The car is the image. Everything else stays quiet.

## Voice

Lena is 22, rents twice a year and is scared of hidden costs. The app should sound like a friend who works at SIXT.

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
