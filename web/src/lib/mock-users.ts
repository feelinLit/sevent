import type { CoverId, ExtraId, VehicleId } from "@/lib/fleet";

export type CityId =
  | "san_francisco"
  | "new_york"
  | "toronto"
  | "sao_paulo"
  | "london"
  | "paris"
  | "munich"
  | "zurich"
  | "milan"
  | "dubai"
  | "cape_town"
  | "singapore"
  | "tokyo"
  | "sydney";

export interface CityRegion {
  id: CityId;
  name: string;
  country: string;
  /** Real-world [longitude, latitude] */
  coords: [number, number];
  /** Metro radius in SVG units (at 1000x500 world scale) for separated city borders */
  radius: number;
}

export interface MockRental {
  id: string;
  cityId: CityId;
  vehicleId: VehicleId;
  tripTitle: string;
  dateLabel: string;
  durationLabel: string;
  /** What the trip was, so Lukas's options can show "a friend took this" (see lib/network.ts). */
  kind?: "getaway" | "long_drive" | "moving" | "city" | "other";
  /** Where it went, as lower-case snippets matched against Lukas's trip. */
  places?: string[];
  cover?: CoverId;
  extras?: ExtraId[];
}

export interface MockUser {
  username: string;
  name: string;
  age: number;
  homeCity: string;
  memberSince: string;
  bio: string;
  initials: string;
  rentals: MockRental[];
  /** Usernames of people in this user's network */
  friends?: string[];
}

export const CITY_REGIONS: CityRegion[] = [
  { id: "san_francisco", name: "San Francisco", country: "United States", coords: [-122.4194, 37.7749], radius: 7.5 },
  { id: "toronto", name: "Toronto", country: "Canada", coords: [-79.3832, 43.6532], radius: 7 },
  { id: "new_york", name: "New York", country: "United States", coords: [-74.006, 40.7128], radius: 7.5 },
  { id: "sao_paulo", name: "São Paulo", country: "Brazil", coords: [-46.6333, -23.5505], radius: 8 },
  { id: "london", name: "London", country: "United Kingdom", coords: [-0.1276, 51.5072], radius: 5.5 },
  { id: "paris", name: "Paris", country: "France", coords: [2.3522, 48.8566], radius: 5.5 },
  { id: "munich", name: "Munich", country: "Germany", coords: [11.582, 48.1351], radius: 5.5 },
  { id: "zurich", name: "Zurich", country: "Switzerland", coords: [8.5417, 47.3769], radius: 5 },
  { id: "milan", name: "Milan", country: "Italy", coords: [9.19, 45.4642], radius: 5 },
  { id: "cape_town", name: "Cape Town", country: "South Africa", coords: [18.4241, -33.9249], radius: 7.5 },
  { id: "dubai", name: "Dubai", country: "UAE", coords: [55.2708, 25.2048], radius: 7 },
  { id: "singapore", name: "Singapore", country: "Singapore", coords: [103.8198, 1.3521], radius: 6.5 },
  { id: "tokyo", name: "Tokyo", country: "Japan", coords: [139.6917, 35.6895], radius: 7.5 },
  { id: "sydney", name: "Sydney", country: "Australia", coords: [151.2093, -33.8688], radius: 7.5 },
];

export const CITIES_BY_ID: Record<CityId, CityRegion> = Object.fromEntries(
  CITY_REGIONS.map((c) => [c.id, c]),
) as Record<CityId, CityRegion>;

export const CURRENT_USER_USERNAME = "lukas";

export const MOCK_USERS: MockUser[] = [
  {
    username: "lukas",
    name: "Lukas Weber",
    age: 22,
    homeCity: "Munich",
    memberSince: "2024",
    bio: "Weekend alpine escapes, city errands, and zero hidden fees.",
    initials: "LW",
    friends: ["nadia", "sofia", "marcus", "julian", "tobias"],
    rentals: [
      { id: "l1", cityId: "munich", vehicleId: "coupe", tripTitle: "Alpine lake weekend", dateLabel: "Oct 2026", durationLabel: "2 days" },
      { id: "l2", cityId: "munich", vehicleId: "van", tripTitle: "Moving flat across Schwabing", dateLabel: "Sep 2026", durationLabel: "5 hours" },
      { id: "l3", cityId: "munich", vehicleId: "coupe", tripTitle: "Late-night station pickup", dateLabel: "Jul 2026", durationLabel: "3 hours" },
      { id: "l4", cityId: "munich", vehicleId: "coupe", tripTitle: "Family visit to Nuremberg", dateLabel: "May 2026", durationLabel: "3 days" },
      { id: "l5", cityId: "zurich", vehicleId: "coupe", tripTitle: "Lake Zurich design fair", dateLabel: "Aug 2026", durationLabel: "2 days" },
      { id: "l6", cityId: "zurich", vehicleId: "minivan", tripTitle: "Engadin mountain pass", dateLabel: "Feb 2026", durationLabel: "3 days" },
      { id: "l7", cityId: "paris", vehicleId: "coupe", tripTitle: "Left Bank gallery run", dateLabel: "Jun 2026", durationLabel: "4 hours" },
      { id: "l8", cityId: "tokyo", vehicleId: "coupe", tripTitle: "Hakone weekend loop", dateLabel: "Apr 2026", durationLabel: "2 days" },
    ],
  },
  {
    username: "marcus",
    name: "Marcus Lindner",
    age: 29,
    homeCity: "New York",
    memberSince: "2022",
    bio: "Cross-country drives, coastal highways, and architecture tours.",
    initials: "ML",
    rentals: [
      { id: "m1", cityId: "new_york", vehicleId: "coupe", tripTitle: "Hudson Valley autumn run", dateLabel: "Oct 2026", durationLabel: "3 days" },
      { id: "m2", cityId: "new_york", vehicleId: "van", tripTitle: "Brooklyn studio move", dateLabel: "Sep 2026", durationLabel: "6 hours" },
      { id: "m3", cityId: "new_york", vehicleId: "coupe", tripTitle: "Lower Manhattan errands", dateLabel: "Aug 2026", durationLabel: "4 hours" },
      { id: "m4", cityId: "new_york", vehicleId: "cabrio", tripTitle: "Montauk lighthouse loop", dateLabel: "Jul 2026", durationLabel: "2 days" },
      { id: "m5", cityId: "san_francisco", vehicleId: "cabrio", tripTitle: "Big Sur coastal drive", dateLabel: "Jun 2026", durationLabel: "4 days" },
      { id: "m6", cityId: "san_francisco", vehicleId: "minivan", tripTitle: "Yosemite valley weekend", dateLabel: "May 2026", durationLabel: "3 days" },
      { id: "m7", cityId: "london", vehicleId: "coupe", tripTitle: "Cotswolds retreat", dateLabel: "Apr 2026", durationLabel: "2 days" },
      { id: "m8", cityId: "toronto", vehicleId: "coupe", tripTitle: "Muskoka lake cabin", dateLabel: "Feb 2026", durationLabel: "3 days" },
    ],
  },
  {
    username: "sofia",
    name: "Sofia Conti",
    age: 26,
    homeCity: "Milan",
    memberSince: "2023",
    bio: "Mountain passes, coastal roads, and open-top Sunday drives.",
    initials: "SC",
    rentals: [
      { id: "s1", cityId: "milan", vehicleId: "cabrio", tripTitle: "Lake Como sunset loop", dateLabel: "Oct 2026", durationLabel: "2 days" },
      { id: "s2", cityId: "milan", vehicleId: "cabrio", tripTitle: "Franciacorta vineyard tour", dateLabel: "Aug 2026", durationLabel: "1 day" },
      { id: "s3", cityId: "milan", vehicleId: "coupe", tripTitle: "Turin design week", dateLabel: "Jun 2026", durationLabel: "2 days" },
      { id: "s4", cityId: "milan", vehicleId: "coupe", tripTitle: "Dolomites trailhead", dateLabel: "May 2026", durationLabel: "4 days" },
      { id: "s5", cityId: "zurich", vehicleId: "minivan", tripTitle: "Zermatt winter escape", dateLabel: "Jan 2026", durationLabel: "3 days" },
      { id: "s6", cityId: "dubai", vehicleId: "cabrio", tripTitle: "Hatta mountain dunes", dateLabel: "Mar 2026", durationLabel: "2 days" },
      { id: "s7", cityId: "sao_paulo", vehicleId: "coupe", tripTitle: "Campos do Jordão drive", dateLabel: "Nov 2025", durationLabel: "3 days" },
    ],
  },
  {
    username: "julian",
    name: "Julian Novak",
    age: 31,
    homeCity: "London",
    memberSince: "2021",
    bio: "Frequent global traveller. Prefers quiet cabins and long range.",
    initials: "JN",
    rentals: [
      { id: "j1", cityId: "london", vehicleId: "coupe", tripTitle: "Oxfordshire summit", dateLabel: "Oct 2026", durationLabel: "2 days" },
      { id: "j2", cityId: "london", vehicleId: "minivan", tripTitle: "Kent coast family trip", dateLabel: "Sep 2026", durationLabel: "3 days" },
      { id: "j8", cityId: "munich", vehicleId: "van", tripTitle: "Brother's move across Munich", dateLabel: "Oct 2026", durationLabel: "5 hours", kind: "moving", places: ["munich", "across town"], cover: "worry_free", extras: ["blankets_straps", "hand_truck", "second_key"] },
      { id: "j3", cityId: "london", vehicleId: "van", tripTitle: "Soho equipment drop", dateLabel: "Jul 2026", durationLabel: "3 hours" },
      { id: "j4", cityId: "london", vehicleId: "coupe", tripTitle: "Bath weekend", dateLabel: "May 2026", durationLabel: "2 days" },
      { id: "j5", cityId: "singapore", vehicleId: "coupe", tripTitle: "Sentosa & East Coast", dateLabel: "Aug 2026", durationLabel: "2 days" },
      { id: "j6", cityId: "singapore", vehicleId: "minivan", tripTitle: "Johor weekend run", dateLabel: "Apr 2026", durationLabel: "2 days" },
      { id: "j7", cityId: "sydney", vehicleId: "cabrio", tripTitle: "Blue Mountains loop", dateLabel: "Feb 2026", durationLabel: "3 days" },
    ],
  },
  {
    username: "nadia",
    name: "Nadia Keller",
    age: 24,
    homeCity: "Zurich",
    memberSince: "2025",
    bio: "Short city hops and occasional trail weekends.",
    initials: "NK",
    rentals: [
      { id: "n1", cityId: "zurich", vehicleId: "coupe", tripTitle: "City errand sprint", dateLabel: "Oct 2026", durationLabel: "3 hours" },
      { id: "n2", cityId: "zurich", vehicleId: "coupe", tripTitle: "Appenzell ridge hike", dateLabel: "Aug 2026", durationLabel: "2 days" },
      { id: "n3", cityId: "munich", vehicleId: "coupe", tripTitle: "Eibsee and Garmisch weekend", dateLabel: "Sep 2026", durationLabel: "2 days", kind: "getaway", places: ["eibsee", "garmisch", "zugspitze"], cover: "smart", extras: ["winter_tyres"] },
      { id: "n4", cityId: "cape_town", vehicleId: "cabrio", tripTitle: "Chapman's Peak drive", dateLabel: "Jun 2026", durationLabel: "3 days" },
      { id: "n5", cityId: "cape_town", vehicleId: "cabrio", tripTitle: "Winelands weekend", dateLabel: "Mar 2026", durationLabel: "2 days" },
    ],
  },
  {
    username: "tobias",
    name: "Tobias Brandt",
    age: 27,
    homeCity: "Sydney",
    memberSince: "2023",
    bio: "Coast-to-coast vans, surfboards, and Pacific highways.",
    initials: "TB",
    rentals: [
      { id: "t1", cityId: "sydney", vehicleId: "van", tripTitle: "Byron Bay surf gear", dateLabel: "Sep 2026", durationLabel: "4 days" },
      { id: "t2", cityId: "sydney", vehicleId: "minivan", tripTitle: "Kangaroo Valley camp", dateLabel: "Jul 2026", durationLabel: "3 days" },
      { id: "t3", cityId: "sydney", vehicleId: "van", tripTitle: "Bondi studio pickup", dateLabel: "Jun 2026", durationLabel: "4 hours" },
      { id: "t4", cityId: "sydney", vehicleId: "minivan", tripTitle: "Hunter Valley group trip", dateLabel: "Apr 2026", durationLabel: "2 days" },
      { id: "t5", cityId: "tokyo", vehicleId: "coupe", tripTitle: "Mount Fuji dawn drive", dateLabel: "Aug 2026", durationLabel: "2 days" },
      { id: "t6", cityId: "tokyo", vehicleId: "cabrio", tripTitle: "Izu Peninsula loop", dateLabel: "May 2026", durationLabel: "3 days" },
      { id: "t7", cityId: "san_francisco", vehicleId: "van", tripTitle: "Santa Cruz surf run", dateLabel: "Mar 2026", durationLabel: "2 days" },
    ],
  },
];

export function getUserByUsername(username: string): MockUser | undefined {
  const normalized = username.trim().toLowerCase().replace(/^@/, "");
  return MOCK_USERS.find((u) => u.username.toLowerCase() === normalized);
}

export function searchUsers(query: string): MockUser[] {
  const q = query.trim().toLowerCase().replace(/^@/, "");
  if (!q) return MOCK_USERS;
  return MOCK_USERS.filter((u) => u.username.toLowerCase().includes(q));
}

export function getCityVisitCounts(user: MockUser): Record<CityId, number> {
  const counts = Object.fromEntries(CITY_REGIONS.map((c) => [c.id, 0])) as Record<CityId, number>;
  for (const r of user.rentals) {
    counts[r.cityId] = (counts[r.cityId] ?? 0) + 1;
  }
  return counts;
}

export function getUserStats(user: MockUser): {
  totalTrips: number;
  citiesVisited: number;
  topCity: CityRegion | null;
} {
  const counts = getCityVisitCounts(user);
  const visitedEntries = (Object.entries(counts) as [CityId, number][]).filter(([, count]) => count > 0);
  visitedEntries.sort((a, b) => b[1] - a[1]);
  return {
    totalTrips: user.rentals.length,
    citiesVisited: visitedEntries.length,
    topCity: visitedEntries[0] ? CITIES_BY_ID[visitedEntries[0][0]] : null,
  };
}
