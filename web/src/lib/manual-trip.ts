// Data and maths for the step-by-step flow (no AI): places, stops along the route, planned km.
// Coordinates are real; road distance is estimated as straight line × 1.22.

export const PLACES: Record<string, [lat: number, lon: number]> = {
  Munich: [48.137, 11.575],
  "Munich Airport": [48.353, 11.786],
  Augsburg: [48.371, 10.898],
  Nuremberg: [49.452, 11.077],
  Regensburg: [49.013, 12.101],
  Ingolstadt: [48.766, 11.425],
  Landshut: [48.537, 12.152],
  Rosenheim: [47.856, 12.128],
  Salzburg: [47.809, 13.055],
  Tegernsee: [47.712, 11.758],
  "Garmisch-Partenkirchen": [47.492, 11.095],
  Füssen: [47.57, 10.7],
  Innsbruck: [47.269, 11.404],
};
export const PLACE_NAMES = Object.keys(PLACES);

export type StopCategory = "food" | "sight" | "fuel";
export const STOP_CATEGORIES: Record<StopCategory, string> = { food: "Food", sight: "Sights", fuel: "Fuel & charging" };

export interface Stop {
  id: number;
  cat: StopCategory;
  name: string;
  where: string;
  lat: number;
  lon: number;
}

export const STOPS: Stop[] = (
  [
    ["food", "Lakeside beer garden", "Starnberg", 47.997, 11.345],
    ["food", "Monastery brewery", "Andechs", 47.975, 11.183],
    ["food", "Alpine dairy café", "Oberammergau", 47.598, 11.068],
    ["food", "Riverside bistro", "Bad Tölz", 47.762, 11.556],
    ["food", "Old-town tavern", "Augsburg", 48.369, 10.899],
    ["food", "Old-town café", "Salzburg", 47.8, 13.044],
    ["sight", "Neuschwanstein Castle", "Schwangau", 47.5576, 10.7498],
    ["sight", "Linderhof Palace", "Ettal", 47.5713, 10.9604],
    ["sight", "Zugspitze cable car", "Grainau", 47.4558, 10.9906],
    ["sight", "Partnach Gorge", "Garmisch", 47.4683, 11.1214],
    ["sight", "Lake promenade", "Tegernsee", 47.711, 11.757],
    ["sight", "Herrenchiemsee Palace", "Chiemsee", 47.858, 12.401],
    ["sight", "English Garden", "Munich", 48.152, 11.592],
    ["fuel", "Fuel & EV fast charging", "A9 Garching", 48.249, 11.632],
    ["fuel", "EV charging hub", "A95 Starnberg", 48.02, 11.39],
    ["fuel", "Fuel station", "Murnau", 47.676, 11.2],
    ["fuel", "Fuel & charging", "A8 Irschenberg", 47.833, 11.917],
    ["fuel", "Fuel station", "A8 Augsburg-West", 48.402, 10.835],
  ] as const
).map(([cat, name, where, lat, lon], id) => ({ id, cat, name, where, lat, lon }));

const RAD = Math.PI / 180;
const KX = 111.32 * Math.cos(48.3 * RAD); // km per degree of longitude around Bavaria
const KY = 111.2; // km per degree of latitude
const xy = (lat: number, lon: number): [number, number] => [lon * KX, lat * KY];

function haversine(a: [number, number], b: [number, number]) {
  const dLa = (b[0] - a[0]) * RAD;
  const dLo = (b[1] - a[1]) * RAD;
  const h = Math.sin(dLa / 2) ** 2 + Math.cos(a[0] * RAD) * Math.cos(b[0] * RAD) * Math.sin(dLo / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

/** One way, by road, in km. 0 if the route is incomplete. */
export function routeKm(from: string, to: string) {
  const a = PLACES[from];
  const b = PLACES[to];
  if (!a || !b || from === to) return 0;
  return Math.round(haversine(a, b) * 1.22);
}

export interface StopOnRoute extends Stop {
  /** extra km for the round trip to this stop */
  detour: number;
  /** position along the route, 0 = start, 1 = destination */
  t: number;
}

/** Stops within ~28 km of the straight route, ordered from start to destination. */
export function stopsAlong(from: string, to: string): StopOnRoute[] {
  if (!routeKm(from, to)) return [];
  const a = xy(...PLACES[from]);
  const b = xy(...PLACES[to]);
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  return STOPS.map((s) => {
    const p = xy(s.lat, s.lon);
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy)));
    const d = Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
    return { ...s, t, d, detour: Math.round(d * 2 * 1.3) + 3 };
  })
    .filter((s) => s.d < 28)
    .sort((x, y) => x.t - y.t)
    .map(({ d, ...s }) => (void d, s));
}

export const LOCAL_KM = 40;

/** There and back, plus detours for chosen stops, plus local driving. */
export function plannedKm(from: string, to: string, stopIds: number[]) {
  const one = routeKm(from, to);
  if (!one) return { one: 0, detours: 0, local: 0, total: 0 };
  const detours = stopsAlong(from, to)
    .filter((s) => stopIds.includes(s.id))
    .reduce((sum, s) => sum + s.detour, 0);
  return { one, detours, local: LOCAL_KM, total: one * 2 + detours + LOCAL_KM };
}

/** Included km per rental day without the unlimited-km extra, and the rate above it. Demo values. */
export const INCLUDED_KM_PER_DAY = 200;
export const EXTRA_KM_RATE = 0.39;

/** What could happen on the trip, and which cover pays for it. */
export const WHAT_IFS = [
  { id: "stone", name: "Stone chip", what: "A stone hits the windscreen", pays: { basic: 450, smart: 0, worry_free: 0 } },
  { id: "scrape", name: "Parking scrape", what: "A bollard scrapes the side", pays: { basic: 1500, smart: 300, worry_free: 0 } },
  { id: "flat", name: "Flat tyre", what: "A nail punctures a tyre", pays: { basic: 180, smart: 0, worry_free: 0 } },
  { id: "theft", name: "Break-in", what: "Someone forces the door at night", pays: { basic: 1500, smart: 300, worry_free: 0 } },
] as const;

/* ---------------- prefill the step-by-step flow from the AI's trip ---------------- */

/** Where Lena lives, so trips start here unless the AI says otherwise. */
export const HOME_PLACE = "Munich";

const LAKE_PLACES = ["Tegernsee", "Füssen"];
const MOUNTAIN_PLACES = ["Garmisch-Partenkirchen", "Füssen", "Innsbruck", "Tegernsee", "Salzburg"];

export const knownPlace = (v?: string) => PLACE_NAMES.find((n) => n.toLowerCase() === v?.trim().toLowerCase());

/**
 * A known destination for a trip the AI described in words: a place named in the text,
 * else the one whose road distance from `from` is closest to the AI's estimate,
 * among lake or mountain places when the trip is about those.
 */
export function guessDestination(from: string, info: { text?: string; distanceKm?: number; conditions?: string[] }) {
  const text = (info.text ?? "").toLowerCase();
  // longest names first, so "Munich Airport" wins over "Munich"
  const named = [...PLACE_NAMES]
    .sort((a, b) => b.length - a.length)
    .find((n) => n !== from && text.includes(n.toLowerCase()) && !from.startsWith(n));
  if (named) return named;

  const hints = `${text} ${(info.conditions ?? []).join(" ")}`.toLowerCase();
  const pool = /lake|see\b/.test(hints)
    ? LAKE_PLACES
    : /alp|mountain|snow|ski|pass/.test(hints)
      ? MOUNTAIN_PLACES
      : PLACE_NAMES;
  const target = info.distanceKm ?? 100;
  const candidates = pool.filter((n) => routeKm(from, n) > 0);
  return candidates.sort((a, b) => Math.abs(routeKm(from, a) - target) - Math.abs(routeKm(from, b) - target))[0] ?? "";
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** The pickup date (yyyy-mm-dd) from a label like "Sat 28 – Sun 29 Nov", "Sat 5 Dec, 9:00–15:00" or "Today". */
export function parseStartDate(when: string | undefined, today = new Date()) {
  if (!when) return undefined;
  const w = when.toLowerCase();
  if (/\btoday\b/.test(w) && !/\d{1,2}\s*[a-z]{3}/.test(w)) return iso(today);
  const day = w.match(/\b(\d{1,2})\b(?!:)/);
  const monthMatch = w.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/);
  const month = monthMatch ? MONTHS.indexOf(monthMatch[1]) : -1;
  if (!day || month < 0) return /\btoday\b/.test(w) ? iso(today) : undefined;
  const d = new Date(today.getFullYear(), month, Number(day[1]), 12);
  // "5 Jan" said in November means next year
  if (d.getTime() < today.getTime() - 86_400_000) d.setFullYear(d.getFullYear() + 1);
  return iso(d);
}
