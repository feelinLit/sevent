// Demo fleet, cover and extras. The AI only ever picks ids from here;
// every euro shown in the app is computed by `priceOption` below.
// Prices are illustrative demo values, not SIXT tariffs.

export type VehicleId = "coupe" | "van" | "minivan" | "cabrio" | "formula";
export type CoverId = "basic" | "smart" | "worry_free";
export type ExtraId =
  | "winter_tyres"
  | "snow_chains"
  | "roof_box"
  | "child_seat"
  | "blankets_straps"
  | "hand_truck"
  | "unlimited_km"
  | "second_key";

export interface Vehicle {
  id: VehicleId;
  name: string; // shown as "<name> or similar"
  type: string;
  model: string | null; // /models/*.glb, null = no 3D yet
  seats: number;
  luggage: string;
  range: string;
  traits: string[]; // what the AI may reason with
  perDay: number;
  perHour: number;
  drive: "AWD" | "FWD" | "RWD";
  maxKmTrip: number | null; // null = unlimited range for our purposes
}

export const VEHICLES: Record<VehicleId, Vehicle> = {
  coupe: {
    id: "coupe",
    name: "BMW M4",
    type: "Sports coupe",
    model: "/models/bmw.glb",
    seats: 4,
    luggage: "2 medium suitcases",
    range: "600 km",
    traits: ["twin-turbo inline-six", "sporty handling", "rear-wheel drive", "fast motorway cruising"],
    perDay: 149,
    perHour: 31,
    drive: "RWD",
    maxKmTrip: null,
  },
  van: {
    id: "van",
    name: "Iveco Daily",
    type: "Cargo van, 12 m³",
    model: "/models/iveco.glb",
    seats: 3,
    luggage: "a sofa, a bed and 20 boxes",
    range: "500 km",
    traits: ["fits a 3-seat sofa", "low loading floor", "rent by the hour", "city friendly for its size"],
    perDay: 89,
    perHour: 19,
    drive: "RWD",
    maxKmTrip: null,
  },
  minivan: {
    id: "minivan",
    name: "Mercedes Vito",
    type: "8-seat minivan",
    model: "/models/vito.glb",
    seats: 8,
    luggage: "6 suitcases + stroller",
    range: "650 km",
    traits: ["8 seats", "sliding doors", "group & family trips", "fits skis or bikes"],
    perDay: 85,
    perHour: 17,
    drive: "RWD",
    maxKmTrip: null,
  },
  cabrio: {
    id: "cabrio",
    name: "Porsche 911 4S Cabrio",
    type: "Sports convertible",
    model: "/models/porsche.glb",
    seats: 2,
    luggage: "2 weekend bags",
    range: "550 km",
    traits: ["convertible roof", "450 hp flat-six", "AWD grip", "weekend coastal & alpine drives"],
    perDay: 189,
    perHour: 39,
    drive: "AWD",
    maxKmTrip: null,
  },
  formula: {
    id: "formula",
    name: "Formula 2",
    type: "Open-wheel race car",
    model: "/models/formula.glb",
    seats: 1,
    luggage: "helmet & race suit",
    range: "300 km",
    traits: ["single-seater", "track day", "aerodynamic downforce", "high-revving V6"],
    perDay: 349,
    perHour: 75,
    drive: "RWD",
    maxKmTrip: 300,
  },
};

const VEHICLE_ALIASES: Record<string, VehicleId> = {
  sedan: "coupe",
  suv: "minivan",
};

/** Resolve a vehicle id, mapping legacy fixture ids to current fleet vehicles. */
export function resolveVehicle(id: string | undefined | null): Vehicle | undefined {
  if (!id) return undefined;
  return VEHICLES[id as VehicleId] ?? VEHICLES[VEHICLE_ALIASES[id]];
}

export interface Cover {
  id: CoverId;
  name: string;
  excess: number; // what you pay at most if something happens
  perDay: number;
  covers: string[];
}

export const COVERS: Record<CoverId, Cover> = {
  basic: {
    id: "basic",
    name: "Basic",
    excess: 1500,
    perDay: 0,
    covers: ["collision damage above €1,500", "theft above €1,500"],
  },
  smart: {
    id: "smart",
    name: "Smart",
    excess: 300,
    perDay: 14,
    covers: ["collision damage above €300", "theft above €300", "glass and windscreen", "tyres"],
  },
  worry_free: {
    id: "worry_free",
    name: "Worry-free",
    excess: 0,
    perDay: 24,
    covers: [
      "any damage, €0 to pay",
      "glass, windscreen, tyres",
      "underbody and roof",
      "loading damage inside the vehicle",
    ],
  },
};

export interface Extra {
  id: ExtraId;
  name: string;
  perDay?: number;
  once?: number;
}

export const EXTRAS: Record<ExtraId, Extra> = {
  winter_tyres: { id: "winter_tyres", name: "Winter tyres", perDay: 9 },
  snow_chains: { id: "snow_chains", name: "Snow chains", once: 15 },
  roof_box: { id: "roof_box", name: "Roof box", perDay: 12 },
  child_seat: { id: "child_seat", name: "Child seat", perDay: 8 },
  blankets_straps: { id: "blankets_straps", name: "Moving blankets + straps", once: 12 },
  hand_truck: { id: "hand_truck", name: "Hand truck", once: 10 },
  unlimited_km: { id: "unlimited_km", name: "Unlimited km", perDay: 11 },
  second_key: { id: "second_key", name: "Share key with a friend", once: 0 },
};

/** Lukas is 22 → young-driver fee applies (amount is a demo value). */
export const YOUNG_DRIVER_PER_DAY = 12;

export interface Duration {
  unit: "hours" | "days";
  amount: number;
}

export interface PriceLine {
  label: string;
  amount: number;
}

export function priceOption(
  vehicleId: VehicleId,
  coverId: CoverId,
  extraIds: ExtraId[],
  duration: Duration,
) {
  const v = VEHICLES[vehicleId] ?? VEHICLES[VEHICLE_IDS[0]];
  const c = COVERS[coverId] ?? COVERS.basic;
  const days = duration.unit === "days" ? Math.max(1, duration.amount) : 1;
  const hourly = duration.unit === "hours";
  // Renting by the hour never costs more than the same started days at the day rate.
  const startedDays = Math.max(1, Math.ceil(duration.amount / 24));
  const lines: PriceLine[] = [];

  lines.push({
    label: hourly ? `${v.name}, ${duration.amount} h` : `${v.name}, ${days} ${days === 1 ? "day" : "days"}`,
    amount: hourly ? Math.min(v.perHour * duration.amount, v.perDay * startedDays) : v.perDay * days,
  });
  if (c.perDay > 0) {
    lines.push({
      label: `${c.name} cover`,
      amount: hourly ? Math.min(Math.ceil((c.perDay / 24) * duration.amount * 2), c.perDay * startedDays) : c.perDay * days,
    });
  }
  for (const id of extraIds) {
    const e = EXTRAS[id];
    if (!e) continue;
    const amount = e.once ?? (e.perDay ?? 0) * days;
    lines.push({ label: e.name, amount });
  }
  lines.push({
    label: "Under-23 driver fee",
    amount: hourly ? Math.ceil(YOUNG_DRIVER_PER_DAY / 2) : YOUNG_DRIVER_PER_DAY * days,
  });

  const total = lines.reduce((s, l) => s + l.amount, 0);
  return { lines, total, excess: c.excess };
}

export const VEHICLE_IDS = Object.keys(VEHICLES) as [VehicleId, ...VehicleId[]];
export const COVER_IDS = Object.keys(COVERS) as [CoverId, ...CoverId[]];
export const EXTRA_IDS = Object.keys(EXTRAS) as [ExtraId, ...ExtraId[]];

/** Compact fleet description for the system prompt. */
export function fleetForPrompt() {
  const v = Object.values(VEHICLES)
    .map(
      (x) =>
        `- ${x.id}: ${x.name} (${x.type}); seats ${x.seats}; fits ${x.luggage}; range ${x.range}; ${x.drive}; ${x.traits.join(", ")}`,
    )
    .join("\n");
  const c = Object.values(COVERS)
    .map((x) => `- ${x.id}: ${x.name}; you pay max €${x.excess}; covers ${x.covers.join(", ")}`)
    .join("\n");
  const e = Object.values(EXTRAS)
    .map((x) => `- ${x.id}: ${x.name}`)
    .join("\n");
  return `VEHICLES\n${v}\n\nCOVER\n${c}\n\nEXTRAS\n${e}`;
}
