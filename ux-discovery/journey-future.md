# Sevent: two user journeys (2030)

> **Persona:** Lena, 22, lives in Munich, rents rarely and each time for a different trip ([personas.md](personas.md)). **Today's version:** [journey-current.md](journey-current.md).
> 🎙️ = voice · 🎬 = video link · 🧩 = generative UI (the AI picks components from a fixed catalog and fills them) · 👥 = prediction from Lena's network.
> **Built** = in the app or in a recorded fixture today. `[H]` = design bet, not built yet.

Both journeys run through the same app and the same component catalog. Only the way the trip starts differs: in one Lena **speaks** it, in the other she **shares a YouTube Short**. The planning screen and the three options come out different because the trips are different, not because the screens were designed separately.

---

## Journey 1 · 🎙️ "Alpine lake, Saturday to Sunday": voice

**Situation:** it's Thursday evening, and Lena wants to get out of the city at the weekend. She's on the U-Bahn, holding her phone in one hand. Typing out a form isn't going to happen.

| # | Step | What Lena does | What Sevent does | What Lena sees |
|---|---|---|---|---|
| 1 | **Speak** | Taps the mic and says *"Alpine lake, Saturday to Sunday."* | Opens a full-screen listener and transcribes live. **Built** | The page blurs, a circle shows a wave that follows her voice, and her words appear under it. "Pause when you're done, or tap the tick." |
| 2 | **Understood** | Glances at it. One tap would correct anything that's wrong | Turns the sentence into a trip: Munich → Tegernsee, Sat 5 – Sun 6 Dec, ~60 km each way, snow likely. **Built** (fixture) | 🧩 **Understood** tiles: When · From · To · Driving · Weather. The weather tile is flagged as a heads-up |
| 3 | **Plan** | Answers three controls with her thumb | Asks only what it can't infer for *this* trip. **Built** (fixture) | 🧩 **ChoiceChips** "What are you bringing?" (Just a bag / Skis or bikes / Lots of luggage) · 🧩 **TradeoffSlider** Lower price ↔ More comfort · 🧩 **YesNo** "Add winter grip for the mountain roads?" |
| 4 | **Correct** | Says or types *"actually, my dad is driving"* | Rebuilds the plan with the new driver and a new route length. **Built** (fixture) | The tiles update with "Driver: Your dad", and the questions are reworded for him |
| 5 | **Three options** | Compares the three and picks one | Composes three complete rentals, each with a one-line reason. 👥 Lifts the option a friend took on this route `[H]` | See the options below |
| 6 | **Confirm** | Swipes | Money moves only on her swipe. **Built** | The key appears on the phone |

### The three options generated for this trip

🧩 **OfferDeck** "Three ways to reach Tegernsee": three **OptionCards**. Each card holds a car, cover, extras, three risks in trip terms and an all-in price.

| | Best fit · 👥 | Lowest cost | Most comfortable |
|---|---|---|---|
| **Car** | BMW M4 | Mercedes Vito | BMW M4 |
| **Cover** | Smart | Basic | Worry-free |
| **Extras** | Winter tyres, snow chains | Winter tyres, snow chains | Winter tyres, snow chains, key shared with a friend |
| **Why (one line)** | "Grip and a quiet ride for snowy lakeside roads." | "Roomy and simple, with winter grip for the snow." | "Same calm ride, with zero to pay whatever happens." |
| **Risks shown** | Chip from grit on the mountain road · flat tyre on a snowy bend · dent in a lakeside car park | | |
| **👥 Network** `[H]` | **"Nadia took this to the lake in September."** | | |

Tags, cover, extras and the risks are from the recorded fixture. The fixture's cars were a sedan for Best fit and Most comfortable, but the sedan has since left the fleet. The BMW M4 and the reworded "why" lines are `[H]` until the fixture is re-recorded.

**Why the network lifts it:** Nadia is in Lena's network and rented in Munich recently on a mountain trip. When a friend made the same choice on the same route, that is a stronger signal than any ranking SIXT could make up. So the card that matches her choice gets the badge and moves to first place. Lena still sees all three options and decides herself.

---

## Journey 2 · 🎬 A YouTube Short becomes a trip: video

**Situation:** Lena is scrolling YouTube Shorts in bed. Two people on a chairlift over green meadows, Dolomite peaks behind them, *#viaferrata*. She thinks *"I want that."* In today's journey this inspiration happens outside SIXT and she has to translate it into a form herself. Here **the inspiration is the input**.

| # | Step | What Lena does | What Sevent does | What Lena sees |
|---|---|---|---|---|
| 1 | **Share** | Taps Share → **Sevent** in the share sheet (Android). On iPhone she pastes the link into the input box | Opens the link and starts reading the video. **Built** (installable app with a share target; paste works everywhere) | 🎬 A video card reading "Watching the video", with a pulsing thumbnail |
| 2 | **Video read** | Nothing to type | Reads the place from the frames, caption and hashtags, and writes the sentence for her. **Built** | 🎬 Card: "From the Short · **Dolomites** · South Tyrol and Veneto, Italy". The input box is filled: *"Dolomites via ferrata and mountain road trip"* |
| 3 | **When?** | Taps **This weekend** | A video has no date, so this is the only question it asks first. **Built** | Chips: This weekend / Next weekend / Sat to Sun |
| 4 | **Understood** | Checks it | Munich → Dolomites, Sat 28 – Sun 29 Nov, ~380 km each way, snow on the passes, climbing gear. **Built** (fixture) | 🧩 **Understood** tiles: When · Where · Driving · Road. The road tile is flagged as a heads-up |
| 5 | **Plan** | Answers three controls | The questions come from *this* video: climbing gear, a long drive and snow. **Built** (fixture) | 🧩 **ChoiceChips** "What are you bringing?" (Climbing bag / Bag plus bigger gear / Just a backpack) · 🧩 **TradeoffSlider** "On the long drive, what matters more?" · 🧩 **YesNo** "Add winter tyres and snow chains?" |
| 6 | **Three options** | Picks the one her friend took | Composes three rentals for 760 km of mountain driving. 👥 Lifts the option a friend took on this route `[H]` | See the options below |
| 7 | **Confirm** | Swipes | **Built** | The key appears on the phone |

### The three options generated for this trip

🧩 **OfferDeck** "Three ways into the Dolomites" `[H]`: the card tags are written for the trip too, not a fixed set.

| | Long drive · 👥 | Room for the crew | Worry-free passes |
|---|---|---|---|
| **Car** | BMW M4 | Mercedes Vito | BMW M4 |
| **Cover** | Smart | Basic | Worry-free |
| **Extras** | Winter tyres, snow chains, unlimited km | Winter tyres, snow chains, roof box | Winter tyres, snow chains, unlimited km, key shared with a friend |
| **Why (one line)** | "Fast and steady for 380 km each way, with grip for the passes." | "Four climbers and their gear, split four ways." | "Swap drivers on the way, and pay nothing if a pass bites." |
| **Risks shown** | Stone chip on the pass · ice on the switchbacks · scrape at a trailhead car park | | |
| **👥 Network** `[H]` | **"Sofia took this to the Dolomites in May."** | | |

**Why the network lifts it:** Sofia, in Lena's network, rented a BMW M4 for her Dolomites trailhead trip in May. Same mountains, same kind of trip. Sevent shows that as social proof on the matching card rather than as a generic "popular choice".

---

## What the two journeys show side by side

| | 🎙️ Voice | 🎬 YouTube Short |
|---|---|---|
| **Starts from** | One spoken sentence | A video Lena was already watching |
| **First question** | None, because the sentence has place and date | "When?", because a video has no date |
| **🧩 Understood tiles** | When · From · To · Driving · Weather | When · Where · Driving · Road |
| **🧩 Planning controls** | Luggage chips (bag / skis / suitcases), price ↔ comfort, winter grip | Climbing-gear chips, a long-drive slider, winter tyres + chains |
| **🧩 Option tags** | Best fit / Lowest cost / Most comfortable | Long drive / Room for the crew / Worry-free passes |
| **👥 Friend on this route** | Nadia, lake trip in September → Best fit | Sofia, Dolomites in May → Long drive |
| **Ends at** | Key on the phone | Key on the phone |

**Same catalog, different screens.** Neither screen was designed in advance. The AI picked the components and wrote their content for the trip. **The network decides which option comes first.** Lena still chooses and still swipes herself.

---

## Before the demo

- **Friend badge** `[H]`: it isn't built. The mock users in `web/src/lib/mock-users.ts` have the trips we cite (Nadia's "Bavaria autumn trip", Sep 2026, BMW M4, and Sofia's "Dolomites trailhead", May 2026, BMW M4), but a rental has no route and there is no friend list. To show it, add a `route` to those rentals, plus a `friends` list on Lena, and match on the route when composing options.
- **Tegernsee offer fixture:** the recorded offer still names a sedan that has since left the fleet. Re-record it (`RECORD_FIXTURES=1`) so the cards show the BMW M4 and the Vito as above.
- **Dolomites offer:** only the plan is recorded. The three options above are the target `[H]`, so record the offer once the friend badge exists.
