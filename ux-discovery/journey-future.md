# SIXT "Burn the funnel": 2030 journey, AI-native (Step 3)

> **Persona:** Lena, 22, rents rarely and each time for a different trip, and is the only driver ([personas.md](personas.md)).
> **Scope:** the renting process only, from the trigger to the key on the phone (stages 1–5). Pickup, the trip and the return are out of scope for now.
> **Today's version:** [journey-current.md](journey-current.md).
> 🤖 = AI touchpoint · 🧩 = generative UI (the AI picks components from a catalog and fills them) · 💬 = conversation instead of a form.
> `[H]` = hypothesis or design bet. `[S#]` = sourced, see [Sources](#sources).

## The idea in one line

**Lena says where and when. SIXT understands the trip and answers with three rentals built for it. No funnel, no checkout: one swipe and the key is on the phone.**

What we assume about 2030 (design bets, not facts):
- **Trust:** AI is trusted to decide routine choices, the way a maps app is trusted to pick the route today `[H]`. Today only 7% of Gen Z would let AI book a trip [S1]; that's our "before" slide.
- **Licence:** the EU mobile driving licence must be available and recognised in all member states by the end of 2030 [S2]. Identity and licence checks become one tap in the wallet.
- **Car and payment:** cars open with a phone key, and payment is a wallet confirmation `[H]` (we haven't checked what SIXT offers today).

## Emotion curve: 2030

```mermaid
journey
  title Lena's rental in 2030 (emotion 1 = low, 5 = high)
  section Outside SIXT
    Trigger and inspiration - TikTok, picks a date: 5: Lena
  section With SIXT
    Tell the trip - one sentence with place and date: 5: Lena
    Planning - a few taps, no typing: 4: Lena, AI
    Offer - three options that fit the trip: 5: Lena, AI
    Confirm - one swipe, key arrives: 5: Lena
```

Today the curve falls from 5 to 2 as soon as Lena reaches SIXT. In 2030 it stays high: **the four funnel steps become one planning screen, three options and a swipe.**

## Stage by stage

Every row is a design bet `[H]`.

| Stage | 2030: what happens | 🤖 What the AI does · how Lena stays in control | 🧩 What Lena sees | What SIXT gains |
|---|---|---|---|---|
| **1 · Trigger & inspiration** *(outside SIXT)* | Lena sees a place on TikTok and decides on a date. SIXT isn't involved, and doesn't need to be | — | — | — |
| **2 · Tell the trip** | 💬 Lena types or says one sentence with the place and the date: *"Alpine lake, Saturday to Sunday."* | 🤖 Works out the trip conditions in the background (see [What the AI reads from one sentence](#what-the-ai-reads-from-one-sentence)) | One input box | Lena starts from the trip, not from a car class |
| **3 · Planning** | The AI shows what it understood and asks only what it can't infer, **as UI controls, not prose** | 🤖 Chooses which questions matter for *this* trip and which components to show · Lena can correct anything it understood with one tap | 🧩 A **"what I understood" row** (dates, route, conditions) plus 1–3 **question controls** (chips, a slider, a toggle) | Lena gets to the offer with a few taps instead of 4 steps of forms |
| **4 · Offer** *(replaces offer list → packages → add-ons)* | **Three options**, each a complete rental for this trip: car + cover + extras + all-in price | 🤖 Builds three distinct options (e.g. best fit / cheapest that works / most comfortable), each with a **one-line why** · Lena picks one and can still swap a part with one tap | 🧩 **3 option cards**, each with a car, a cover explainer in trip terms, the relevant extras and an all-in price | Lena has a real choice without a funnel. Protection sells because it's explained, so upselling feels like help |
| **5 · Confirm** *(replaces checkout)* | A swipe or Face ID. No form | Money moves only on Lena's explicit confirm | The **digital key** appears on the phone straight away | Conversion without drop-off at checkout; the journey ends at the car, not at an email |

**Control principle:** *the AI proposes, Lena decides.* Lena can see and correct what the AI understood, chooses between three options, can change any part with one tap, and money moves only on an explicit confirm.

## What the AI reads from one sentence

From *"Alpine lake, Saturday to Sunday"* plus Lena's profile. All `[H]`; which data sources the prototype uses gets decided when we build.

| Signal | Comes from | Changes in the offer |
|---|---|---|
| Distance and drive time | Place + Lena's location | Car class, fuel or charging range, price |
| Road type (mountain pass, gravel parking, motorway) | Route | Car choice; cover for stone chips and the windscreen |
| Weather and snow on the route | Dates + route | Winter tyres or snow chains; 4×4 as an option |
| Season, weekend, holidays | Dates | Price, availability |
| Past rentals | Lena's history | Defaults, e.g. preferring small cars or full cover |

The same signals are saved with the trip, so later suggestions get better (e.g. "last time you took full cover in the mountains").

## Generative UI: the component catalog

The AI doesn't write prose replies. It **picks components from a fixed catalog and fills them with data**, so every trip gets a different screen made from the same building blocks.

| Component | Used in | What it shows |
|---|---|---|
| **Trip input** | 2 | One text or voice box |
| **Understood row** | 3 | Chips for dates, route, distance and conditions (e.g. "snow likely"); tap one to correct it |
| **Choice chips** | 3 | One question with 2–4 answers (e.g. "Luggage?": backpack / suitcase / skis) |
| **Slider** | 3 | A trade-off (e.g. price ↔ comfort) |
| **Toggle** | 3 | A yes/no question (e.g. "Bringing a dog?") |
| **Size check** | 3, 4 | "Does it fit?" for a named item (e.g. a sofa) |
| **Option card** | 4 | Car + why + cover + extras + all-in price |
| **Cover explainer** | 4 | What could go wrong on this trip, and what's covered |
| **Extras chips** | 4 | Only the extras that matter for this trip |
| **Price** | 4 | All-in total, per trip or per hour |
| **Swipe to confirm** | 5 | Confirm, then the key appears |

## Same input box, different trips

This is the core of the "not linear" demo: one sentence in, a different planning screen and different options out.

| | Weekend getaway | Christmas at home | Moving flats |
|---|---|---|---|
| **Lena says** | "Alpine lake, Saturday to Sunday" | "Home for Christmas, 400 km, 23rd to 27th" | "Moving across town on Saturday" |
| **Understood row** | 2 days · mountain road · snow likely | 4 days · motorway · winter conditions | A few hours · city |
| **Planning asks** | Luggage? (chips) | Luggage? (chips) · price ↔ comfort (slider) | Biggest item? (chips) → size check |
| **Option A** | Compact with winter tyres + windscreen cover | Comfortable estate with winter tyres | Van that fits the sofa, hourly |
| **Option B** | Small car + snow chains, basic cover | Compact, basic cover | Smaller van, two trips |
| **Option C** | Compact SUV with 4×4, full cover | Premium car, full cover | Large van + loading-damage cover |
| **Ends at** | Key on the phone | Key on the phone | Key on the phone |

All cells are `[H]`. Which cars, cover and extras SIXT actually offers has to be checked against real SIXT products before the pitch.

## Gap analysis: today → 2030

| Stage | Today | 2030 | Gap | Demo priority |
|---|---|---|---|---|
| 1 Trigger & inspiration | TikTok, outside SIXT | Unchanged, outside SIXT | None | — |
| 2 Tell the trip | Pick a branch, dates and times in a form | One sentence with place and date | Turning a sentence into trip conditions | **High** |
| 3 Planning | Googling the rules; working out alone what's needed | "What I understood" + 1–3 taps | A generative UI from the catalog | **High** |
| 4 Offer | Offer list → packages → add-ons: jargon, a climbing price | Three complete options with the reasons shown | Composing options from the trip conditions | **High (hero)** |
| 5 Confirm | A checkout form and a price shock; ends at an email | One swipe; ends with a key | Wallet confirm + digital key | Medium (can be mocked) |

**Suggested demo scope (to decide in Step 4):** stages 2–5 live, as **two trips side by side** (weekend getaway vs moving flats). The same input box produces a different planning screen and three different options, and each ends with a key on the phone.

---

## Sources

- **[S1]** Contiki, *Voice of a Generation* (Feb 2025), via Travel Market Report: 7% of Gen Z would trust AI to book their trip. [travelmarketreport.com](https://www.travelmarketreport.com/packaged-travel/articles/gen-z-doesnt-trust-ai-travel-booking-contiki-report)
- **[S2]** European Commission (25 Nov 2025): the revised EU driving licence rules have entered into force. Member states must introduce and mutually recognise a mobile driving licence by the end of 2030 at the latest. [transport.ec.europa.eu](https://transport.ec.europa.eu/news-events/news/modernised-eu-rules-driving-licences-and-driving-disqualifications-enter-force-2025-11-25_en) · [European Parliament press release](https://www.europarl.europa.eu/news/en/press-room/20251016IPR30947/modernising-eu-driving-rules-to-increase-road-safety)
