"use client";

import { ArrowLeft, MapPin } from "lucide-react";
import Link from "next/link";
import { CityVisitMap } from "@/components/profile/city-visit-map";
import { getUserStats, type MockUser } from "@/lib/mock-users";
import { SeventLogo } from "@/components/brand/sevent-logo";

export function ProfileView({
  user,
  backHref,
  isSelf = false,
}: {
  user: MockUser;
  backHref?: string;
  isSelf?: boolean;
}) {
  const stats = getUserStats(user);

  return (
    <div className="flex min-h-full flex-col">
      {/* Top Header */}
      <header className="flex items-center justify-between px-4 pt-[max(env(safe-area-inset-top),14px)] pb-3">
        {backHref ? (
          <Link
            href={backHref}
            aria-label="Back to search"
            className="flex size-10 items-center justify-center rounded-full bg-sheet text-ink ring-1 ring-hairline transition-transform active:scale-95"
          >
            <ArrowLeft className="size-5" />
          </Link>
        ) : (
          <Link href="/" aria-label="Sevent, plan a trip" className="-my-[11px] inline-flex rounded-md py-[11px]">
            <SeventLogo className="text-ink" />
          </Link>
        )}

        <span className="rounded-full bg-sheet px-3 py-1 text-[12px] font-medium text-graphite ring-1 ring-hairline">
          @{user.username}
        </span>
      </header>

      {/* User Info Section */}
      <section className="px-5 pt-2 pb-5">
        <div className="flex items-center gap-4">
          <div className="flex size-16 shrink-0 items-center justify-center rounded-full bg-ink font-display text-[22px] font-semibold text-on-ink">
            {user.initials}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="truncate font-display text-[26px] leading-tight font-semibold tracking-[-0.005em] text-ink">
                {user.name}
              </h1>
              {isSelf && (
                <span className="rounded-full bg-signal/12 px-2.5 py-0.5 text-[11px] font-medium text-signal-ink">
                  You
                </span>
              )}
            </div>
            <p className="mt-0.5 flex items-center gap-1 text-[13px] text-graphite">
              <MapPin className="size-3.5 shrink-0" />
              <span>
                {user.homeCity} · Member since {user.memberSince}
              </span>
            </p>
          </div>
        </div>

        <p className="mt-3 text-[15px] leading-snug text-ink/85">{user.bio}</p>

        {/* Compact Stats */}
        <div className="mt-4 grid grid-cols-3 gap-2">
          <div className="rounded-[18px] bg-sheet px-3.5 py-3 ring-1 ring-hairline/80">
            <p className="font-display text-[22px] font-semibold text-ink tnum">
              {stats.totalTrips}
            </p>
            <p className="text-[12px] text-graphite">Trips</p>
          </div>
          <div className="rounded-[18px] bg-sheet px-3.5 py-3 ring-1 ring-hairline/80">
            <p className="font-display text-[22px] font-semibold text-ink tnum">
              {stats.citiesVisited}
            </p>
            <p className="text-[12px] text-graphite">Cities</p>
          </div>
          <div className="rounded-[18px] bg-sheet px-3.5 py-3 ring-1 ring-hairline/80">
            <p className="truncate font-display text-[22px] font-semibold text-ink">
              {stats.topCity?.name ?? "—"}
            </p>
            <p className="text-[12px] text-graphite">Most visited</p>
          </div>
        </div>
      </section>

      {/* Interactive Map Sheet */}
      <section className="flex-1 rounded-t-[28px] bg-sheet px-5 pt-5 pb-8 shadow-[0_-1px_0_rgba(255,255,255,0.06)]">
        <CityVisitMap user={user} />
      </section>
    </div>
  );
}
