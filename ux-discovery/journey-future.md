# Sevent: two user journeys (2030)

> **Persona:** Lukas, 22, lives in Munich, rents rarely and each time for a different trip ([personas.md](personas.md)). **Today's version:** [journey-current.md](journey-current.md).
> 🎙️ = voice · 🎬 = video link · 🧩 = generative UI (the AI picks components from a fixed catalog and fills them) · 👥 = prediction from Lukas's network.
> **Built** = in the app or in a recorded fixture today. `[H]` = design bet, not built yet.

Both journeys run through the same app and the same component catalog. Only the way the trip starts differs: in one Lukas **speaks** it, in the other he **shares a YouTube Short**. The planning screen and the three options come out different because the trips are different, not because the screens were designed separately.

---

## Journey 1 · 🎙️ "Moving across town on Saturday": voice

**Situation:** Lukas is moving flats on Saturday. He's carrying boxes down the stairs, with no free hand and no patience for a form. He doesn't know which van he needs, or for how long.

| # | Step | What Lukas does | What Sevent does | What Lukas sees |
|---|---|---|---|---|
| 1 | **Speak** | Taps the mic and says *"Moving across town on Saturday."* | Opens a full-screen listener and transcribes live. **Built** | The page blurs, a circle shows a wave that follows his voice, and his words appear under it. "Pause when you're done, or tap the tick." |
| 2 | **Understood** | Glances at it. One tap would correct anything that's wrong | Turns the sentence into a move: within Munich, Sat 5 Dec, about 6 hours, bulky furniture. Rented **by the hour**, not by the day. **Built** (fixture) | 🧩 **Understood** tiles: Moving day · When · Duration · Load. The load tile is flagged as a heads-up |
| 3 | **Plan** | Answers three controls with his thumb | Asks only what matters for a move. **Built** (fixture) | 🧩 **ChoiceChips** "What's the biggest thing you're moving?" (A sofa / A bed or wardrobe / Mostly boxes) · 🧩 **YesNo** "Want blankets, straps and a hand truck?" · 🧩 **ChoiceChips** "How much cover do you want?" (Smart · you pay max €300 / Worry-free · covers loading damage / Basic · you pay max €1,500) |
| 4 | **Correct** | Says or types *"actually, it's about six hours"* | Rebuilds the plan around the new time. **Built** (fixture) | The tiles update and the questions are reworded |
| 5 | **Three options** | Compares the three and picks one | Picks the car that fits a sofa, then varies the package around it. 👥 Badges the option a friend took on this kind of trip. **Built** | See the options below |
| 6 | **Confirm** | Swipes | Money moves only on his swipe. **Built** | The key appears on the phone |

### The three options generated for this trip

🧩 **OfferDeck** "Three ways to move your sofa": three **OptionCards**. Each card holds a car, cover, extras, three risks in trip terms and an all-in price.

| | Best fit | Lowest cost | Total peace · 👥 |
|---|---|---|---|
| **Car** | Iveco Daily, 12 m³ cargo van | Iveco Daily | Iveco Daily |
| **Price** | By the hour (€19/h, never more than the day rate) | By the hour | By the hour |
| **Cover** | Smart | Basic | Worry-free |
| **Extras** | Moving blankets + straps, hand truck | Moving blankets + straps | Blankets + straps, hand truck, key shared with a friend |
| **Why (one line)** | "The van fits your sofa, and Smart cover is what you asked for." | "Same van and sofa space, with lighter cover and fewer extras." | "Nothing to pay for damage, and a friend can share the key." |
| **Risks shown** | Dent from a tight Munich garage turn ✓ · cracked windscreen from road grit ✓ · sofa scuffs the van's inner walls ✗ | All three not covered | All covered, including the sofa scuffing the walls |
| **👥 Network** | | | **"Julian took this in October" · Brother's move across Munich** |

All three options are the same van, and that's deliberate: only one car in the fleet fits a 3-seat sofa. So the GenUI keeps the car fixed and varies cover and extras instead, and each card's risks show what that choice means for this move. Everything in the table comes from the recorded fixture, and the badge shows on it in the app today.

**Why the network lifts it:** Julian is in Lukas's network and helped his brother move across Munich in October, with the same van, Worry-free cover, blankets, hand truck and a key shared with a helper. Moving is something Lukas does once every few years, so he has no experience to judge by. A friend's real choice is the most useful hint he can get. The card that matches his van, cover and extras gets the badge, even though it's the third and dearest option, and tapping it opens his profile. The friend doesn't reorder the cards. He points at the one he trusted. Lukas still sees all three options and decides himself.

---

## Journey 2 · 🎬 A YouTube Short becomes a trip: video

**Situation:** Lukas is scrolling YouTube Shorts in bed. Snowy Alpine peaks above a turquoise lake: Eibsee, under the Zugspitze. He thinks *"I want that."* In today's journey this inspiration happens outside SIXT and he has to translate it into a form himself. Here **the inspiration is the input**.

| # | Step | What Lukas does | What Sevent does | What Lukas sees |
|---|---|---|---|---|
| 1 | **Share** | Taps Share → **Sevent** in the share sheet (Android). On iPhone he pastes the link into the input box | Opens the link and starts reading the video. **Built** (installable app with a share target; paste works everywhere) | 🎬 A video card reading "Watching the video", with a pulsing thumbnail |
| 2 | **Video read** | Nothing to type | Reads the place from the frames, caption and hashtags, and writes the sentence for him. **Built** | 🎬 Card: "From the Short · **Eibsee** · Bavaria · Snowy Alpine peaks above a turquoise lake". The input box is filled: *"Eibsee in the Bavarian Alps, winter day trip"* |
| 3 | **When?** | Taps **This weekend** | A video has no date, so this is the only question it asks first. **Built** | Chips: This weekend / Next weekend / Sat to Sun |
| 4 | **Understood** | Checks it | A day trip on Sat 5 Dec, about 100 km each way, snow likely near the lake. **Built** (fixture) | 🧩 **Understood** tiles: Where · When · Driver · Roads. The roads tile is flagged as a heads-up |
| 5 | **Plan** | Answers two controls | The questions come from *this* video: a winter lake and mountain roads. **Built** (fixture) | 🧩 **ChoiceChips** "Taking any gear along?" (Just a bag / Hiking gear / Skis or snowboard) · 🧩 **TradeoffSlider** "What matters more on the drive?" |
| 6 | **Three options** | Picks the one his friend took | Composes three rentals for snowy mountain roads. 👥 Badges the option a friend took on this route, and the offer model is told about it so that exact option is among the three. **Built** | See the options below |
| 7 | **Confirm** | Swipes | **Built** | The key appears on the phone |

### The three options generated for this trip

🧩 **OfferDeck** "Three ways to Eibsee": the card tags are written for the trip too, not a fixed set.

| | Best fit · 👥 | Smart saver | Total comfort |
|---|---|---|---|
| **Car** | BMW M4 | Mercedes Vito | BMW M4 |
| **Cover** | Smart | Basic | Worry-free |
| **Extras** | Winter tyres, snow chains | Winter tyres | Winter tyres, snow chains, unlimited km |
| **Risks shown** | Chip from grit on the mountain road · tyre damage on icy gravel · scrape in the busy car park | | |
| **👥 Network** | **"Nadia took this in September" · Eibsee and Garmisch weekend** | | |

The headline, tags, cover, extras and risks are from the recorded fixture. The cars are `[H]`: the recording used an SUV and a sedan, which have both left the fleet, so the recording needs redoing (see below). With the network hint, the re-recorded Best fit should be Nadia's BMW M4 with Smart cover and winter tyres.

**Why the network lifts it:** Nadia, in Lukas's network, drove a BMW M4 to Eibsee and Garmisch in September. Same lake, same roads. Sevent shows that as social proof on the matching card, rather than as a generic "popular choice".

---

## What the two journeys show side by side

| | 🎙️ Voice: moving across town | 🎬 YouTube Short: Eibsee |
|---|---|---|
| **Starts from** | One spoken sentence | A video Lukas was already watching |
| **First question** | None, because the sentence has place and date | "When?", because a video has no date |
| **Trip type** | A few hours in the city with a bulky load | A day in the mountains, snow on the road |
| **Car** | Iveco Daily cargo van | BMW M4 coupe or Mercedes Vito |
| **🧩 Understood tiles** | Moving day · When · Duration · Load | Where · When · Driver · Roads |
| **🧩 Planning controls** | Biggest-item chips (sofa / bed / boxes), moving gear yes/no, cover chips | Gear chips (bag / hiking / skis), price ↔ comfort slider |
| **🧩 How the options differ** | Same van, three packages: cover and extras vary | Different cars for different priorities |
| **🧩 Option tags** | Best fit / Lowest cost / Total peace | Best fit / Smart saver / Total comfort |
| **👥 Friend's choice** | Julian, his brother's move in October → Total peace (third card) | Nadia, Eibsee in September → Best fit |
| **Ends at** | Key on the phone | Key on the phone |

**Same catalog, different screens.** Neither screen was designed in advance. The AI picked the components and wrote their content for the trip: a cargo van for one, a coupe for the other. **The network shows which option a friend took.** Lukas still chooses and still swipes himself.

---

## How the friend badge works

- **Data:** Lukas has a `friends` list in `web/src/lib/mock-users.ts`. A friend's rental can carry `kind`, `places`, `cover` and `extras`. Julian's "Brother's move across Munich" and Nadia's "Eibsee and Garmisch weekend" carry them.
- **Match** (`web/src/lib/network.ts`): a friend's rental matches when it has the same trip kind as Lukas's trip and one of its places appears in what he said or what the AI understood. The badge goes on the one option with the friend's car, preferring the same cover, then the most shared extras. No option with that car means no badge, so it never points at a different car.
- **Hint:** the offer route tells the model about the friend's pick, so that exact car, cover and extras appear as one of the three options when they work for the trip, in their usual place (best fit, cheapest, most comfortable).
- **Badge:** shown on top of the matching card with the friend's initials, "Nadia took this in September" and the trip name. Tapping it opens the friend's profile.

## Before the demo

- **Re-record the Eibsee offer.** Its recording uses cars that have left the fleet, so in replay mode the three cards render empty (on main too). Run the server with the live key and `RECORD_FIXTURES=1`, then go through the Eibsee Short once. The new recording will include the network hint.
- **Moving-day plan:** the recording sets the destination to "Munich Airport", so one option lists a "flat tyre on the airport road" risk. Re-record it in the same pass, or leave that risk out of the slides.
