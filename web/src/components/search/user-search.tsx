"use client";

import { ChevronRight, Search, X } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { getUserStats, searchUsers } from "@/lib/mock-users";
import { SeventLogo } from "@/components/brand/sevent-logo";

export function UserSearch() {
  const [query, setQuery] = useState("");
  const results = useMemo(() => searchUsers(query), [query]);

  return (
    <div className="flex min-h-full flex-col">
      <header className="px-5 pt-[max(env(safe-area-inset-top),14px)] pb-4">
        <Link href="/" aria-label="Sevent, plan a trip" className="-my-[11px] inline-flex rounded-md py-[11px]">
          <SeventLogo className="text-ink" />
        </Link>
        <h1 className="mt-5 font-headline text-[44px] text-ink">
          Find a driver
        </h1>
        <p className="mt-1 text-[14px] text-graphite">
          Search by username to see their profile and cities driven
        </p>

        <div className="mt-4 flex items-center gap-2 rounded-[22px] bg-sheet px-4 py-1 ring-1 ring-field-edge focus-within:ring-2 focus-within:ring-ink">
          <Search className="size-4 shrink-0 text-graphite" />
          <label htmlFor="username-search" className="sr-only">
            Search by username
          </label>
          <input
            id="username-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search @username"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            className="h-11 flex-1 bg-transparent text-[16px] text-ink outline-none placeholder:text-graphite"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear search"
              className="tap-target flex size-8 items-center justify-center rounded-full text-graphite hover:text-ink"
            >
              <X className="size-4" />
            </button>
          )}
        </div>
      </header>

      <section className="flex-1 rounded-t-[28px] bg-sheet px-4 pt-4 pb-6 shadow-[0_-1px_0_rgba(255,255,255,0.06)]">
        {results.length > 0 ? (
          <ul className="divide-y divide-hairline/70">
            {results.map((user) => {
              const stats = getUserStats(user);
              return (
                <li key={user.username}>
                  <Link
                    href={`/profile/${user.username}`}
                    className="flex items-center justify-between gap-3 rounded-2xl px-2 py-3 transition-colors hover:bg-studio/60 active:bg-studio"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex size-11 shrink-0 items-center justify-center rounded-full bg-ink font-display text-[15px] font-semibold text-on-ink">
                        {user.initials}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-[16px] font-medium text-ink">
                          @{user.username}
                        </p>
                        <p className="truncate text-[13px] text-graphite">
                          {user.name} · {stats.citiesVisited} {stats.citiesVisited === 1 ? "city" : "cities"}
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="size-4 shrink-0 text-graphite" />
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="px-2 py-10 text-center">
            <p className="font-display text-[18px] font-semibold text-ink">
              No driver found
            </p>
            <p className="mt-1 text-[14px] text-graphite">
              No username matches &ldquo;{query.trim()}&rdquo;.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
