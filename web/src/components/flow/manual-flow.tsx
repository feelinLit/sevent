"use client";

import { Check, Minus, Plus } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import type { PickedOption } from "@/components/flow/flow-context";
import { euro } from "@/components/genui/offer-registry";
import { COVERS, EXTRAS, VEHICLES, priceOption, type CoverId, type ExtraId, type VehicleId } from "@/lib/fleet";
import {
  EXTRA_KM_RATE,
  HOME_PLACE,
  INCLUDED_KM_PER_DAY,
  PLACE_NAMES,
  STOP_CATEGORIES,
  WHAT_IFS,
  guessDestination,
  knownPlace,
  parseStartDate,
  plannedKm,
  routeKm,
  stopsAlong,
  type StopCategory,
} from "@/lib/manual-trip";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------------ */
/* State                                                               */
/* ------------------------------------------------------------------ */

export interface ManualDraft {
  from: string;
  to: string;
  start: string; // yyyy-mm-dd
  days: number;
  stops: number[];
  unlimitedKm: boolean;
  vehicle: VehicleId;
  cover: CoverId;
  extras: ExtraId[];
}

function nextSaturday() {
  const d = new Date();
  d.setDate(d.getDate() + ((6 - d.getDay() + 7) % 7 || 7));
  return d.toISOString().slice(0, 10);
}

/** Call from an event handler: the default pickup date depends on today. */
export function newDraft(): ManualDraft {
  return { ...EMPTY_DRAFT, start: nextSaturday() };
}

/** What the AI already knows about the trip, plus the option Lukas wants to adjust. */
export interface DraftSeed {
  text?: string;
  from?: string;
  to?: string;
  startDate?: string;
  when?: string;
  days?: number;
  distanceKm?: number;
  conditions?: string[];
  vehicle?: VehicleId;
  cover?: CoverId;
  extras?: ExtraId[];
}

/** A draft prefilled from what's already chosen: the AI's trip and, if any, one of its options. Call from an event handler. */
export function seedDraft(seed: DraftSeed): ManualDraft {
  const d = newDraft();
  const from = knownPlace(seed.from) ?? HOME_PLACE;
  const named = knownPlace(seed.to);
  const to = named && named !== from ? named : guessDestination(from, seed);
  const start = (seed.startDate && /^\d{4}-\d{2}-\d{2}$/.test(seed.startDate) ? seed.startDate : undefined) ?? parseStartDate(seed.when) ?? d.start;
  const extras = seed.extras ?? [];
  return {
    ...d,
    from,
    to,
    start,
    days: seed.days ? Math.min(21, Math.max(1, Math.round(seed.days))) : d.days,
    vehicle: seed.vehicle && VEHICLES[seed.vehicle] ? seed.vehicle : d.vehicle,
    cover: seed.cover && COVERS[seed.cover] ? seed.cover : d.cover,
    // unlimited km has its own switch on the plan step
    unlimitedKm: extras.includes("unlimited_km"),
    extras: extras.filter((e) => e !== "unlimited_km" && !!EXTRAS[e]),
  };
}

export const EMPTY_DRAFT: ManualDraft = {
  from: "Munich Airport",
  to: "",
  start: "",
  days: 3,
  stops: [],
  unlimitedKm: false,
  vehicle: "coupe",
  cover: "smart",
  extras: [],
};

export const MANUAL_STEPS = ["Route", "Plan", "Car", "Cover"] as const;

const DAY = 86_400_000;
const fmtDay = (iso: string, plus = 0) =>
  new Date(new Date(`${iso}T12:00`).getTime() + plus * DAY).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });

function extrasOf(d: ManualDraft): ExtraId[] {
  return d.unlimitedKm ? [...d.extras, "unlimited_km"] : d.extras;
}

function priceOf(d: ManualDraft) {
  return priceOption(d.vehicle, d.cover, extrasOf(d), { unit: "days", amount: d.days });
}

/** What the confirm and key screens need once Lukas has chosen everything himself. */
export function finishDraft(d: ManualDraft) {
  const picked: PickedOption = {
    tag: "Your choice",
    vehicle: d.vehicle,
    cover: d.cover,
    extras: extrasOf(d),
    why: "",
    risks: [],
  };
  const trip = {
    summary: `${d.from} to ${d.to}`,
    when: `${fmtDay(d.start)} to ${fmtDay(d.start, d.days)} · ${d.from} → ${d.to}`,
    durationUnit: "days" as const,
    durationAmount: d.days,
    distanceKm: plannedKm(d.from, d.to, d.stops).total,
  };
  return { picked, trip };
}

/** How the booking is listed on the trips page. */
export function bookingMeta(d: ManualDraft) {
  return { title: `${d.from} → ${d.to}`, when: `${fmtDay(d.start)} to ${fmtDay(d.start, d.days)}`, place: d.from };
}

/* ------------------------------------------------------------------ */
/* Flow                                                                */
/* ------------------------------------------------------------------ */

interface Props {
  draft: ManualDraft;
  setDraft: (fn: (d: ManualDraft) => ManualDraft) => void;
  step: number;
  setStep: (s: number) => void;
  onDone: () => void;
}

export function ManualFlow({ draft, setDraft, step, setStep, onDone }: Props) {
  const set = <K extends keyof ManualDraft>(k: K, v: ManualDraft[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const km = plannedKm(draft.from, draft.to, draft.stops);
  const price = priceOf(draft);

  const actions = [
    { label: "Plan the drive", disabled: !km.one, next: () => setStep(1) },
    { label: "Choose your car", disabled: false, next: () => setStep(2) },
    { label: "Choose cover", disabled: false, next: () => setStep(3) },
    { label: "Review booking", disabled: false, next: onDone },
  ][step];

  return (
    <>
      <div className="px-5 pt-5 pb-48">
        {/* once the route is set, every step can be revisited, forwards too */}
        <Progress step={step} reachable={km.one ? MANUAL_STEPS.length - 1 : 0} onPick={setStep} />
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={step}
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -24 }}
            transition={{ duration: 0.25, ease: [0.2, 0.8, 0.2, 1] }}
            className="pt-5"
          >
            {step === 0 && <RouteStep draft={draft} set={set} />}
            {step === 1 && <PlanStep draft={draft} set={set} />}
            {step === 2 && <CarStep draft={draft} set={set} />}
            {step === 3 && <CoverStep draft={draft} set={set} />}
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="absolute inset-x-0 bottom-0 bg-[linear-gradient(to_top,var(--sheet)_calc(100%-2rem),transparent)] px-5 pt-8 pb-[max(env(safe-area-inset-bottom),20px)]">
        {step >= 2 && (
          <div className="mb-3 flex items-end justify-between gap-4">
            <p className="font-display text-[32px] leading-none font-semibold tracking-[-0.01em] tnum">{euro(price.total)}</p>
            <p className="text-right text-[13px] leading-snug text-graphite">
              All-in for {draft.days} {draft.days === 1 ? "day" : "days"}
            </p>
          </div>
        )}
        <button
          type="button"
          onClick={actions.next}
          disabled={actions.disabled}
          className="h-14 w-full rounded-full bg-ink text-[16px] font-medium text-on-ink transition-all active:scale-[0.98] disabled:bg-ink/25"
        >
          {actions.label}
        </button>
      </div>
    </>
  );
}

function Progress({ step, reachable, onPick }: { step: number; reachable: number; onPick: (i: number) => void }) {
  return (
    <ol className="grid grid-cols-4 gap-1.5" aria-label="Steps">
      {MANUAL_STEPS.map((label, i) => (
        <li key={label}>
          <button
            type="button"
            onClick={() => onPick(i)}
            disabled={i === step || i > Math.max(step, reachable)}
            aria-current={i === step ? "step" : undefined}
            className="flex w-full flex-col gap-1.5 text-left disabled:cursor-default"
          >
            <span className={cn("h-1 rounded-full transition-colors", i <= step ? "bg-ink" : "bg-ink/12")} />
            <span className={cn("text-[12px]", i === step ? "font-medium text-ink" : "text-graphite")}>{label}</span>
          </button>
        </li>
      ))}
    </ol>
  );
}

type Setter = <K extends keyof ManualDraft>(k: K, v: ManualDraft[K]) => void;

function Title({ children, sub }: { children: React.ReactNode; sub?: string }) {
  return (
    <header className="mb-5">
      <h2 className="font-display text-[30px] leading-[1.04] font-semibold tracking-[-0.01em]">{children}</h2>
      {sub && <p className="mt-1.5 text-[15px] leading-snug text-graphite">{sub}</p>}
    </header>
  );
}

/* ------------------------------ route ------------------------------- */

function RouteStep({ draft, set }: { draft: ManualDraft; set: Setter }) {
  const one = routeKm(draft.from, draft.to);
  const known = (v: string) => PLACE_NAMES.find((n) => n.toLowerCase() === v.trim().toLowerCase());
  const tip = one
    ? `About ${one} km one way by road.`
    : !draft.from.trim()
      ? "Where do you start?"
      : !draft.to.trim()
        ? "Where to?"
        : !known(draft.from) || !known(draft.to)
          ? "Pick a place from the list."
          : "Pick two different places.";

  return (
    <>
      <Title>Where to, and when?</Title>
      <div className="divide-y divide-hairline overflow-hidden rounded-2xl bg-raised ring-1 ring-field-edge">
        {(["from", "to"] as const).map((k) => (
          <label key={k} className="flex min-h-13 items-center gap-3 px-4 focus-within:shadow-[inset_3px_0_0_var(--ink)]">
            <span className="w-12 shrink-0 text-[14px] text-graphite">{k === "from" ? "From" : "To"}</span>
            <input
              list="sevent-places"
              value={draft[k]}
              onChange={(e) => set(k, e.target.value)}
              onBlur={(e) => set(k, known(e.target.value) ?? e.target.value)}
              placeholder={k === "from" ? "Pickup place" : "Destination"}
              autoComplete="off"
              className="min-w-0 flex-1 bg-transparent py-3 text-right text-[16px] font-medium outline-none placeholder:font-normal placeholder:text-graphite"
            />
          </label>
        ))}
        {/* Pickup and Days get a row each: side by side, the date input's own width pushed the + off the card */}
        <label className="flex min-h-13 items-center gap-3 px-4 focus-within:shadow-[inset_3px_0_0_var(--ink)]">
          <span className="w-12 shrink-0 text-[14px] text-graphite">Pickup</span>
          <input
            type="date"
            value={draft.start}
            onChange={(e) => e.target.value && set("start", e.target.value)}
            className="min-w-0 flex-1 bg-transparent py-3 text-right text-[16px] font-medium outline-none [color-scheme:dark]"
          />
        </label>
        <div className="flex min-h-13 items-center gap-1 pr-2 pl-4">
          <span className="flex-1 text-[14px] text-graphite">Days</span>
          <div className="flex items-center gap-1">
            <button type="button" aria-label="One day less" onClick={() => set("days", Math.max(1, draft.days - 1))} className="flex size-11 items-center justify-center rounded-full active:bg-ink/5">
              <Minus className="size-4" />
            </button>
            <span className="w-6 text-center text-[16px] font-medium tnum" aria-live="polite">
              {draft.days}
            </span>
            <button type="button" aria-label="One day more" onClick={() => set("days", Math.min(21, draft.days + 1))} className="flex size-11 items-center justify-center rounded-full active:bg-ink/5">
              <Plus className="size-4" />
            </button>
          </div>
        </div>
      </div>
      <datalist id="sevent-places">
        {PLACE_NAMES.map((n) => (
          <option key={n} value={n} />
        ))}
      </datalist>
      <p className="mt-3 px-1 text-[14px] text-graphite">{tip}</p>
    </>
  );
}

/* ------------------------------- plan ------------------------------- */

function PlanStep({ draft, set }: { draft: ManualDraft; set: Setter }) {
  const [cat, setCat] = useState<StopCategory | "all">("all");
  const km = plannedKm(draft.from, draft.to, draft.stops);
  const included = INCLUDED_KM_PER_DAY * draft.days;
  const over = Math.max(0, km.total - included);
  const scale = Math.max(km.total, included) * 1.15;
  const stops = stopsAlong(draft.from, draft.to);
  const shown = stops.filter((s) => cat === "all" || s.cat === cat);
  const unlimited = EXTRAS.unlimited_km.perDay ?? 0;

  const toggleStop = (id: number) =>
    set("stops", draft.stops.includes(id) ? draft.stops.filter((x) => x !== id) : [...draft.stops, id]);

  return (
    <>
      <Title>Mileage and stops</Title>

      <section className="rounded-[20px] bg-raised p-4 ring-1 ring-hairline">
        <div className="flex items-baseline justify-between">
          <span className="text-[15px] font-medium">Planned driving</span>
          <span className="font-display text-[22px] font-semibold tnum">{km.total} km</span>
        </div>
        <div className="relative mt-3 h-2 rounded-full bg-ink/8" aria-hidden>
          <div className="absolute inset-y-0 left-0 rounded-full bg-ink transition-all duration-500" style={{ width: `${(Math.min(km.total, included) / scale) * 100}%` }} />
          {!draft.unlimitedKm && over > 0 && (
            <div
              className="absolute inset-y-0 rounded-r-full bg-[repeating-linear-gradient(45deg,var(--signal)_0_4px,transparent_4px_8px)] transition-all duration-500"
              style={{ left: `${(included / scale) * 100}%`, width: `${(over / scale) * 100}%` }}
            />
          )}
          {!draft.unlimitedKm && (
            <div className="absolute -inset-y-1 w-0.5 bg-ink shadow-[0_0_0_2px_var(--sheet)] transition-all duration-500" style={{ left: `${(included / scale) * 100}%` }} />
          )}
        </div>
        <p className="mt-2 text-[13px] text-graphite tnum">
          {km.one * 2} km there and back{km.detours ? `, ${km.detours} km for stops` : ""}, {km.local} km around town
        </p>

        <div className="mt-4 grid gap-2" role="radiogroup" aria-label="Mileage">
          <Choice
            on={!draft.unlimitedKm}
            onClick={() => set("unlimitedKm", false)}
            title={`${included} km included`}
            price="Included"
            desc={`Then €${EXTRA_KM_RATE.toFixed(2)} per extra km`}
            note={over ? { warn: true, text: `About ${over} km over, around ${euro(Math.round(over * EXTRA_KM_RATE))} at return` } : { text: "Fits your plan" }}
          />
          <Choice
            on={draft.unlimitedKm}
            onClick={() => set("unlimitedKm", true)}
            title="Unlimited km"
            price={`+${euro(unlimited)}/day`}
            desc="Drive as far as you like"
            note={{ text: "Fits your plan" }}
          />
        </div>
      </section>

      <section className="mt-4 rounded-[20px] bg-raised p-4 ring-1 ring-hairline">
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-[15px] font-medium">Stops along your route</span>
          <span className="text-[13px] text-graphite">
            {draft.stops.length ? `${draft.stops.length} added` : `${stops.length} nearby`}
          </span>
        </div>
        {stops.length ? (
          <>
            <div className="mt-3 flex flex-wrap gap-x-1.5 gap-y-3">
              {(["all", ...Object.keys(STOP_CATEGORIES)] as const).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCat(c as StopCategory | "all")}
                  className={cn(
                    "tap-target rounded-full px-3.5 py-1.5 text-[13.5px] transition-colors",
                    cat === c ? "bg-ink text-on-ink" : "bg-sheet text-ink ring-1 ring-hairline",
                  )}
                >
                  {c === "all" ? "All" : STOP_CATEGORIES[c as StopCategory]}
                </button>
              ))}
            </div>
            <ul className="mt-3 divide-y divide-hairline">
              {shown.map((s) => {
                const on = draft.stops.includes(s.id);
                return (
                  <li key={s.id} className="flex items-center gap-3 py-2.5">
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] font-medium">{s.name}</span>
                      <span className="block text-[13px] text-graphite">
                        {s.where} · {STOP_CATEGORIES[s.cat]} · +{s.detour} km
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleStop(s.id)}
                      aria-pressed={on}
                      className={cn(
                        "tap-target h-9 shrink-0 rounded-full px-3.5 text-[13.5px] font-medium transition-colors",
                        on ? "bg-ink text-on-ink" : "bg-raised text-ink ring-1 ring-hairline",
                      )}
                    >
                      {on ? "Added" : "Add stop"}
                    </button>
                  </li>
                );
              })}
            </ul>
          </>
        ) : (
          <p className="mt-2 text-[14px] text-graphite">No stops we know of near this route yet.</p>
        )}
      </section>
    </>
  );
}

function Choice({
  on,
  onClick,
  title,
  price,
  desc,
  note,
}: {
  on: boolean;
  onClick: () => void;
  title: string;
  price: string;
  desc: string;
  note?: { text: string; warn?: boolean };
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={on}
      onClick={onClick}
      className={cn(
        "grid w-full grid-cols-[1fr_auto] gap-x-3 gap-y-0.5 rounded-2xl px-3.5 py-3 text-left transition-[box-shadow,background]",
        on ? "bg-raised ring-[1.5px] ring-ink" : "bg-sheet ring-1 ring-transparent",
      )}
    >
      <span className="text-[15px] font-medium">{title}</span>
      <span className="text-right text-[14px] tnum">{price}</span>
      <span className="col-span-2 text-[13px] text-graphite">{desc}</span>
      {note && (
        <span className={cn("col-span-2 mt-0.5 text-[13px]", note.warn ? "text-signal-ink" : "text-ink")}>
          {note.warn ? note.text : `✓ ${note.text}`}
        </span>
      )}
    </button>
  );
}

/* ------------------------------- car -------------------------------- */

function CarStep({ draft, set }: { draft: ManualDraft; set: Setter }) {
  const km = plannedKm(draft.from, draft.to, draft.stops).total;
  return (
    <>
      <Title sub="Tap a car to see it up close.">Pick your car</Title>
      <ul className="grid gap-2" role="radiogroup" aria-label="Car">
        {Object.values(VEHICLES).map((v) => {
          const on = draft.vehicle === v.id;
          const short = v.maxKmTrip !== null && km > v.maxKmTrip;
          return (
            <li key={v.id}>
              <button
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => set("vehicle", v.id)}
                className={cn(
                  "grid w-full grid-cols-[1fr_auto] gap-x-3 rounded-2xl px-4 py-3 text-left transition-[box-shadow,background]",
                  on ? "bg-raised ring-[1.5px] ring-ink" : "bg-raised/60 ring-1 ring-hairline",
                )}
              >
                <span className="text-[16px] font-medium">
                  {v.name} <span className="text-[13px] font-normal whitespace-nowrap text-graphite">or similar</span>
                </span>
                <span className="text-right text-[15px] font-medium tnum">
                  {euro(v.perDay)}
                  <span className="text-[13px] font-normal text-graphite">/day</span>
                </span>
                <span className="col-span-2 mt-0.5 text-[13px] text-graphite">
                  {v.type} · {v.seats} {v.seats === 1 ? "seat" : "seats"} · fits {v.luggage}
                </span>
                {short && (
                  <span className="col-span-2 mt-1 text-[13px] text-signal-ink">
                    Range {v.range}, your trip is {km} km
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}

/* ------------------------------ cover ------------------------------- */

function CoverStep({ draft, set }: { draft: ManualDraft; set: Setter }) {
  const [whatIf, setWhatIf] = useState<(typeof WHAT_IFS)[number]["id"] | null>(null);
  const scenario = WHAT_IFS.find((w) => w.id === whatIf);
  const pay = scenario ? scenario.pays[draft.cover] : 0;
  const better = scenario
    ? Object.values(COVERS).find((c) => scenario.pays[c.id] === 0 && c.perDay > COVERS[draft.cover].perDay)
    : undefined;
  const extras = Object.values(EXTRAS).filter((e) => e.id !== "unlimited_km");

  const toggleExtra = (id: ExtraId) =>
    set("extras", draft.extras.includes(id) ? draft.extras.filter((x) => x !== id) : [...draft.extras, id]);

  return (
    <>
      <Title>Cover and extras</Title>

      <div className="grid gap-2" role="radiogroup" aria-label="Cover">
        {Object.values(COVERS).map((c) => {
          const on = draft.cover === c.id;
          return (
            <button
              key={c.id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => set("cover", c.id)}
              className={cn(
                "w-full rounded-2xl px-4 py-3 text-left transition-[box-shadow,background]",
                on ? "bg-raised ring-[1.5px] ring-ink" : "bg-raised/60 ring-1 ring-hairline",
              )}
            >
              <span className="flex items-baseline justify-between gap-3">
                <span className="text-[16px] font-medium">{c.name}</span>
                <span className="text-[14px] tnum">{c.perDay ? `+${euro(c.perDay)}/day` : "Included"}</span>
              </span>
              <span className="mt-0.5 block text-[13.5px] text-graphite">
                {c.excess === 0 ? "You pay €0 if anything happens" : `You pay max ${euro(c.excess)} if anything happens`}
              </span>
              {on && (
                <ul className="mt-2 space-y-1">
                  {c.covers.map((x) => (
                    <li key={x} className="flex items-start gap-2 text-[13.5px] leading-snug first-letter:uppercase">
                      <Check className="mt-0.5 size-4 shrink-0" aria-hidden />
                      <span className="first-letter:uppercase">{x}</span>
                    </li>
                  ))}
                </ul>
              )}
            </button>
          );
        })}
      </div>

      <section className="mt-5">
        <p className="mb-2 text-[15px] font-medium">What if…</p>
        <div className="flex flex-wrap gap-x-1.5 gap-y-3">
          {WHAT_IFS.map((w) => (
            <button
              key={w.id}
              type="button"
              onClick={() => setWhatIf(w.id === whatIf ? null : w.id)}
              aria-pressed={w.id === whatIf}
              className={cn(
                "tap-target rounded-full px-3.5 py-1.5 text-[13.5px] transition-colors",
                w.id === whatIf ? "bg-ink text-on-ink" : "bg-raised text-ink ring-1 ring-hairline",
              )}
            >
              {w.name}
            </button>
          ))}
        </div>
        <AnimatePresence initial={false}>
          {scenario && (
            <motion.div
              key={scenario.id + draft.cover}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="mt-3 rounded-2xl bg-raised p-3.5 text-[14px] ring-1 ring-hairline"
              aria-live="polite"
            >
              <span className="text-graphite">{scenario.what}. </span>
              {pay === 0 ? (
                <span className="font-medium">Covered, you pay €0.</span>
              ) : (
                <span className="font-medium text-signal-ink">You pay up to {euro(pay)}.</span>
              )}
              {pay > 0 && better && (
                <button
                  type="button"
                  onClick={() => set("cover", better.id)}
                  className="tap-target mt-2.5 flex h-9 items-center rounded-full bg-ink px-3.5 text-[13.5px] font-medium text-on-ink"
                >
                  {better.name} covers it · +{euro((better.perDay - COVERS[draft.cover].perDay) * draft.days)}
                </button>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      <section className="mt-5">
        <p className="mb-2 text-[15px] font-medium">Extras</p>
        <ul className="divide-y divide-hairline overflow-hidden rounded-2xl bg-raised ring-1 ring-hairline">
          {extras.map((e) => {
            const on = draft.extras.includes(e.id);
            return (
              <li key={e.id}>
                <button
                  type="button"
                  onClick={() => toggleExtra(e.id)}
                  aria-pressed={on}
                  className="flex min-h-13 w-full items-center gap-3 px-4 py-2.5 text-left"
                >
                  <span className="flex-1 text-[15px]">{e.name}</span>
                  <span className="text-[13.5px] text-graphite tnum">
                    {e.once !== undefined ? (e.once ? `${euro(e.once)} once` : "Free") : `+${euro(e.perDay ?? 0)}/day`}
                  </span>
                  <span
                    aria-hidden
                    className={cn(
                      "flex size-6 items-center justify-center rounded-full transition-colors",
                      on ? "bg-ink text-on-ink" : "ring-1 ring-hairline",
                    )}
                  >
                    {on && <Check className="size-3.5" />}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>
    </>
  );
}
