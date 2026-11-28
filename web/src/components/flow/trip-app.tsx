"use client";

import { useChat } from "@ai-sdk/react";
import { createStateStore, type Spec, type StateStore } from "@json-render/core";
import { JSONUIProvider, Renderer, useJsonRenderMessage } from "@json-render/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import { ArrowLeft, ArrowUp, Check, KeyRound, Mic, ShieldCheck, Wallet } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { FlowContext, type FlowCtx, type PickedOption } from "@/components/flow/flow-context";
import { EMPTY_DRAFT, ManualFlow, bookingMeta, finishDraft, seedDraft, type ManualDraft } from "@/components/flow/manual-flow";
import { SwipeToConfirm } from "@/components/flow/swipe-to-confirm";
import { euro, offerRegistry } from "@/components/genui/offer-registry";
import { planRegistry } from "@/components/genui/plan-registry";
import { BottomNav } from "@/components/nav/bottom-nav";
import { COVERS, EXTRAS, VEHICLES, priceOption, type Duration, type VehicleId } from "@/lib/fleet";
import { saveBooking } from "@/lib/trips";
import { cn } from "@/lib/utils";

const CarStage = dynamic(() => import("@/components/stage/car-stage"), { ssr: false });

type Screen = "home" | "manual" | "plan" | "offer" | "confirm" | "key";

interface Trip {
  summary?: string;
  when?: string;
  kind?: "getaway" | "long_drive" | "moving" | "city" | "other";
  vehicle?: VehicleId;
  durationUnit?: "hours" | "days";
  durationAmount?: number;
  distanceKm?: number;
  conditions?: string[];
  /** known places and pickup date, so "Adjust this one" opens prefilled */
  from?: string;
  to?: string;
  startDate?: string;
}

const EXAMPLES = ["Alpine lake, Saturday to Sunday", "Moving across town on Saturday", "Home for Christmas, 400 km, 23rd to 27th"];

const sheetSpring = { type: "spring", stiffness: 260, damping: 32 } as const;

function lastAssistant(messages: UIMessage[]) {
  return [...messages].reverse().find((m) => m.role === "assistant");
}

function matchVehicleText(text: string): VehicleId | null {
  const s = text.toLowerCase();
  if (!s) return null;
  if (/\b(formula|f1|f2|race\s*car|single-?seater|track\s*day|circuit)\b/.test(s)) return "formula";
  if (/\b(porsche|911|cabrio|convertible|open[- ]top|sports\s*car|coastal)\b/.test(s)) return "cabrio";
  if (/\b(vito|minivan|8-?seat|family|group)\b/.test(s)) return "minivan";
  if (/\b(iveco|daily|sprinter|cargo\s*van|van|truck|moving|bulky|sofa|bed|wardrobe)\b/.test(s)) return "van";
  if (/\b(bmw|m4|coupe)\b/.test(s)) return "coupe";
  return null;
}

function guessVehicle(
  trip: Trip | undefined,
  planSpec?: Spec | null,
  answers?: Record<string, unknown>,
): VehicleId | null {
  // Check selected ChoiceChips options first so tapping a car/style chip updates the 3D model live.
  if (planSpec?.elements && answers) {
    for (const el of Object.values(planSpec.elements)) {
      if (el.type !== "ChoiceChips") continue;
      const p = el.props as {
        options?: { value?: string; label?: string; hint?: string | null }[];
        value?: { $bindState?: string };
      };
      const key = p.value?.$bindState?.replace("/answers/", "");
      if (!key) continue;
      const selected = answers[key];
      const opt = p.options?.find((o) => o.value === selected);
      if (opt) {
        const hit = matchVehicleText(`${opt.value ?? ""} ${opt.label ?? ""} ${opt.hint ?? ""}`);
        if (hit) return hit;
      }
    }
  }

  // Check Understood chips (e.g. a "Car" chip after a correction).
  if (planSpec?.elements) {
    for (const el of Object.values(planSpec.elements)) {
      if (el.type !== "Understood") continue;
      const items = (el.props as { items?: { label?: string; value?: string }[] })?.items ?? [];
      for (const item of items) {
        const hit = matchVehicleText(`${item.label ?? ""} ${item.value ?? ""}`);
        if (hit) return hit;
      }
    }
  }

  if (!trip) return null;
  if (trip.vehicle && VEHICLES[trip.vehicle]) return trip.vehicle;
  if (trip.kind === "moving") return "van";

  const fromSummary = matchVehicleText(trip.summary ?? "");
  if (fromSummary) return fromSummary;

  const fromConditions = matchVehicleText((trip.conditions ?? []).join(" "));
  if (fromConditions) return fromConditions;

  return trip.kind ? "coupe" : null;
}

/** Questions on the plan screen, so the offer step knows what the answers mean. */
function questionsFromSpec(spec: Spec | null) {
  if (!spec) return [];
  return Object.values(spec.elements ?? {}).flatMap((el) => {
    const p = el.props as Record<string, unknown>;
    const b = p?.value as { $bindState?: string } | undefined;
    return typeof p?.question === "string" && b?.$bindState ? [{ key: b.$bindState.replace("/answers/", ""), question: p.question }] : [];
  });
}

export function TripApp() {
  const [screen, setScreen] = useState<Screen>("home");
  const [sentence, setSentence] = useState("");
  const [picked, setPicked] = useState<PickedOption | null>(null);
  const [focus, setFocus] = useState(0);
  const [correcting, setCorrecting] = useState<{ label: string; value: string } | null>(null);
  const [unlocked, setUnlocked] = useState(false);
  /* step-by-step flow without AI */
  const [mode, setMode] = useState<"ai" | "manual">("ai");
  const [draft, setDraft] = useState<ManualDraft>(EMPTY_DRAFT);
  const [manualStep, setManualStep] = useState(0);

  /* ---------- AI SDK UI: one chat per stage, json-render specs inside ---------- */
  const plan = useChat({ id: "plan", transport: new DefaultChatTransport({ api: "/api/plan" }) });
  const offer = useChat({ id: "offer", transport: new DefaultChatTransport({ api: "/api/offer" }) });

  const planParts = useMemo(() => lastAssistant(plan.messages)?.parts ?? [], [plan.messages]);
  const offerParts = useMemo(() => lastAssistant(offer.messages)?.parts ?? [], [offer.messages]);
  const { spec: planSpec } = useJsonRenderMessage(planParts);
  const { spec: offerSpecRaw } = useJsonRenderMessage(offerParts);
  // While streaming, cards that haven't arrived yet render as skeletons instead of nothing.
  const offerSpec = useMemo(() => {
    if (!offerSpecRaw?.root) return offerSpecRaw;
    const deck = offerSpecRaw.elements[offerSpecRaw.root];
    const missing = (deck?.children ?? []).filter((k) => !offerSpecRaw.elements[k]);
    if (!missing.length) return offerSpecRaw;
    const elements = { ...offerSpecRaw.elements };
    for (const k of missing) elements[k] = { type: "OptionCard", props: {}, children: [] };
    return { ...offerSpecRaw, elements };
  }, [offerSpecRaw]);

  /* ---------- plan state: answers bound by the generated controls ---------- */
  const [store, setStore] = useState<StateStore>(() => createStateStore({}));
  const [answersSnap, setAnswersSnap] = useState<Record<string, unknown>>({});
  const [manualTrip, setManualTrip] = useState<Trip | undefined>();
  const aiTrip = (planSpec?.state as { trip?: Trip } | undefined)?.trip;
  const activeTrip = mode === "manual" ? manualTrip : aiTrip;

  useEffect(() => {
    const sync = () => {
      const snap = store.getSnapshot() as { answers?: Record<string, unknown> };
      setAnswersSnap(snap.answers ?? {});
    };
    sync();
    return store.subscribe(sync);
  }, [store]);
  useEffect(() => {
    const s = planSpec?.state as { trip?: Trip; answers?: Record<string, unknown> } | undefined;
    if (!s) return;
    if (s.trip) {
      store.set("/trip", s.trip);
    }
    for (const [k, v] of Object.entries(s.answers ?? {})) {
      if (store.get(`/answers/${k}`) === undefined) store.set(`/answers/${k}`, v);
    }
  }, [planSpec?.state, store]);

  const aiDuration: Duration = useMemo(
    () => ({ unit: aiTrip?.durationUnit === "hours" ? "hours" : "days", amount: Math.max(1, Math.round(aiTrip?.durationAmount ?? 1)) }),
    [aiTrip],
  );
  const activeDuration: Duration = useMemo(
    () => ({ unit: activeTrip?.durationUnit === "hours" ? "hours" : "days", amount: Math.max(1, Math.round(activeTrip?.durationAmount ?? 1)) }),
    [activeTrip],
  );
  const pickupPlace = mode === "manual" ? draft.from : (aiTrip?.from || "Munich Hauptbahnhof");

  /* ---------- actions ---------- */
  const startPlan = useCallback(
    (text: string) => {
      const t = text.trim();
      if (!t) return;
      setSentence(t);
      setStore(createStateStore({}));
      setManualTrip(undefined);
      setPicked(null);
      setUnlocked(false);
      setMode("ai");
      plan.setMessages([]);
      offer.setMessages([]);
      setScreen("plan");
      void plan.sendMessage({ text: t });
    },
    [plan, offer],
  );

  const showOptions = useCallback(() => {
    const snap = store.getSnapshot() as { answers?: unknown };
    offer.setMessages([]);
    setFocus(0);
    setScreen("offer");
    void offer.sendMessage(
      { text: "Build my three options." },
      { body: { sentence, trip: aiTrip, answers: snap.answers ?? {}, questions: questionsFromSpec(planSpec) } },
    );
  }, [offer, store, sentence, aiTrip, planSpec]);

  /** Open the step-by-step flow from the options, prefilled with an option (or the trip alone). */
  const startManual = useCallback(
    (option?: Pick<PickedOption, "vehicle" | "cover" | "extras">) => {
      setMode("manual");
      setDraft(
        seedDraft({
          text: [aiTrip?.summary, sentence].filter(Boolean).join(" "),
          from: aiTrip?.from,
          to: aiTrip?.to,
          startDate: aiTrip?.startDate,
          when: aiTrip?.when,
          distanceKm: aiTrip?.distanceKm,
          conditions: aiTrip?.conditions,
          days: aiTrip?.durationUnit === "hours" ? 1 : aiTrip?.durationAmount,
          vehicle: option?.vehicle ?? guessVehicle(aiTrip) ?? undefined,
          cover: option?.cover,
          extras: option?.extras,
        }),
      );
      setManualStep(0);
      setPicked(null);
      setUnlocked(false);
      setScreen("manual");
    },
    [aiTrip, sentence],
  );

  const finishManual = useCallback(() => {
    const done = finishDraft(draft);
    setManualTrip(done.trip);
    setPicked(done.picked);
    setScreen("confirm");
  }, [draft]);

  const ctx: FlowCtx = useMemo(
    () => ({
      duration: aiDuration,
      focus,
      setFocus,
      correct: (label, value) => setCorrecting({ label, value }),
      pick: (o) => {
        setMode("ai");
        setPicked(o);
        setScreen("confirm");
      },
      adjust: (o) => startManual(o),
    }),
    [aiDuration, focus, startManual],
  );

  /* ---------- what's on the 3D stage ---------- */
  const offerVehicles = useMemo(() => {
    if (!offerSpec?.root) return [] as (VehicleId | undefined)[];
    const deck = offerSpec.elements[offerSpec.root];
    return (deck?.children ?? []).map((k) => {
      const v = (offerSpec.elements[k]?.props as { vehicle?: VehicleId })?.vehicle;
      return v && VEHICLES[v] ? v : undefined;
    });
  }, [offerSpec]);

  const planVehicle = useMemo(
    () => guessVehicle(aiTrip, planSpec, answersSnap),
    [aiTrip, planSpec, answersSnap],
  );

  const stageVehicle: VehicleId =
    screen === "confirm" || screen === "key"
      ? (picked?.vehicle ?? "coupe")
      : screen === "manual"
        ? draft.vehicle
        : screen === "offer"
        ? (offerVehicles[focus] ?? offerVehicles.find((v): v is VehicleId => !!v) ?? planVehicle ?? "coupe")
        : screen === "plan"
          ? (planVehicle ?? "coupe")
          : "coupe";

  const night = screen === "key";

  return (
    <FlowContext.Provider value={ctx}>
      <main className="relative mx-auto h-dvh w-full max-w-[430px] overflow-hidden bg-studio shadow-[0_0_0_1px_rgba(0,0,0,0.06)] sm:my-0">
        {/* stage */}
        <motion.div
          className="absolute inset-x-0 top-0"
          initial={false}
          animate={{ height: screen === "home" ? "78%" : screen === "manual" ? "40%" : screen === "key" ? "62%" : screen === "offer" ? "38%" : screen === "confirm" ? "36%" : "46%" }}
          transition={sheetSpring}
        >
          <CarStage
            vehicle={stageVehicle}
            mode={night ? "night" : "studio"}
            paint={night ? "#ff5f00" : "#2a2925"}
            autoRotate={screen === "home" || screen === "key"}
            focusY={0.5}
            unlocked={unlocked}
          />
        </motion.div>

        <TopBar
          screen={screen}
          onBack={() => {
            if (screen === "manual" && manualStep > 0) setManualStep(manualStep - 1);
            else if (screen === "manual") {
              // back to the same three options, nothing is fetched again
              setMode("ai");
              setScreen("offer");
            } else setScreen(screen === "offer" ? "plan" : screen === "confirm" ? (mode === "manual" ? "manual" : "offer") : "home");
          }}
        />

        <AnimatePresence mode="popLayout" initial={false}>
          {screen === "home" && <Home key="home" onSubmit={startPlan} />}

          {screen === "manual" && (
            <Sheet key="manual" top="34%">
              <ManualFlow draft={draft} setDraft={setDraft} step={manualStep} setStep={setManualStep} onDone={finishManual} />
            </Sheet>
          )}

          {screen === "plan" && (
            <Sheet key="plan" top="40%">
              <JSONUIProvider registry={planRegistry} store={store}>
                {planSpec?.root ? (
                  <div className="px-5 pt-7 pb-36">
                    <Renderer spec={planSpec} registry={planRegistry} loading={plan.status === "streaming"} />
                  </div>
                ) : (
                  <Thinking lines={["Reading your trip", "Working out the route", "Checking what the weather does there"]} error={plan.error?.message} onRetry={() => startPlan(sentence)} />
                )}
              </JSONUIProvider>
              <BottomAction>
                <button
                  type="button"
                  onClick={showOptions}
                  disabled={plan.status !== "ready" || !planSpec?.root}
                  className="h-14 w-full rounded-full bg-ink text-[16px] font-medium text-white transition-all active:scale-[0.98] disabled:bg-ink/25"
                >
                  {plan.status === "ready" || !planSpec?.root ? "Show my options" : "Still putting it together"}
                </button>
              </BottomAction>
              <AnimatePresence>
                {correcting && (
                  <Correction
                    item={correcting}
                    onClose={() => setCorrecting(null)}
                    onSubmit={(text) => {
                      setCorrecting(null);
                      startPlan(`${sentence}. Correction: ${correcting.label} is actually "${text}".`);
                    }}
                  />
                )}
              </AnimatePresence>
            </Sheet>
          )}

          {screen === "offer" && (
            <Sheet key="offer" top="33%">
              {offerSpec?.root ? (
                <div className="pt-7 pb-10">
                  <JSONUIProvider registry={offerRegistry}>
                    <Renderer spec={offerSpec} registry={offerRegistry} loading={offer.status === "streaming"} />
                  </JSONUIProvider>
                </div>
              ) : (
                <Thinking lines={["Matching cars to your route", "Picking cover for what could go wrong", "Adding up the real total"]} error={offer.error?.message} onRetry={showOptions} />
              )}
            </Sheet>
          )}

          {screen === "confirm" && picked && (
            <Sheet key="confirm" top="31%">
              <Confirm
                picked={picked}
                trip={activeTrip}
                duration={activeDuration}
                onConfirm={() => {
                  saveBooking({
                    ...(mode === "manual"
                      ? bookingMeta(draft)
                      : { title: aiTrip?.summary || sentence, when: aiTrip?.when || "Dates to confirm", place: aiTrip?.from || "Munich Hauptbahnhof" }),
                    vehicle: picked.vehicle,
                    cover: picked.cover,
                    extras: picked.extras,
                    duration: activeDuration,
                    total: priceOption(picked.vehicle, picked.cover, picked.extras, activeDuration).total,
                  });
                  setScreen("key");
                }}
              />
            </Sheet>
          )}

          {screen === "key" && picked && (
            <DigitalKey
              key="key"
              picked={picked}
              trip={activeTrip}
              place={pickupPlace}
              unlocked={unlocked}
              onUnlock={() => {
                setUnlocked(true);
                navigator.vibrate?.([20, 60, 20]);
              }}
              onRestart={() => {
                setScreen("home");
                setUnlocked(false);
              }}
            />
          )}
        </AnimatePresence>

        {screen === "home" && (
          <div className="absolute inset-x-0 bottom-0 z-30">
            <BottomNav />
          </div>
        )}
      </main>
    </FlowContext.Provider>
  );
}

/* ================================================================== */

function TopBar({ screen, onBack }: { screen: Screen; onBack: () => void }) {
  const dark = screen === "key";
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-30 flex items-center justify-between px-4 pt-[max(env(safe-area-inset-top),14px)]">
      {screen !== "home" && screen !== "key" ? (
        <button
          type="button"
          onClick={onBack}
          aria-label="Back"
          className="pointer-events-auto flex size-11 items-center justify-center rounded-full bg-white/80 text-ink backdrop-blur active:scale-95"
        >
          <ArrowLeft className="size-5" />
        </button>
      ) : (
        <span className={cn("font-display text-[19px] font-bold tracking-[-0.02em]", dark ? "text-white" : "text-ink")}>
          Sevent
        </span>
      )}
    </div>
  );
}

function Sheet({ children, top }: { children: React.ReactNode; top: string }) {
  return (
    <motion.section
      initial={{ y: "100%" }}
      animate={{ y: 0 }}
      exit={{ y: "100%", transition: { duration: 0.25 } }}
      transition={sheetSpring}
      style={{ top }}
      className="absolute inset-x-0 bottom-0 z-20 flex flex-col overflow-hidden rounded-t-[28px] bg-sheet shadow-[0_-1px_0_rgba(0,0,0,0.06)]"
    >
      <div aria-hidden className="mx-auto mt-2.5 h-1 w-9 shrink-0 rounded-full bg-ink/15" />
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{children}</div>
    </motion.section>
  );
}

function BottomAction({ children }: { children: React.ReactNode }) {
  return (
    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-sheet via-sheet/95 to-sheet/0 px-5 pt-8 pb-[max(env(safe-area-inset-bottom),20px)]">
      {children}
    </div>
  );
}

function Thinking({ lines, error, onRetry }: { lines: string[]; error?: string; onRetry: () => void }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((x) => Math.min(x + 1, lines.length - 1)), 1400);
    return () => clearInterval(t);
  }, [lines.length]);
  if (error)
    return (
      <div className="px-5 pt-8">
        <p className="font-display text-[24px] font-semibold tracking-[-0.02em]">That didn&apos;t come through.</p>
        <p className="mt-2 text-[15px] text-graphite">Sevent didn&apos;t answer. Your trip is still here, so just try again.</p>
        <button type="button" onClick={onRetry} className="mt-5 h-12 rounded-full bg-ink px-6 text-white">
          Try again
        </button>
      </div>
    );
  return (
    <div className="px-5 pt-8" role="status" aria-live="polite">
      <AnimatePresence mode="wait">
        <motion.p
          key={i}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          className="font-display text-[26px] leading-tight font-semibold tracking-[-0.02em]"
        >
          {lines[i]}
        </motion.p>
      </AnimatePresence>
      <div className="mt-7 space-y-3" aria-hidden>
        <div className="h-11 w-4/5 animate-pulse rounded-full bg-ink/6" />
        <div className="h-11 w-3/5 animate-pulse rounded-full bg-ink/6 [animation-delay:150ms]" />
        <div className="h-24 w-full animate-pulse rounded-2xl bg-ink/6 [animation-delay:300ms]" />
      </div>
    </div>
  );
}

/* ------------------------------- home ------------------------------- */

type SpeechRec = {
  lang: string;
  interimResults: boolean;
  onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
  onerror: () => void;
  onend: () => void;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

const noopSubscribe = () => () => {};
function getSpeechRecognition(): (new () => SpeechRec) | undefined {
  if (typeof window === "undefined") return undefined;
  const w = window as unknown as Record<string, unknown>;
  return (w.SpeechRecognition ?? w.webkitSpeechRecognition) as (new () => SpeechRec) | undefined;
}

function Home({ onSubmit }: { onSubmit: (t: string) => void }) {
  const [text, setText] = useState("");
  const [listening, setListening] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const recRef = useRef<SpeechRec | null>(null);
  const SR = useSyncExternalStore(noopSubscribe, getSpeechRecognition, () => undefined);

  useEffect(() => {
    return () => {
      recRef.current?.abort();
      recRef.current = null;
    };
  }, []);

  const listen = () => {
    if (!SR) return;
    if (listening && recRef.current) {
      recRef.current.stop();
      return;
    }
    const r = new SR();
    r.lang = "en-GB";
    r.interimResults = true;
    r.onresult = (e) => setText(Array.from(e.results).map((x) => x[0].transcript).join(""));
    r.onerror = () => {
      setListening(false);
      recRef.current = null;
    };
    r.onend = () => {
      setListening(false);
      recRef.current = null;
    };
    recRef.current = r;
    setListening(true);
    try {
      r.start();
    } catch {
      setListening(false);
      recRef.current = null;
    }
  };

  return (
    <>
      <motion.h1
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0 }}
        transition={{ delay: 0.15, duration: 0.5 }}
        className="absolute top-[13%] left-5 z-10 max-w-[12ch] font-display text-[44px] leading-[0.95] font-semibold tracking-[-0.045em] text-ink"
      >
        Where to, and when?
      </motion.h1>
      <motion.section
        initial={{ y: 40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: "100%" }}
        transition={sheetSpring}
        className="absolute inset-x-0 bottom-0 z-20 rounded-t-[28px] bg-sheet px-4 pt-4 pb-[calc(max(env(safe-area-inset-bottom),16px)+72px)]"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit(text);
          }}
          className="flex items-end gap-2 rounded-[22px] bg-white p-1.5 pl-4 ring-1 ring-hairline focus-within:ring-2 focus-within:ring-ink"
        >
          <label htmlFor="trip" className="sr-only">
            Your trip in one sentence
          </label>
          <textarea
            id="trip"
            ref={inputRef}
            rows={1}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                onSubmit(text);
              }
            }}
            placeholder="Say where and when, like a text to a friend"
            className="max-h-28 min-h-11 flex-1 resize-none bg-transparent py-2.5 text-[17px] leading-snug outline-none placeholder:text-graphite/80 field-sizing-content"
          />
          {SR && !text.trim() && (
            <button type="button" onClick={listen} aria-label={listening ? "Stop listening" : "Say it instead"} className={cn("flex size-11 items-center justify-center rounded-full text-ink", listening && "bg-signal text-white")}>
              <Mic className="size-5" />
            </button>
          )}
          {text.trim() && (
            <button type="submit" aria-label="Plan my trip" className="flex size-11 items-center justify-center rounded-full bg-signal text-white active:scale-95">
              <ArrowUp className="size-5" />
            </button>
          )}
        </form>
        <p className="mt-4 mb-2 px-1 text-[13px] text-graphite">Or try one of these</p>
        <ul className="flex flex-col gap-1">
          {EXAMPLES.map((e) => (
            <li key={e}>
              <button
                type="button"
                onClick={() => onSubmit(e)}
                className="flex min-h-11 w-full items-center rounded-xl px-1 text-left text-[16px] text-ink transition-colors hover:text-signal-ink active:bg-ink/5"
              >
                {e}
              </button>
            </li>
          ))}
        </ul>
      </motion.section>
    </>
  );
}

/* ---------------------------- correction ---------------------------- */

function Correction({ item, onClose, onSubmit }: { item: { label: string; value: string }; onClose: () => void; onSubmit: (t: string) => void }) {
  const [text, setText] = useState("");
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 z-40 flex items-end bg-ink/30" onClick={onClose}>
      <motion.form
        initial={{ y: 40 }}
        animate={{ y: 0 }}
        exit={{ y: 40 }}
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          if (text.trim()) onSubmit(text.trim());
        }}
        className="w-full rounded-t-[28px] bg-sheet p-5 pb-[max(env(safe-area-inset-bottom),20px)]"
      >
        <p className="text-[13px] text-graphite">
          {item.label}: I had &ldquo;{item.value}&rdquo;
        </p>
        <label htmlFor="fix" className="mt-1 block font-display text-[24px] font-semibold tracking-[-0.02em]">
          What&apos;s it actually?
        </label>
        <input
          id="fix"
          autoFocus
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="mt-4 h-13 w-full rounded-2xl bg-white px-4 text-[17px] ring-1 ring-hairline outline-none focus:ring-2 focus:ring-ink"
        />
        <button type="submit" className="mt-3 h-13 w-full rounded-full bg-ink text-[16px] font-medium text-white disabled:opacity-40" disabled={!text.trim()}>
          Update my plan
        </button>
      </motion.form>
    </motion.div>
  );
}

/* ------------------------------ confirm ------------------------------ */

function Confirm({ picked, trip, duration, onConfirm }: { picked: PickedOption; trip?: Trip; duration: Duration; onConfirm: () => void }) {
  const v = VEHICLES[picked.vehicle];
  const c = COVERS[picked.cover];
  const price = priceOption(picked.vehicle, picked.cover, picked.extras, duration);
  return (
    <div className="flex min-h-full flex-col px-5 pt-6 pb-60">
      <h2 className="font-display text-[30px] leading-[1.04] font-semibold tracking-[-0.03em]">
        {v.name} <span className="font-sans text-[16px] font-normal tracking-normal text-graphite">or similar</span>
      </h2>
      {trip?.when && <p className="mt-1 text-[15px] text-graphite">{trip.when}</p>}

      <dl className="mt-6 divide-y divide-hairline rounded-2xl bg-white ring-1 ring-hairline">
        <Row label="Cover" value={c.excess === 0 ? `${c.name}, €0 to pay` : `${c.name}, max ${euro(c.excess)}`} />
        {picked.extras.some((e) => !!EXTRAS[e]) && (
          <Row
            label="Extras"
            value={[...new Set(picked.extras)].map((e) => EXTRAS[e]?.name).filter(Boolean).join(", ")}
          />
        )}
        <Row label="Driver" value="You, licence checked" icon={<ShieldCheck className="size-4 text-ink" />} />
        <Row label="Pay with" value="Wallet, on swipe" icon={<Wallet className="size-4 text-ink" />} />
      </dl>

      <BottomAction>
        <div className="mb-4 flex items-end justify-between gap-4">
          <p className="font-display text-[40px] leading-none font-semibold tracking-[-0.035em] tnum">{euro(price.total)}</p>
          <p className="max-w-[18ch] text-right text-[13px] leading-snug text-graphite">All-in, under-23 fee included</p>
        </div>
        <SwipeToConfirm label="Swipe to book" onConfirm={onConfirm} />
        <p className="mt-2.5 text-center text-[13px] text-graphite">Nothing added at the counter. Free cancellation until pickup.</p>
      </BottomAction>
    </div>
  );
}

function Row({ label, value, icon }: { label: string; value: string; icon?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 px-4 py-3.5 text-[15px]">
      <dt className="text-graphite">{label}</dt>
      <dd className="flex items-center gap-1.5 text-right font-medium">
        {icon}
        {value}
      </dd>
    </div>
  );
}

/* -------------------------------- key -------------------------------- */

function DigitalKey({
  picked,
  trip,
  place,
  unlocked,
  onUnlock,
  onRestart,
}: {
  picked: PickedOption;
  trip?: Trip;
  place: string;
  unlocked: boolean;
  onUnlock: () => void;
  onRestart: () => void;
}) {
  const v = VEHICLES[picked.vehicle];
  return (
    <motion.section
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.8, delay: 0.3 }}
      className="absolute inset-x-0 bottom-0 z-20 h-[44%] rounded-t-[28px] bg-night px-5 pt-6 pb-[max(env(safe-area-inset-bottom),20px)] text-white"
    >
      <div className="flex items-start justify-between">
        <div>
          <p className="text-[14px] text-white/55">Your key</p>
          <p className="mt-0.5 font-display text-[26px] leading-tight font-semibold tracking-[-0.025em]">{v.name}</p>
          <p className="mt-1 text-[14px] text-white/55">{trip?.when ?? "Ready when you are"}</p>
        </div>
        <span className="rounded-lg bg-white px-2 py-1 font-display text-[14px] font-semibold tracking-wide text-ink tnum">M SX 2030</span>
      </div>
      <p className="mt-4 text-[14px] leading-snug text-white/70">{place}, level −1, bay 14. Walk up, unlock, drive.</p>

      <div className="mt-6 flex items-center gap-4">
        <button
          type="button"
          onClick={onUnlock}
          aria-pressed={unlocked}
          className={cn(
            "relative flex size-20 shrink-0 items-center justify-center rounded-full transition-colors",
            unlocked ? "bg-white text-ink" : "bg-signal text-white",
          )}
        >
          {!unlocked && <span aria-hidden className="absolute inset-0 animate-ping rounded-full bg-signal/40 [animation-duration:2.2s]" />}
          {unlocked ? <Check className="size-8" /> : <KeyRound className="size-8" />}
          <span className="sr-only">{unlocked ? "Unlocked" : "Unlock"}</span>
        </button>
        <div aria-live="polite">
          <p className="font-display text-[22px] font-semibold tracking-[-0.02em]">{unlocked ? "Unlocked. Drive safe." : "Unlock"}</p>
          <p className="text-[14px] text-white/55">{unlocked ? "Your cover is on from now." : "Hold your phone near the car"}</p>
        </div>
      </div>

      <div className="absolute inset-x-5 bottom-[max(env(safe-area-inset-bottom),20px)] flex justify-between text-[14px] text-white/50">
        <Link href="/trips" className="underline-offset-4 hover:underline">
          See it in trips
        </Link>
        <button type="button" onClick={onRestart} className="underline-offset-4 hover:underline">
          Plan another trip
        </button>
      </div>
    </motion.section>
  );
}
