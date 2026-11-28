"use client";

import { ArrowRight, Check } from "lucide-react";
import { animate, motion, useMotionValue, useTransform } from "motion/react";
import { useEffect, useRef, useState } from "react";

const KNOB = 56;
const TRACK_PADDING = 8;

/** Swipe the knob to the end to confirm. Keyboard: focus + Enter/Space. Optional `sound` plays the moment it confirms. */
export function SwipeToConfirm({ label, onConfirm, sound }: { label: string; onConfirm: () => void; sound?: string }) {
  const track = useRef<HTMLDivElement>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const x = useMotionValue(0);
  const [done, setDone] = useState(false);
  const [maxDrag, setMaxDrag] = useState(256);

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const update = () => {
      setMaxDrag(Math.max(0, el.offsetWidth - KNOB - TRACK_PADDING));
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Preload so playback starts with no delay; still inside the swipe gesture, so autoplay rules allow it.
  useEffect(() => {
    if (!sound) return;
    const a = new Audio(sound);
    a.preload = "auto";
    audio.current = a;
    return () => {
      audio.current = null;
    };
  }, [sound]);

  const fill = useTransform(x, (v) => v + KNOB + 4);
  const labelOpacity = useTransform(x, [0, 120], [1, 0]);

  const confirm = () => {
    if (done) return;
    setDone(true);
    audio.current?.play().catch(() => {});
    animate(x, maxDrag, { type: "spring", stiffness: 400, damping: 40 });
    navigator.vibrate?.(30);
    setTimeout(onConfirm, 380);
  };

  return (
    <div
      ref={track}
      className="relative h-16 w-full touch-pan-y overflow-hidden rounded-full bg-ink select-none"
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
        dragConstraints={{ left: 0, right: maxDrag }}
        dragElastic={0.05}
        dragMomentum={false}
        whileDrag={{ scale: 1.04 }}
        style={{ x }}
        onDrag={() => {
          if (maxDrag > 0 && x.get() >= maxDrag * 0.9) confirm();
        }}
        onDragEnd={(_, info) => {
          if (done) return;
          const pos = x.get();
          const flicked = info.velocity.x > 250 && pos > maxDrag * 0.28;
          if (pos > maxDrag * 0.55 || flicked) confirm();
          else animate(x, 0, { type: "spring", stiffness: 500, damping: 35 });
        }}
        className="absolute top-1 left-1 flex size-14 touch-none cursor-grab items-center justify-center rounded-full bg-white text-ink active:cursor-grabbing"
      >
        {done ? <Check className="size-6" /> : <ArrowRight className="size-6" />}
      </motion.div>
    </div>
  );
}
