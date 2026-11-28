"use client";

import { defineRegistry, useBoundProp } from "@json-render/react";
import { Check, X } from "lucide-react";
import { motion } from "motion/react";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { useFlow } from "@/components/flow/flow-context";
import { planCatalog } from "@/lib/catalog";
import { VEHICLES, type VehicleId } from "@/lib/fleet";
import { cn } from "@/lib/utils";

const enter = {
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.35, ease: [0.2, 0.8, 0.2, 1] as const },
};

function Question({ children }: { children: React.ReactNode }) {
  return <p className="mb-2.5 text-[15px] font-medium text-ink">{children}</p>;
}

export const { registry: planRegistry } = defineRegistry(planCatalog, {
  components: {
    PlanScreen: ({ props, children }) => (
      <div className="flex flex-col gap-7">
        <header>
          <h2 className="font-display text-[34px] leading-[1.02] font-semibold tracking-[-0.01em] text-ink">
            {props.title}
          </h2>
          {props.subtitle && <p className="mt-2 text-[15px] leading-snug text-graphite">{props.subtitle}</p>}
        </header>
        {children}
      </div>
    ),

    Understood: ({ props }) => {
      const { correct } = useFlow();
      const items = (props.items ?? []).filter((i) => i && i.label && i.value);
      return (
        <motion.div {...enter}>
          <p className="mb-2.5 text-[13px] text-graphite">Tap anything I got wrong.</p>
          <ul className="grid grid-cols-2 gap-2">
            {items.map((item, idx) => (
              <motion.li key={`${item.label}-${idx}`} initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: idx * 0.04 }}>
                <button
                  type="button"
                  onClick={() => correct(item.label, item.value)}
                  className={cn(
                    "flex h-full min-h-14 w-full flex-col justify-center rounded-2xl px-3.5 py-2.5 text-left transition-colors active:scale-[0.98]",
                    item.tone === "heads_up" ? "bg-signal/10 ring-1 ring-signal/30" : "bg-raised/80 ring-1 ring-hairline hover:bg-raised",
                  )}
                >
                  <span className="flex items-center gap-1.5 text-[12px] text-graphite first-letter:uppercase">
                    {item.tone === "heads_up" && <span aria-hidden className="size-1.5 rounded-full bg-signal" />}
                    {item.label}
                  </span>
                  <span className="mt-0.5 text-[15px] leading-snug font-medium text-ink">{item.value}</span>
                </button>
              </motion.li>
            ))}
          </ul>
        </motion.div>
      );
    },

    ChoiceChips: ({ props, bindings }) => {
      const [value, setValue] = useBoundProp<string>(props.value as string, bindings?.value);
      const options = (props.options ?? []).filter((o) => o && o.value && o.label);
      return (
        <motion.fieldset {...enter}>
          <legend className="contents">
            <Question>{props.question}</Question>
          </legend>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={props.question}>
            {options.map((o) => {
              const on = value === o.value;
              return (
                <button
                  key={o.value}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setValue(o.value)}
                  className={cn(
                    "min-h-11 rounded-full px-4 text-[15px] transition-all active:scale-[0.97]",
                    on ? "bg-ink text-on-ink" : "bg-raised/70 text-ink ring-1 ring-hairline hover:bg-raised",
                  )}
                >
                  {o.label}
                </button>
              );
            })}
          </div>
          {options.find((o) => o.value === value)?.hint && (
            <p className="mt-2 text-[13px] text-graphite">{options.find((o) => o.value === value)?.hint}</p>
          )}
        </motion.fieldset>
      );
    },

    TradeoffSlider: ({ props, bindings }) => {
      const [value, setValue] = useBoundProp<number>(props.value as number, bindings?.value);
      const v = typeof value === "number" ? value : 50;
      return (
        <motion.div {...enter}>
          <Question>{props.question}</Question>
          <Slider value={[v]} min={0} max={100} step={1} onValueChange={(x) => setValue(Array.isArray(x) ? x[0] : (x as number))} aria-label={props.question} className="py-3" />
          <div className="mt-1 flex justify-between text-[13px] text-graphite">
            <span>{props.minLabel}</span>
            <span>{props.maxLabel}</span>
          </div>
        </motion.div>
      );
    },

    YesNo: ({ props, bindings }) => {
      const [value, setValue] = useBoundProp<boolean>(props.value as boolean, bindings?.value);
      return (
        <motion.label {...enter} className="flex min-h-14 cursor-pointer items-center justify-between gap-4 rounded-2xl bg-raised/70 px-4 py-3 ring-1 ring-hairline">
          <span>
            <span className="block text-[15px] font-medium">{props.question}</span>
            {props.hint && <span className="block text-[13px] text-graphite">{props.hint}</span>}
          </span>
          <Switch checked={!!value} onCheckedChange={(c) => setValue(!!c)} aria-label={props.question} />
        </motion.label>
      );
    },

    SizeCheck: ({ props }) => {
      const row = (ids: VehicleId[] | undefined, ok: boolean) =>
        (ids ?? []).filter((id) => VEHICLES[id]).map((id) => (
          <li key={id} className="flex items-center gap-2 text-[14px]">
            {ok ? <Check className="size-4 text-ink" aria-label="fits" /> : <X className="size-4 text-graphite" aria-label="doesn't fit" />}
            <span className={ok ? "text-ink" : "text-graphite line-through decoration-graphite/40"}>{VEHICLES[id].type}</span>
          </li>
        ));
      return (
        <motion.div {...enter} className="rounded-2xl bg-raised/70 p-4 ring-1 ring-hairline">
          <p className="text-[15px] font-medium">
            Your {props.item} <span className="font-normal text-graphite">{props.size}</span>
          </p>
          <ul className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1.5">
            {row(props.fits, true)}
            {row(props.tooSmall, false)}
          </ul>
        </motion.div>
      );
    },
  },
});
