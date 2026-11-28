import { Type, type FunctionDeclaration } from "@google/genai";
import { fleetForPrompt, VEHICLE_IDS, type VehicleId } from "@/lib/fleet";
import { PLACE_NAMES } from "@/lib/manual-trip";

export const LIVE_MODEL = "gemini-3.8-live";

export interface LiveTripResult {
  sentence: string;
  trip: {
    summary: string;
    when: string;
    kind: "getaway" | "long_drive" | "moving" | "city" | "other";
    vehicle?: VehicleId;
    durationUnit: "hours" | "days";
    durationAmount: number;
    distanceKm: number;
    conditions: string[];
    from: string;
    to: string;
    startDate: string;
  };
  answers: Record<string, unknown>;
  questions: { key: string; question: string }[];
}

export function liveSystemInstruction(): string {
  return [
    "You are Sevent, SIXT's friendly voice trip planner. Today is Saturday 28 November 2026, and pickups default to Munich unless the user says otherwise.",
    "Wait for the user to speak first. In your very first reply, greet them warmly and ask for their name first (before asking rental questions). If they already mentioned a trip, acknowledge it briefly and ask for their name first.",
    "Once you know their name, use it naturally and have a brief spoken conversation to plan their car rental.",
    "Speak in short, warm sentences (1–2 sentences per turn). Never use markdown, bullet points, or emojis. Say 'cover', never 'insurance package'.",
    "Ask at most 1–2 clarifying questions at a time, and ONLY ask what you cannot infer and what changes the car, cover, or extras (e.g. destination, dates/duration, luggage/gear or bulky items, pets, or price vs comfort preference).",
    "Do not ask who is coming or how many people unless they mention others — assume they travel alone.",
    `Valid pickup/destination names for trip.from and trip.to (pick nearest listed place, they must differ): ${PLACE_NAMES.join(", ")}.`,
    `FLEET (for reasoning only):\n${fleetForPrompt()}`,
    "As soon as you have enough to recommend 3 great rental options (destination/purpose, timing/duration, and key cargo or comfort needs), say one short closing line like 'Got it, putting your three options together now.' and call the finish_trip_planning tool.",
  ].join("\n\n");
}

export const finishTripTool: FunctionDeclaration = {
  name: "finish_trip_planning",
  description:
    "Call this once you have enough trip details and clarifying answers from the conversation to generate three car rental options.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      sentence: {
        type: Type.STRING,
        description: "One concise sentence summarizing the full trip and her preferences.",
      },
      trip: {
        type: Type.OBJECT,
        properties: {
          summary: { type: Type.STRING, description: "One-line summary of the trip." },
          when: { type: Type.STRING, description: "Short human label, e.g. 'Sat 5 – Sun 6 Dec'." },
          kind: {
            type: Type.STRING,
            enum: ["getaway", "long_drive", "moving", "city", "other"],
          },
          vehicle: {
            type: Type.STRING,
            enum: [...VEHICLE_IDS],
            description: "Optional best-guess vehicle id if obvious.",
          },
          durationUnit: { type: Type.STRING, enum: ["hours", "days"] },
          durationAmount: { type: Type.NUMBER },
          distanceKm: { type: Type.NUMBER, description: "Estimated one-way distance in km." },
          conditions: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: "e.g. snow, mountain roads, motorway, bulky load",
          },
          from: { type: Type.STRING, enum: PLACE_NAMES },
          to: { type: Type.STRING, enum: PLACE_NAMES },
          startDate: { type: Type.STRING, description: "yyyy-mm-dd" },
        },
        required: [
          "summary",
          "when",
          "kind",
          "durationUnit",
          "durationAmount",
          "distanceKm",
          "conditions",
          "from",
          "to",
          "startDate",
        ],
      },
      answers: {
        type: Type.OBJECT,
        description: "Key-value pairs for the clarifying questions she answered (e.g. luggage, priority, pet).",
      },
      questions: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            key: { type: Type.STRING },
            question: { type: Type.STRING },
          },
          required: ["key", "question"],
        },
        description: "The clarifying questions you asked during the conversation.",
      },
    },
    required: ["sentence", "trip", "answers", "questions"],
  },
};
