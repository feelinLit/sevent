"use client";

import { ArrowRight, Check } from "lucide-react";
import { animate, motion, useMotionValue, useTransform } from "motion/react";
import { useRef, useState } from "react";

/** Swipe the knob to the end to confirm. Keyboard: focus + Enter/Space. */
export function SwipeToConfirm({ label, onConfirm }: { label: string; onConfirm: () => void }) {
  const track = useRef<HTMLDivElement>(null);
  const x = useMotionValue(0);
  const [done, setDone] = useState(false);
  const KNOB = 56;
  const max = () => (track.current?.offsetWidth ?? 320) - KNOB - 8;
  const fill = useTransform(x, (v) => v + KNOB + 4);
  const labelOpacity = useTransform(x, [0, 120], [1, 0]);

  const confirm = () => {
    if (done) return;
    setDone(true);
    animate(x, max(), { type: "spring", stiffness: 400, damping: 40 });
    navigator.vibrate?.(30);
    setTimeout(onConfirm, 380);
  };

  return (
    <div
      ref={track}
      className="relative h-16 w-full overflow-hidden rounded-full bg-ink select-none"
      role="button"
      tabIndex={0}
      aria-label={label}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          confirm();
        }
      }}
    >
      <motion.div className="absolute inset-y-1 left-1 rounded-full bg-signal" style={{ width: fill }} />
      <motion.span style={{ opacity: labelOpacity }} className="pointer-events-none absolute inset-0 flex items-center justify-center pl-12 text-[16px] font-medium text-white">
        {label}
      </motion.span>
      <motion.div
        drag={done ? false : "x"}
        dragConstraints={{ left: 0, right: max() }}
        dragElastic={0.02}
        dragMomentum={false}
        style={{ x }}
        onDragEnd={() => {
          if (x.get() > max() * 0.82) confirm();
          else animate(x, 0, { type: "spring", stiffness: 500, damping: 35 });
        }}
        className="absolute top-1 left-1 flex size-14 cursor-grab items-center justify-center rounded-full bg-white text-ink active:cursor-grabbing"
      >
        {done ? <Check className="size-6" /> : <ArrowRight className="size-6" />}
      </motion.div>
    </div>
  );
}
