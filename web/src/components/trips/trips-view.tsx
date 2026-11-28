"use client";

import { ChevronDown, MapPin } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useState } from "react";
import { euro } from "@/components/genui/offer-registry";
import { COVERS, EXTRAS, VEHICLE_IDS, VEHICLES, priceOption } from "@/lib/fleet";
import { CITIES_BY_ID, CURRENT_USER_USERNAME, getUserByUsername } from "@/lib/mock-users";
import { cancelBooking, useUpcomingTrips, type BookedTrip } from "@/lib/trips";
import { cn } from "@/lib/utils";

type Tab = "upcoming" | "past";

export function TripsView() {
  const [tab, setTab] = useState<Tab>("upcoming");
  const upcoming = useUpcomingTrips();
  const past = getUserByUsername(CURRENT_USER_USERNAME)?.rentals ?? [];
  const active = upcoming?.filter((t) => !t.cancelled).length;

  return (
    <div className="flex min-h-full flex-col">
      <header className="px-5 pt-[max(env(safe-area-inset-top),14px)]">
        <span className="font-display text-[19px] font-bold tracking-[-0.02em] text-ink">Sevent</span>
        <h1 className="mt-6 font-display text-[40px] leading-none font-semibold tracking-[-0.04em] text-ink">Trips</h1>

        <div role="tablist" aria-label="Trips" className="mt-5 grid grid-cols-2 gap-1 rounded-full bg-ink/6 p-1">
          {(
            [
              ["upcoming", "Upcoming", active],
              ["past", "Past", past.length],
            ] as const
          ).map(([id, label, n]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={cn(
                "h-10 rounded-full text-[15px] font-medium transition-colors",
                tab === id ? "bg-white text-ink shadow-[0_0_0_1px_var(--hairline)]" : "text-graphite",
              )}
            >
              {label}
              {n !== undefined && <span className="ml-1.5 text-graphite tnum">{n}</span>}
            </button>
          ))}
        </div>
      </header>

      <section className="mt-5 flex-1 rounded-t-[28px] bg-sheet px-5 pt-5 pb-8 shadow-[0_-1px_0_rgba(0,0,0,0.06)]">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={tab}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            role="tabpanel"
          >
            {tab === "upcoming" ? <Upcoming trips={upcoming} /> : <Past rentals={past} />}
          </motion.div>
        </AnimatePresence>
      </section>
    </div>
  );
}

/* ------------------------------ upcoming ------------------------------ */

function Upcoming({ trips }: { trips: BookedTrip[] | null }) {
  if (!trips)
    return (
      <div className="space-y-3" aria-hidden>
        <div className="h-40 animate-pulse rounded-[22px] bg-ink/6" />
        <div className="h-40 animate-pulse rounded-[22px] bg-ink/6 [animation-delay:150ms]" />
      </div>
    );
  const hasActive = trips.some((t) => !t.cancelled);
  if (!trips.length)
    return (
      <Empty title="Nothing booked yet" text="Plan a trip and it shows up here, with your key one tap away." />
    );
  return (
    <div className="space-y-4">
      {!hasActive && (
        <Empty title="Nothing booked yet" text="Plan a trip and it shows up here, with your key one tap away." />
      )}
      <ul className="space-y-3">
        {trips.map((t, i) => (
          <li key={t.id}>
            <UpcomingCard trip={t} next={i === 0 && !t.cancelled} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function UpcomingCard({ trip, next }: { trip: BookedTrip; next: boolean }) {
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const v = VEHICLES[trip.vehicle] ?? VEHICLES[VEHICLE_IDS[0]];
  const c = COVERS[trip.cover] ?? COVERS.basic;
  const extras = [...new Set(trip.extras ?? [])].filter((e) => !!EXTRAS[e]);
  const price = priceOption(trip.vehicle, trip.cover, extras, trip.duration);

  return (
    <article className={cn("rounded-[22px] bg-white p-5 ring-1 ring-hairline", trip.cancelled && "opacity-60")}>
      <div className="flex items-center justify-between gap-3">
        <span className={cn("text-[13px] font-medium", trip.cancelled ? "text-graphite" : next ? "text-signal-ink" : "text-graphite")}>
          {trip.cancelled ? "Cancelled" : next ? "Your next trip" : "Upcoming"}
        </span>
        <span className="text-[13px] text-graphite tnum">{trip.res}</span>
      </div>
      <h2 className="mt-1.5 font-display text-[24px] leading-tight font-semibold tracking-[-0.02em]">{trip.title}</h2>
      <p className="mt-1 text-[15px] text-ink/80">{trip.when}</p>

      <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-[14px]">
        <dt className="text-graphite">Car</dt>
        <dd className="text-right font-medium">
          {v.name} <span className="font-normal text-graphite">or similar</span>
        </dd>
        <dt className="text-graphite">Pickup</dt>
        <dd className="text-right font-medium">{trip.place}</dd>
        <dt className="text-graphite">Cover</dt>
        <dd className="text-right font-medium">{c.excess === 0 ? `${c.name}, €0 to pay` : `${c.name}, max ${euro(c.excess)}`}</dd>
      </dl>

      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="mt-4 flex w-full items-end justify-between border-t border-hairline pt-3 text-left"
      >
        <span>
          <span className="block font-display text-[28px] leading-none font-semibold tracking-[-0.03em] tnum">{euro(trip.total)}</span>
          <span className="mt-1 block text-[13px] text-graphite">All-in, under-23 fee included</span>
        </span>
        <span className="flex items-center gap-1 text-[13px] text-graphite">
          Details <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} />
        </span>
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <ul className="mt-3">
              {price.lines.map((l) => (
                <li key={l.label} className="flex justify-between border-t border-hairline/70 py-2 text-[14px]">
                  <span className="text-ink/80">{l.label}</span>
                  <span className="tnum">{euro(l.amount)}</span>
                </li>
              ))}
            </ul>
            {extras.length > 0 && (
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {extras.map((e) => (
                  <li key={e} className="rounded-full bg-sheet px-3 py-1.5 text-[13px]">
                    {EXTRAS[e].name}
                  </li>
                ))}
              </ul>
            )}

            {!trip.cancelled &&
              (confirming ? (
                <div className="mt-4 rounded-2xl bg-sheet p-3.5">
                  <p className="text-[14px]">Free cancellation until pickup. You pay €0.</p>
                  <div className="mt-3 flex gap-2">
                    <button type="button" onClick={() => setConfirming(false)} className="h-11 flex-1 rounded-full bg-white text-[14px] font-medium ring-1 ring-hairline">
                      Keep it
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        cancelBooking(trip.id);
                        setConfirming(false);
                        setOpen(false);
                      }}
                      className="h-11 flex-1 rounded-full bg-destructive text-[14px] font-medium text-white"
                    >
                      Cancel booking
                    </button>
                  </div>
                </div>
              ) : (
                <button type="button" onClick={() => setConfirming(true)} className="mt-4 h-11 w-full rounded-full text-[14px] font-medium text-destructive ring-1 ring-hairline">
                  Cancel booking
                </button>
              ))}
          </motion.div>
        )}
      </AnimatePresence>
    </article>
  );
}

/* -------------------------------- past -------------------------------- */

type Rental = NonNullable<ReturnType<typeof getUserByUsername>>["rentals"][number];

function Past({ rentals }: { rentals: Rental[] }) {
  if (!rentals.length) return <Empty title="No trips yet" text="Trips you've finished show up here." />;
  return (
    <ul className="divide-y divide-hairline overflow-hidden rounded-[22px] bg-white ring-1 ring-hairline">
      {rentals.map((r) => {
        const v = VEHICLES[r.vehicleId];
        const city = CITIES_BY_ID[r.cityId];
        return (
          <li key={r.id} className="flex items-center gap-3 px-4 py-3.5">
            <div className="min-w-0 flex-1">
              <p className="truncate text-[16px] font-medium">{r.tripTitle}</p>
              <p className="mt-0.5 flex items-center gap-1 text-[13px] text-graphite">
                <MapPin className="size-3.5 shrink-0" aria-hidden />
                <span className="truncate">
                  {city?.name} · {r.dateLabel} · {r.durationLabel}
                </span>
              </p>
              <p className="mt-0.5 truncate text-[13px] text-graphite">{v?.name ?? r.vehicleId}</p>
            </div>
            <Link href="/" className="h-9 shrink-0 rounded-full px-3.5 text-[13.5px] leading-9 font-medium text-ink ring-1 ring-hairline">
              Book again
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function Empty({ title, text }: { title: string; text: string }) {
  return (
    <div className="px-1 pt-6">
      <p className="font-display text-[24px] font-semibold tracking-[-0.02em]">{title}</p>
      <p className="mt-1.5 text-[15px] text-graphite">{text}</p>
      <Link href="/" className="mt-5 inline-flex h-12 items-center rounded-full bg-ink px-6 text-[15px] font-medium text-white">
        Plan a trip
      </Link>
    </div>
  );
}
