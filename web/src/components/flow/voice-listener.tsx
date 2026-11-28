"use client";

import { Check, X } from "lucide-react";
import { motion, useMotionValue, useSpring, useTransform, type MotionValue } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

type Result = ArrayLike<{ transcript: string }> & { isFinal?: boolean };
export type Rec = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: { results: ArrayLike<Result> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};
export type RecCtor = new () => Rec;

/** Browser speech recognition, if there is one. Read it after mount. */
export function speechRecognition(): RecCtor | undefined {
  const w = window as unknown as Record<string, unknown>;
  return (w.SpeechRecognition ?? w.webkitSpeechRecognition) as RecCtor | undefined;
}

/**
 * Full-screen listener: a circle with a live voice wave and rolling ripples, the words as they come in,
 * and two ways out. Hands the transcript back on Done, or when the speaker stops talking.
 */
/** Three layered sine waves, tapered at the edges, whose height follows the voice. */
function Wave({ level, still }: { level: MotionValue<number>; still: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const stillRef = useRef(still);
  useEffect(() => {
    stillRef.current = still;
  }, [still]);

  useEffect(() => {
    const cv = ref.current;
    const g = cv?.getContext("2d");
    if (!cv || !g) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = cv.clientWidth;
    const H = cv.clientHeight;
    cv.width = W * dpr;
    cv.height = H * dpr;
    g.scale(dpr, dpr);
    const waves = [
      { color: "rgba(255,95,0,0.55)", speed: 1.6, freq: 1.6, amp: 1, width: 2.5 },
      { color: "rgba(255,178,122,0.5)", speed: -1.1, freq: 2.3, amp: 0.7, width: 2 },
      { color: "rgba(255,255,255,0.95)", speed: 2.2, freq: 1.2, amp: 0.85, width: 2.5 },
    ];
    let raf = 0;
    let t = 0;
    let quiet = 0.16;
    const draw = () => {
      t += 1 / 60;
      const target = stillRef.current ? 0 : 0.16 + level.get() * 0.84;
      quiet += (target - quiet) * 0.15;
      g.clearRect(0, 0, W, H);
      g.lineCap = "round";
      for (const w of waves) {
        g.beginPath();
        for (let x = 0; x <= W; x += 2) {
          const k = (x / W) * 2 - 1; // -1..1
          const env = Math.exp(-k * k * 3.2); // calm at the edges, tall in the middle
          const y = H / 2 + Math.sin(k * Math.PI * w.freq + t * w.speed * 2) * env * w.amp * quiet * H * 0.34;
          if (x === 0) g.moveTo(x, y);
          else g.lineTo(x, y);
        }
        g.strokeStyle = w.color;
        g.lineWidth = w.width;
        g.stroke();
      }
      raf = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [level]);

  return <canvas ref={ref} className="size-full" />;
}

export function VoiceListener({ SR, onCancel, onDone }: { SR: RecCtor; onCancel: () => void; onDone: (text: string) => void }) {
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const textRef = useRef("");
  const recRef = useRef<Rec | null>(null);
  const cancelled = useRef(false);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });

  // live loudness, 0..1, smoothed so the circle moves like breath, not like a meter
  const level = useMotionValue(0);
  const soft = useSpring(level, { stiffness: 180, damping: 18, mass: 0.6 });
  const pulse = useTransform(soft, [0, 1], [1, 1.12]);

  // speech recognition
  useEffect(() => {
    const r = new SR();
    recRef.current = r;
    r.lang = "en-GB";
    r.interimResults = true;
    r.continuous = false;
    r.onresult = (e) => {
      const t = Array.from(e.results)
        .map((x) => x[0].transcript)
        .join("");
      textRef.current = t;
      setText(t);
    };
    r.onerror = (e) => {
      if (e.error === "aborted") return;
      setError(
        e.error === "not-allowed" || e.error === "service-not-allowed"
          ? "Sevent can't hear you. Allow the microphone in your browser and try again."
          : e.error === "no-speech"
            ? "Didn't catch anything. Tap the circle and try again."
            : "Listening stopped. Tap the circle to try again.",
      );
    };
    r.onend = () => {
      if (cancelled.current) return;
      if (textRef.current.trim()) done.current(textRef.current.trim());
    };
    try {
      r.start();
    } catch {
      // already started (React dev double-mount)
    }
    return () => {
      r.onend = null;
      r.onresult = null;
      r.onerror = null;
      r.abort();
    };
  }, [SR]);

  // microphone loudness for the circle; purely visual, the transcript doesn't depend on it
  useEffect(() => {
    let stream: MediaStream | null = null;
    let ctx: AudioContext | null = null;
    let raf = 0;
    let stopped = false;
    navigator.mediaDevices
      ?.getUserMedia({ audio: true })
      .then((s) => {
        if (stopped) return s.getTracks().forEach((t) => t.stop());
        stream = s;
        ctx = new AudioContext();
        const an = ctx.createAnalyser();
        an.fftSize = 512;
        ctx.createMediaStreamSource(s).connect(an);
        const buf = new Uint8Array(an.fftSize);
        const tick = () => {
          an.getByteTimeDomainData(buf);
          let sum = 0;
          for (const b of buf) sum += ((b - 128) / 128) ** 2;
          level.set(Math.min(1, Math.sqrt(sum / buf.length) * 5));
          raf = requestAnimationFrame(tick);
        };
        tick();
      })
      .catch(() => {});
    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((t) => t.stop());
      ctx?.close();
    };
  }, [level]);

  const restart = () => {
    setError(null);
    textRef.current = "";
    setText("");
    try {
      recRef.current?.start();
    } catch {}
  };

  const finish = () => {
    const t = textRef.current.trim();
    if (t) {
      cancelled.current = true;
      recRef.current?.abort();
      onDone(t);
    } else recRef.current?.stop();
  };

  const cancel = () => {
    cancelled.current = true;
    recRef.current?.abort();
    onCancel();
  };

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label="Listening"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25 }}
      className="absolute inset-0 z-50 flex flex-col bg-sheet px-6 pt-[max(env(safe-area-inset-top),20px)] pb-[max(env(safe-area-inset-bottom),24px)]"
    >
      <div className="flex flex-1 flex-col items-center justify-center">
        <button
          type="button"
          onClick={error ? restart : finish}
          aria-label={error ? "Try again" : "Stop listening"}
          className="relative flex size-56 items-center justify-center"
        >
          {/* ripples that keep rolling out while listening */}
          {!error &&
            [0, 1, 2].map((i) => (
              <motion.span
                key={i}
                aria-hidden
                className="absolute inset-10 rounded-full border border-signal/40"
                initial={{ scale: 1, opacity: 0 }}
                animate={{ scale: [1, 1.9], opacity: [0.7, 0] }}
                transition={{ duration: 2.7, repeat: Infinity, ease: "easeOut", delay: i * 0.9 }}
              />
            ))}
          {/* soft glow that swells with the voice */}
          <motion.span aria-hidden style={{ scale: pulse }} className={cn("absolute inset-10 rounded-full blur-xl transition-colors", error ? "bg-ink/10" : "bg-signal/25")} />
          {/* the circle with the live voice wave inside */}
          <motion.span
            aria-hidden
            style={{ scale: pulse }}
            className={cn(
              "absolute inset-10 overflow-hidden rounded-full transition-colors duration-300",
              error ? "bg-graphite" : "bg-ink shadow-[0_18px_50px_-18px_rgba(23,21,15,0.6)]",
            )}
          >
            <Wave level={soft} still={!!error} />
          </motion.span>
        </button>

        <div className="mt-10 min-h-[6.5rem] w-full text-center" aria-live="polite">
          {error ? (
            <p className="mx-auto max-w-[26ch] text-[17px] text-graphite">{error}</p>
          ) : text ? (
            <p className="font-display text-[26px] leading-tight font-semibold tracking-[-0.02em] text-ink">{text}</p>
          ) : (
            <>
              <p className="font-display text-[26px] leading-tight font-semibold tracking-[-0.02em] text-ink">Listening</p>
              <p className="mt-2 text-[15px] text-graphite">Say where and when, like you&apos;d tell a friend.</p>
            </>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between">
        <button type="button" onClick={cancel} aria-label="Cancel" className="flex size-14 items-center justify-center rounded-full bg-white text-ink ring-1 ring-hairline active:scale-95">
          <X className="size-6" />
        </button>
        <button
          type="button"
          onClick={finish}
          disabled={!!error}
          aria-label="Done"
          className="flex size-14 items-center justify-center rounded-full bg-ink text-white transition-opacity active:scale-95 disabled:opacity-30"
        >
          <Check className="size-6" />
        </button>
      </div>
    </motion.div>
  );
}
