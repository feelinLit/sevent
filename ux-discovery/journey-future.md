# Sevent: two user journeys (2030)

> **Persona:** Lena, 22, lives in Munich, rents rarely and each time for a different trip ([personas.md](personas.md)). **Today's version:** [journey-current.md](journey-current.md).
> 🎙️ = voice · 🎬 = video link · 🧩 = generative UI (the AI picks components from a fixed catalog and fills them) · 👥 = prediction from Lena's network.
> **Built** = in the app or in a recorded fixture today. `[H]` = design bet, not built yet.

Both journeys run through the same app and the same component catalog. Only the way the trip starts differs: in one Lena **speaks** it, in the other she **shares a YouTube Short**. The planning screen and the three options come out different because the trips are different, not because the screens were designed separately.

---

## Journey 1 · 🎙️ "Moving across town on Saturday": voice

**Situation:** Lena is moving flats on Saturday. She's carrying boxes down the stairs, with no free hand and no patience for a form. She doesn't know which van she needs, or for how long.

| # | Step | What Lena does | What Sevent does | What Lena sees |
|---|---|---|---|---|
| 1 | **Speak** | Taps the mic and says *"Moving across town on Saturday."* | Opens a full-screen listener and transcribes live. **Built** | The page blurs, a circle shows a wave that follows her voice, and her words appear under it. "Pause when you're done, or tap the tick." |
| 2 | **Understood** | Glances at it. One tap would correct anything that's wrong | Turns the sentence into a move: within Munich, Sat 5 Dec, about 6 hours, bulky furniture. Rented **by the hour**, not by the day. **Built** (fixture) | 🧩 **Understood** tiles: Moving day · When · Duration · Load. The load tile is flagged as a heads-up |
| 3 | **Plan** | Answers three controls with her thumb | Asks only what matters for a move. **Built** (fixture) | 🧩 **ChoiceChips** "What's the biggest thing you're moving?" (A sofa / A bed or wardrobe / Mostly boxes) · 🧩 **YesNo** "Want blankets, straps and a hand truck?" · 🧩 **ChoiceChips** "How much cover do you want?" (Smart · you pay max €300 / Worry-free · covers loading damage / Basic · you pay max €1,500) |
| 4 | **Correct** | Says or types *"actually, it's about six hours"* | Rebuilds the plan around the new time. **Built** (fixture) | The tiles update and the questions are reworded |
| 5 | **Three options** | Compares the three and picks one | Picks the car that fits a sofa, then varies the package around it. 👥 Lifts the option a friend took on this kind of trip `[H]` | See the options below |
| 6 | **Confirm** | Swipes | Money moves only on her swipe. **Built** | The key appears on the phone |

### The three options generated for this trip

🧩 **OfferDeck** "Three ways to move your sofa": three **OptionCards**. Each card holds a car, cover, extras, three risks in trip terms and an all-in price.

| | Best fit · 👥 | Lowest cost | Total peace |
|---|---|---|---|
| **Car** | Iveco Daily, 12 m³ cargo van | Iveco Daily | Iveco Daily |
| **Price** | By the hour (€19/h, never more than the day rate) | By the hour | By the hour |
| **Cover** | Smart | Basic | Worry-free |
| **Extras** | Moving blankets + straps, hand truck | Moving blankets + straps | Blankets + straps, hand truck, key shared with a friend |
| **Why (one line)** | "The van fits your sofa, and Smart cover is what you asked for." | "Same van and sofa space, with lighter cover and fewer extras." | "Nothing to pay for damage, and a friend can share the key." |
| **Risks shown** | Dent from a tight Munich garage turn ✓ · cracked windscreen from road grit ✓ · sofa scuffs the van's inner walls ✗ | All three not covered | All covered, including the sofa scuffing the walls |
| **👥 Network** `[H]` | **"Nadia moved flats with this in October."** | | |

All three options are the same van, and that's deliberate: only one car in the fleet fits a 3-seat sofa. So the GenUI keeps the car fixed and varies cover and extras instead, and each card's risks show what that choice means for this move. Everything except the network row comes from the recorded fixture.

**Why the network lifts it:** Nadia is in Lena's network and moved flats with the same van and package recently. Moving is something Lena does once every few years, so she has no experience to judge by. A friend's real choice is the most useful hint she can get. The matching card gets the badge and moves to first place. Lena still sees all three options and decides herself.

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

| | 🎙️ Voice: moving across town | 🎬 YouTube Short: Dolomites |
|---|---|---|
| **Starts from** | One spoken sentence | A video Lena was already watching |
| **First question** | None, because the sentence has place and date | "When?", because a video has no date |
| **Trip type** | A few hours in the city with a bulky load | Two days, 760 km, snow on mountain passes |
| **Car** | Iveco Daily cargo van, rented **by the hour** | BMW M4 coupe or Mercedes Vito, rented **by the day** |
| **🧩 Understood tiles** | Moving day · When · Duration · Load | When · Where · Driving · Road |
| **🧩 Planning controls** | Biggest-item chips (sofa / bed / boxes), moving gear yes/no, cover chips | Climbing-gear chips, a long-drive slider, winter tyres + chains |
| **🧩 How the options differ** | Same van, three packages: cover and extras vary | Different cars for different priorities |
| **🧩 Option tags** | Best fit / Lowest cost / Total peace | Long drive / Room for the crew / Worry-free passes |
| **👥 Friend's choice** | Nadia moved flats in October → Best fit | Sofia, Dolomites in May → Long drive |
| **Ends at** | Key on the phone | Key on the phone |

**Same catalog, different screens.** Neither screen was designed in advance. The AI picked the components and wrote their content for the trip: a cargo van by the hour for one, a coupe by the day for the other. **The network decides which option comes first.** Lena still chooses and still swipes herself.

---

## Before the demo

- **Friend badge** `[H]`: it isn't built. In `web/src/lib/mock-users.ts`, Sofia already has the trip we cite ("Dolomites trailhead", May 2026, BMW M4). Nadia has no van move yet, so add one in Munich (Oct 2026, `van`). A rental also has no route and there is no friend list. To show the badge, add a `route` to those rentals and a `friends` list on Lena, then match on the route and trip type when composing options.
- **Moving-day fixture:** the recorded plan sets the destination to "Munich Airport", so one option lists a "flat tyre on the airport road" risk. Re-record it (`RECORD_FIXTURES=1`) before the demo, or leave that risk out of the slides.
- **Dolomites offer:** only the plan is recorded. The three options above are the target `[H]`, so record the offer once the friend badge exists.
