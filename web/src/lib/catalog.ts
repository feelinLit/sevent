import { defineCatalog } from "@json-render/core";
import { schema } from "@json-render/react/schema";
import { z } from "zod";
import { COVER_IDS, EXTRA_IDS, VEHICLE_IDS, fleetForPrompt } from "./fleet";
import { PLACE_NAMES } from "./manual-trip";

/* ------------------------------------------------------------------ */
/* Planning: "what I understood" + 1–3 question controls               */
/* ------------------------------------------------------------------ */

export const planCatalog = defineCatalog(schema, {
  components: {
    PlanScreen: {
      props: z.object({
        title: z.string().describe("The trip in 2–4 words, Lukas's vibe, e.g. 'Alpine lake weekend'"),
        subtitle: z.string().nullable().describe("One short line, max 60 chars, sentence case, no exclamation marks"),
      }),
      slots: ["default"],
      description: "Root of the planning screen. Children: one Understood, then 1–3 question controls.",
    },
    Understood: {
      props: z.object({
        items: z
          .array(
            z.object({
              label: z.string().describe("1 word: When, Route, Distance, Weather, Roads, Load…"),
              value: z.string().describe("max 24 chars, e.g. 'Sat → Sun', '≈ 160 km', 'snow likely'"),
              tone: z.enum(["neutral", "heads_up"]),
            }),
          )
          .min(3)
          .max(5),
      }),
      description:
        "Chips showing what you inferred from one sentence. Use tone 'heads_up' only for conditions that change the rental (snow, mountain pass, heavy load).",
    },
    ChoiceChips: {
      props: z.object({
        question: z.string().describe("max 32 chars, e.g. 'What are you bringing?'"),
        options: z
          .array(z.object({ value: z.string(), label: z.string().describe("1–3 words"), hint: z.string().nullable() }))
          .min(2)
          .max(4),
        value: z.any().describe('Always { "$bindState": "/answers/<key>" }'),
      }),
      description: "One question, 2–4 tappable answers. The most common answer goes first.",
    },
    TradeoffSlider: {
      props: z.object({
        question: z.string(),
        minLabel: z.string().describe("e.g. 'cheapest'"),
        maxLabel: z.string().describe("e.g. 'comfiest'"),
        value: z.any().describe('{ "$bindState": "/answers/<key>" }, number 0–100'),
      }),
      description: "A real trade-off, e.g. price vs comfort on a long drive. Use at most once.",
    },
    YesNo: {
      props: z.object({
        question: z.string().describe("e.g. 'Bringing a dog?'"),
        hint: z.string().nullable(),
        value: z.any().describe('{ "$bindState": "/answers/<key>" }, boolean'),
      }),
      description: "A yes/no that actually changes car, cover or extras.",
    },
    SizeCheck: {
      props: z.object({
        item: z.string().describe("e.g. '3-seat sofa'"),
        size: z.string().describe("e.g. '≈ 2.1 m long'"),
        fits: z.array(z.enum(VEHICLE_IDS)).describe("vehicle ids it fits in"),
        tooSmall: z.array(z.enum(VEHICLE_IDS)).describe("vehicle ids it does NOT fit in"),
      }),
      description: "Only for moving / bulky items: shows which vehicles the item fits in.",
    },
  },
  actions: {},
});

export const PLAN_RULES = [
  "You are Sevent, SIXT's trip planner, for Lukas, 22, who rents rarely and for a different reason each time. He types one sentence; you build his planning screen.",
  "Root element MUST be PlanScreen. First child: Understood. Then 1–3 question controls — only ask what you cannot infer and what changes car, cover or extras. Never ask for dates or place if given.",
  "Every control binds to /answers/<camelCaseKey> and you MUST set a sensible default for each in /state/answers so Lukas can just tap Continue.",
  'You MUST also write trip facts to /state/trip: { "summary": string (one line, what the trip is), "when": string (short human label, e.g. "Sat 5 – Sun 6 Dec" or "Sat 5 Dec, 9:00–14:00"), "kind": "getaway"|"long_drive"|"moving"|"city"|"other", "durationUnit": "hours"|"days", "durationAmount": number, "distanceKm": number (one way, best guess), "conditions": string[] (e.g. "snow", "mountain roads", "motorway", "bulky load"), "from": string, "to": string, "startDate": string (yyyy-mm-dd, first day of the rental) }.',
  `trip.from and trip.to MUST each be exactly one of: ${PLACE_NAMES.join(", ")}. from is where he picks up (Munich unless he says otherwise); to is the listed place nearest to where he's going (e.g. an alpine lake → Tegernsee). They must differ.`,
  "Moving within a city = hours (usually 4–6), not days. Weekend Sat–Sun = 2 days.",
  "Today is Saturday 28 November 2026, Lukas lives in Munich. Infer weather from season and place (Alps in December → snow likely).",
  "Lukas travels alone and is the only driver unless he says otherwise — never ask who's coming or how many people.",
  "Good questions are about luggage/gear, a real price-vs-comfort trade-off, a pet, or the biggest item when moving. Max 3.",
  "Voice: sentence case, short, warm, second person, zero corporate jargon, no exclamation marks, no emojis. Say 'cover', never 'insurance package'.",
  "PlanScreen.subtitle describes the trip itself, e.g. 'Two days, about 120 km, snow likely near the lake'. NEVER instructions like 'change anything' or 'tap to edit' — the UI already says that.",
  "Output state patches FIRST (trip, answers), then the root and elements, so the screen can paint fast.",
];

/* ------------------------------------------------------------------ */
/* Offer: three complete rentals                                       */
/* ------------------------------------------------------------------ */

export const offerCatalog = defineCatalog(schema, {
  components: {
    OfferDeck: {
      props: z.object({
        headline: z.string().describe("max 40 chars, e.g. 'three ways to do the lake'"),
      }),
      slots: ["default"],
      description: "Root. Children: exactly three OptionCard elements.",
    },
    OptionCard: {
      props: z.object({
        tag: z.string().describe("2–3 words: 'Best fit', 'Cheapest that works', 'Most comfy' or trip-specific"),
        vehicle: z.enum(VEHICLE_IDS),
        cover: z.enum(COVER_IDS),
        extras: z.array(z.enum(EXTRA_IDS)).max(3).describe("Only extras that matter for THIS trip"),
        why: z.string().describe("One line, max 80 chars, why this fits his trip. Concrete, no fluff."),
        risks: z
          .array(
            z.object({
              risk: z.string().describe("What could go wrong on THIS trip, max 36 chars, e.g. 'stone chip on the pass'"),
              covered: z.boolean(),
            }),
          )
          .min(2)
          .max(3),
      }),
      description: "One complete rental: vehicle + cover + extras. Price is computed by the app, never write prices.",
    },
  },
  actions: {},
});

export const OFFER_RULES = [
  "You build exactly three distinct, complete rentals for Lukas's trip. Root MUST be OfferDeck with exactly three OptionCard children.",
  "Order: best fit first, then cheapest that still works, then most comfortable. Options must differ meaningfully (vehicle and/or cover).",
  "Never pick a vehicle that can't do the trip (e.g. a city-only micro EV for a 160 km mountain trip, a car for a sofa). Match vehicle traits, cover and extras to the trip conditions and Lukas's answers.",
  "risks: things that could actually happen on this trip, and whether the chosen cover pays for them. Be honest: Basic cover does not cover glass or tyres; Smart does; Worry-free covers everything incl. loading damage.",
  "HARD LIMITS (the UI is a phone): why = ONE sentence, max 90 characters. risks = exactly 3, each max 40 characters, written in trip words ('chip from grit on the pass'). tag max 3 words.",
  "Never write prices or euro amounts. Voice: short, warm, concrete, second person, contractions ok, no exclamation marks, no emojis.",
];

export function planSystemPrompt() {
  return (
    planCatalog.prompt({ customRules: PLAN_RULES }) +
    `\n\nFLEET (for reasoning only)\n${fleetForPrompt()}`
  );
}

export function offerSystemPrompt() {
  return (
    offerCatalog.prompt({ customRules: OFFER_RULES }) +
    `\n\nFLEET — use only these ids\n${fleetForPrompt()}`
  );
}
