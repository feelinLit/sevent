"use client";

import { useSyncExternalStore } from "react";
import { COVERS, EXTRAS, VEHICLE_IDS, VEHICLES, priceOption, type CoverId, type Duration, type ExtraId, type VehicleId } from "@/lib/fleet";

/** A booked rental that hasn't happened yet. */
export interface BookedTrip {
  id: string;
  res: string; // reservation number
  title: string;
  when: string; // human date range
  place: string; // pickup branch
  vehicle: VehicleId;
  cover: CoverId;
  extras: ExtraId[];
  duration: Duration;
  total: number;
  cancelled?: boolean;
}

/* ------------------------- demo bookings for Lena ------------------------- */

function demo(t: Omit<BookedTrip, "total">): BookedTrip {
  return { ...t, total: priceOption(t.vehicle, t.cover, t.extras, t.duration).total };
}

const DEMO_UPCOMING: BookedTrip[] = [
  demo({
    id: "u1",
    res: "5512094476",
    title: "Home for Christmas",
    when: "Wed 23 Dec to Sun 27 Dec",
    place: "Munich Hauptbahnhof",
    vehicle: "coupe",
    cover: "worry_free",
    extras: ["winter_tyres"],
    duration: { unit: "days", amount: 4 },
  }),
  demo({
    id: "u2",
    res: "3307781925",
    title: "Ski weekend in Garmisch",
    when: "Sat 9 Jan to Sun 10 Jan",
    place: "Munich Airport, Terminal 2",
    vehicle: "minivan",
    cover: "smart",
    extras: ["winter_tyres", "snow_chains", "roof_box"],
    duration: { unit: "days", amount: 2 },
  }),
];

/* ------------------- bookings made in this browser ------------------- */

const KEY = "sevent.trips.v1";

interface Stored {
  added: BookedTrip[];
  cancelled: string[];
}

const EMPTY: Stored = { added: [], cancelled: [] };
const listeners = new Set<() => void>();
let cacheRaw: string | null = null;
let cache: Stored = EMPTY;
let memoryOnly = false;

function read(): Stored {
  if (memoryOnly) return cache;
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEY);
  } catch {
    return cache;
  }
  if (raw === cacheRaw) return cache;
  cacheRaw = raw;
  try {
    const v = raw ? (JSON.parse(raw) as Partial<Stored>) : {};
    const added = Array.isArray(v.added)
      ? v.added
          .filter((t): t is BookedTrip => !!t && typeof t === "object")
          .map((t) => ({
            ...t,
            vehicle: VEHICLES[t.vehicle] ? t.vehicle : VEHICLE_IDS[0],
            cover: COVERS[t.cover] ? t.cover : "basic",
            extras: Array.isArray(t.extras) ? [...new Set(t.extras)].filter((e): e is ExtraId => !!EXTRAS[e]) : [],
            duration:
              t.duration && (t.duration.unit === "hours" || t.duration.unit === "days")
                ? t.duration
                : { unit: "days" as const, amount: 1 },
          }))
      : [];
    cache = { added, cancelled: Array.isArray(v.cancelled) ? v.cancelled : [] };
  } catch {
    cache = EMPTY;
  }
  return cache;
}

function write(next: Stored) {
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
    memoryOnly = false;
  } catch {
    // private mode or storage blocked: keep it for this session only
    memoryOnly = true;
    cacheRaw = null;
    cache = next;
  }
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  const onStorage = (e: StorageEvent) => e.key === KEY && l();
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(l);
    window.removeEventListener("storage", onStorage);
  };
}

/** Call from an event handler, e.g. right after "Swipe to book". */
export function saveBooking(t: Omit<BookedTrip, "id" | "res">) {
  const res = String(Math.floor(1e9 + Math.random() * 9e9));
  const s = read();
  write({ ...s, added: [{ ...t, id: `b${res}`, res }, ...s.added] });
}

export function cancelBooking(id: string) {
  const s = read();
  if (!s.cancelled.includes(id)) write({ ...s, cancelled: [...s.cancelled, id] });
}

/** Upcoming bookings: newest made here first, then the demo ones; cancelled ones last. Null until the browser store is read. */
export function useUpcomingTrips(): BookedTrip[] | null {
  const s = useSyncExternalStore(subscribe, read, () => null);
  if (!s) return null;
  const all = [...s.added, ...DEMO_UPCOMING].map((t) => (s.cancelled.includes(t.id) ? { ...t, cancelled: true } : t));
  return [...all.filter((t) => !t.cancelled), ...all.filter((t) => t.cancelled)];
}
