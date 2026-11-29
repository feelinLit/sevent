"use client";

import { defineRegistry } from "@json-render/react";
import { Check, ChevronDown, Minus } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { Children, createContext, useContext, useEffect, useRef, useState } from "react";
import { useFlow, type PickedOption } from "@/components/flow/flow-context";
import type { FriendPick } from "@/lib/network";
import { offerCatalog } from "@/lib/catalog";
import { COVERS, EXTRAS, VEHICLES, priceOption, type CoverId, type ExtraId, type VehicleId } from "@/lib/fleet";
import { cn } from "@/lib/utils";

export const euro = (n: number) =>
  new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(n);

/** Which card in the deck this is, so a card can tell whether it's the one a friend took. */
const CardIndex = createContext(-1);

function SnapItem({ index, children }: { index: number; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const { setFocus } = useFlow();
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && e.intersectionRatio >= 0.6 && setFocus(index), {
      root: el.parentElement,
      threshold: 0.6,
    });
    io.observe(el);
    return () => io.disconnect();
  }, [index, setFocus]);
  return (
    <div ref={ref} className="w-[86%] shrink-0 snap-center first:ml-5 last:mr-5">
      <CardIndex.Provider value={index}>{children}</CardIndex.Provider>
    </div>
  );
}

const MONTHS: Record<string, string> = { Jan: "January", Feb: "February", Mar: "March", Apr: "April", May: "May", Jun: "June", Jul: "July", Aug: "August", Sep: "September", Oct: "October", Nov: "November", Dec: "December" };

function FriendBadge({ pick }: { pick: FriendPick }) {
  const month = MONTHS[pick.rental.dateLabel.split(" ")[0]] ?? pick.rental.dateLabel;
  return (
    <Link
      href={`/profile/${pick.username}`}
      className="-mx-1 mb-3 flex items-center gap-2.5 rounded-2xl bg-sheet p-1.5 pr-3 ring-1 ring-signal/40 transition-colors active:bg-ink/5"
    >
      <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-full bg-signal font-display text-[12px] font-semibold text-on-signal">
        {pick.initials}
      </span>
      <span className="min-w-0 leading-tight">
        <span className="block text-[14px] font-medium text-ink">
          {pick.firstName} took this in {month}
        </span>
        <span className="block truncate text-[12.5px] text-graphite">{pick.rental.tripTitle}</span>
      </span>
    </Link>
  );
}

export const { registry: offerRegistry } = defineRegistry(offerCatalog, {
  components: {
    OfferDeck: ({ props, children, loading }) => {
      const { focus } = useFlow();
      const count = Children.count(children);
      const placeholders = loading ? Math.max(0, 3 - count) : 0;
      return (
        <div className="flex flex-col gap-4">
          <h2 className="px-5 font-display text-[26px] leading-[1.04] font-semibold tracking-[-0.01em]">{props.headline}</h2>
          {/* pt-1: a horizontal scroller clips vertically too, which shaved the cards' top ring off.
              items-start: each card is as tall as its content, so a short card has no dead gap above its buttons. */}
          <div className="-mt-1 -mb-2 flex snap-x snap-mandatory items-start gap-3 overflow-x-auto pt-1 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {Children.map(children, (c, i) => (
              <SnapItem index={i}>{c}</SnapItem>
            ))}
            {Array.from({ length: placeholders }).map((_, i) => (
              <div key={`ph-${i}`} className="w-[86%] shrink-0 snap-center first:ml-5 last:mr-5">
                <div className="h-[440px] animate-pulse rounded-[22px] bg-raised/70 ring-1 ring-hairline" />
              </div>
            ))}
          </div>
          {count > 1 && (
            <div className="flex justify-center gap-1.5" aria-hidden>
              {Array.from({ length: count }).map((_, i) => (
                <span key={i} className={cn("h-1.5 rounded-full transition-all", i === focus ? "w-5 bg-ink" : "w-1.5 bg-ink/20")} />
              ))}
            </div>
          )}
        </div>
      );
    },

    OptionCard: ({ props }) => {
      const { duration, pick, adjust, friendPick } = useFlow();
      const index = useContext(CardIndex);
      const friend = friendPick && friendPick.index === index ? friendPick.pick : null;
      const [open, setOpen] = useState(false);
      const v = VEHICLES[props.vehicle as VehicleId];
      const c = COVERS[props.cover as CoverId];
      const extras = (props.extras ?? []).filter((e): e is ExtraId => !!EXTRAS[e as ExtraId]);
      if (!v) return <div aria-hidden className="h-[440px] animate-pulse rounded-[22px] bg-raised/70 ring-1 ring-hairline" />;
      const price = c ? priceOption(v.id, c.id, extras, duration) : null;
      const risks = (props.risks ?? []).filter((r) => r?.risk).slice(0, 3);
      const best = /best/i.test(props.tag ?? "");
      const option: PickedOption | null =
        price && c ? { tag: props.tag, vehicle: v.id, cover: c.id, extras, why: props.why, risks } : null;

      return (
        <motion.article
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.2, 0.8, 0.2, 1] }}
          className={cn("flex h-full flex-col rounded-[22px] bg-raised p-5 ring-1", friend ? "ring-signal/50" : "ring-hairline")}
        >
          {friend && <FriendBadge pick={friend} />}
          <div className="flex items-center justify-between gap-3">
            <span className={cn("text-[13px] font-medium", best ? "text-signal-ink" : "text-graphite")}>{props.tag}</span>
            <span className="text-[13px] text-graphite">{v.type}</span>
          </div>
          <h3 className="mt-1.5 font-display text-[24px] leading-tight font-semibold">
            {v.name} <span className="font-sans text-[15px] font-normal tracking-normal whitespace-nowrap text-graphite">or similar</span>
          </h3>
          {props.why && <p className="mt-1.5 text-[14px] leading-snug text-ink/75">{props.why}</p>}
          <div className="mt-4">
            {price ? (
              <>
                <button
                  type="button"
                  onClick={() => setOpen((o) => !o)}
                  aria-expanded={open}
                  className="flex w-full items-end justify-between text-left"
                >
                  <span>
                    <span className="block font-display text-[34px] leading-none font-semibold tracking-[-0.01em] tnum">{euro(price.total)}</span>
                    <span className="mt-1 block text-[13px] text-graphite">all-in for {duration.amount} {duration.unit === "hours" ? "hours" : duration.amount === 1 ? "day" : "days"}</span>
                  </span>
                  <span className="flex items-center gap-1 text-[13px] text-graphite">
                    What&apos;s in it <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} />
                  </span>
                </button>
                <AnimatePresence initial={false}>
                  {open && (
                    <motion.ul
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      className="overflow-hidden"
                    >
                      {price.lines.map((l) => (
                        <li key={l.label} className="flex justify-between border-t border-hairline/70 py-2 text-[14px] first:mt-3">
                          <span className="text-ink/80">{l.label}</span>
                          <span className="tnum">{euro(l.amount)}</span>
                        </li>
                      ))}
                    </motion.ul>
                  )}
                </AnimatePresence>
              </>
            ) : (
              <div className="h-12 w-32 animate-pulse rounded-lg bg-sheet" />
            )}
          </div>

          {c && (
            <section className="mt-4 rounded-2xl bg-sheet p-3" aria-label="Cover">
              <p className="text-[14px]">
                <span className="font-medium">{c.name} cover</span>{" "}
                <span className="text-graphite">{c.excess === 0 ? "· you pay €0 if anything happens" : `· you pay max ${euro(c.excess)}`}</span>
              </p>
              <ul className="mt-2 space-y-1.5">
                {risks.map((r, i) => (
                  <li key={i} className="flex items-start gap-2 text-[13.5px] leading-snug">
                    {r.covered ? (
                      <Check className="mt-0.5 size-4 shrink-0 text-ink" aria-label="covered" />
                    ) : (
                      <Minus className="mt-0.5 size-4 shrink-0 text-signal-ink" aria-label="not covered" />
                    )}
                    <span className={r.covered ? "" : "text-graphite"}>
                      {r.risk}
                      {!r.covered && <span className="text-signal-ink"> · you&apos;d pay</span>}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {extras.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-1.5">
              {extras.map((e) => (
                <li key={e} className="rounded-full bg-sheet px-3 py-1.5 text-[13px]">
                  {EXTRAS[e].name}
                </li>
              ))}
            </ul>
          )}

          <div className="mt-4">
            <button
              type="button"
              disabled={!price}
              onClick={() => option && pick(option)}
              className="h-13 w-full rounded-full bg-ink text-[16px] font-medium text-on-ink transition-transform active:scale-[0.98] disabled:opacity-40"
            >
              Take this one
            </button>
            {option && (
              <button
                type="button"
                onClick={() => adjust(option)}
                className="mt-1.5 h-11 w-full rounded-full text-[14.5px] font-medium text-ink transition-colors active:bg-ink/5"
              >
                Adjust this one
              </button>
            )}
          </div>
        </motion.article>
      );
    },
  },
});
