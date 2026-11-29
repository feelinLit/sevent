// Lukas's network: friends who recently rented for the same kind of trip to the same place.
// Used on the server (a hint in the offer prompt) and on the client (the badge on the matching option).

import { CURRENT_USER_USERNAME, getUserByUsername, type MockRental } from "@/lib/mock-users";

export interface FriendPick {
  username: string;
  firstName: string;
  initials: string;
  rental: MockRental;
}

interface TripLike {
  kind?: string;
  summary?: string;
  to?: string;
}

interface OptionLike {
  tag?: string;
  vehicle?: string;
  cover?: string;
  extras?: string[];
}

/** Friends' rentals of the same kind whose places appear in what Lukas said or what the AI understood. */
export function friendPicksFor(trip: TripLike | undefined, sentence: string): FriendPick[] {
  const me = getUserByUsername(CURRENT_USER_USERNAME);
  const text = [sentence, trip?.summary, trip?.to].filter(Boolean).join(" ").toLowerCase();
  if (!me?.friends?.length || !text) return [];
  const picks: FriendPick[] = [];
  for (const username of me.friends) {
    const friend = getUserByUsername(username);
    if (!friend) continue;
    for (const rental of friend.rentals) {
      if (!rental.kind || !rental.places?.length) continue;
      if (trip?.kind && rental.kind !== trip.kind) continue;
      if (!rental.places.some((p) => text.includes(p))) continue;
      picks.push({ username, firstName: friend.name.split(" ")[0], initials: friend.initials, rental });
    }
  }
  return picks;
}

/**
 * The one option that matches a friend's pick: same vehicle, then the closest cover and extras.
 * Returns null when no option has a friend's vehicle, so a badge never points at a different car.
 */
export function matchFriendOption(options: OptionLike[], picks: FriendPick[]): { index: number; pick: FriendPick } | null {
  for (const pick of picks) {
    let best = -1;
    let bestScore = -1;
    for (const [index, o] of options.entries()) {
      if (o.vehicle !== pick.rental.vehicleId) continue;
      const extras = new Set<string>(pick.rental.extras ?? []);
      const score = (o.cover === pick.rental.cover ? 10 : 0) + (o.extras ?? []).filter((e) => extras.has(e)).length;
      if (score > bestScore) [best, bestScore] = [index, score];
    }
    if (best >= 0) return { index: best, pick };
  }
  return null;
}

/** One line for the offer prompt, so the model can include the friend's exact choice. */
export function networkHint(picks: FriendPick[]): string | null {
  if (!picks.length) return null;
  const lines = picks.slice(0, 2).map(
    ({ firstName, rental: r }) =>
      `${firstName} took vehicle "${r.vehicleId}" with cover "${r.cover ?? "smart"}"${r.extras?.length ? ` and extras ${JSON.stringify(r.extras)}` : ""} for "${r.tripTitle}" (${r.dateLabel}).`,
  );
  return `Lukas's friends recently rented for this kind of trip: ${lines.join(" ")} If that choice works for his trip, make exactly that vehicle, cover and extras one of the three options, in the slot where it belongs by the usual order (best fit, cheapest, most comfortable). Don't mention the friend in the text, the app shows that itself.`;
}
