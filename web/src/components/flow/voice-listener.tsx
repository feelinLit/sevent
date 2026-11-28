"use client";

import { Check, X } from "lucide-react";
import { motion, useMotionValue, useSpring, useTransform, type MotionValue } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

type Result = ArrayLike<{ transcript: string }> & { isFinal: boolean };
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

const SILENCE_MS = 2800; // after the last word, this much quiet means "that's it"

/** Maps mic loudness to 0..1 on a decibel scale, so normal speech fills the range. */
function loudness(buf: Float32Array) {
  let sum = 0;
  for (const v of buf) sum += v * v;
  const db = 20 * Math.log10(Math.sqrt(sum / buf.length) + 1e-8);
  return Math.min(1, Math.max(0, (db + 58) / 40)); // -58 dB is room hum, -18 dB is a raised voice
}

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
      { color: "rgba(255,95,0,0.6)", speed: 1.6, freq: 1.6, amp: 1, width: 2.5 },
      { color: "rgba(255,178,122,0.55)", speed: -1.1, freq: 2.3, amp: 0.7, width: 2 },
      { color: "rgba(255,255,255,0.95)", speed: 2.2, freq: 1.2, amp: 0.85, width: 2.5 },
    ];
    let raf = 0;
    let t = 0;
    let amp = 0.12;
    const draw = () => {
      const v = level.get();
      t += (1 + v * 1.5) / 60; // a louder voice also moves the wave faster
      const target = stillRef.current ? 0 : 0.12 + v * 0.88;
      amp += (target - amp) * 0.2;
      g.clearRect(0, 0, W, H);
      g.lineCap = "round";
      for (const w of waves) {
        g.beginPath();
        for (let x = 0; x <= W; x += 2) {
          const k = (x / W) * 2 - 1; // -1..1
          const env = Math.exp(-k * k * 3.2); // calm at the edges, tall in the middle
          const y = H / 2 + Math.sin(k * Math.PI * w.freq + t * w.speed * 2) * env * w.amp * amp * H * 0.36;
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

/**
 * Full-screen listener: a circle with a live voice wave and rolling ripples, the words as they come in,
 * and two ways out. Hands the transcript back on the tick, or after a pause in speech.
 */
export function VoiceListener({ SR, onCancel, onDone }: { SR: RecCtor; onCancel: () => void; onDone: (text: string) => void }) {
  const [final, setFinal] = useState("");
  const [interim, setInterim] = useState("");
  const [error, setError] = useState<string | null>(null);
  const textRef = useRef("");
  const recRef = useRef<Rec | null>(null);
  const closed = useRef(false);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  const transcriptRef = useRef<HTMLDivElement>(null);

  // live loudness, 0..1, smoothed so the circle moves like breath, not like a meter
  const level = useMotionValue(0);
  const soft = useSpring(level, { stiffness: 220, damping: 20, mass: 0.5 });
  const pulse = useTransform(soft, [0, 1], [1, 1.14]);
  const glow = useTransform(soft, [0, 1], [1, 1.45]);

  // speech recognition: keeps listening through short pauses, hands the words back after a longer one
  useEffect(() => {
    const r = new SR();
    recRef.current = r;
    r.lang = navigator.language || "en-GB";
    r.interimResults = true;
    r.continuous = true;
    let silence: ReturnType<typeof setTimeout> | undefined;
    let restarts = 0;
    const handBack = () => {
      const t = textRef.current.trim();
      if (!t || closed.current) return;
      closed.current = true;
      r.abort();
      done.current(t);
    };
    r.onresult = (e) => {
      let f = "";
      let i = "";
      for (const res of Array.from(e.results)) {
        if (res.isFinal) f += res[0].transcript;
        else i += res[0].transcript;
      }
      textRef.current = f + i;
      setFinal(f);
      setInterim(i);
      clearTimeout(silence);
      silence = setTimeout(handBack, SILENCE_MS);
    };
    r.onerror = (e) => {
      if (e.error === "aborted" || e.error === "no-speech") return; // no-speech: onend restarts quietly
      closed.current = true;
      setError(
        e.error === "not-allowed" || e.error === "service-not-allowed"
          ? "Sevent can't hear you. Allow the microphone in your browser and try again."
          : e.error === "network"
            ? "Speech needs a connection. Check you're online and tap the circle."
            : "Listening stopped. Tap the circle to try again.",
      );
    };
    r.onend = () => {
      if (closed.current) return;
      if (textRef.current.trim()) return handBack();
      if (restarts++ < 4) {
        try {
          r.start();
        } catch {}
      }
    };
    // start on the next tick, so React's dev double-mount doesn't open two sessions
    const start = setTimeout(() => {
      try {
        r.start();
      } catch {}
    }, 0);
    return () => {
      clearTimeout(start);
      clearTimeout(silence);
      r.onend = null;
      r.onresult = null;
      r.onerror = null;
      r.abort();
    };
  }, [SR]);

  // keep the newest words in view
  useEffect(() => {
    const el = transcriptRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [final, interim]);

  // microphone loudness for the circle; purely visual, the transcript doesn't depend on it
  useEffect(() => {
    let stream: MediaStream | null = null;
    let ctx: AudioContext | null = null;
    let raf = 0;
    let stopped = false;
    navigator.mediaDevices
      ?.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })
      .then(async (s) => {
        if (stopped) return s.getTracks().forEach((t) => t.stop());
        stream = s;
        ctx = new AudioContext();
        if (ctx.state === "suspended") await ctx.resume().catch(() => {});
        const an = ctx.createAnalyser();
        an.fftSize = 1024;
        an.smoothingTimeConstant = 0.6;
        ctx.createMediaStreamSource(s).connect(an);
        const buf = new Float32Array(an.fftSize);
        const tick = () => {
          an.getFloatTimeDomainData(buf);
          level.set(loudness(buf));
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
    setFinal("");
    setInterim("");
    closed.current = false;
    try {
      recRef.current?.start();
    } catch {}
  };

  const finish = () => {
    const t = textRef.current.trim();
    closed.current = true;
    recRef.current?.abort();
    if (t) onDone(t);
    else onCancel();
  };

  const cancel = () => {
    closed.current = true;
    recRef.current?.abort();
    onCancel();
  };

  const heard = (final + interim).trim().length > 0;

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label="Listening"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25 }}
      className="absolute inset-0 z-50 flex flex-col bg-sheet px-5 pt-[max(env(safe-area-inset-top),20px)] pb-[max(env(safe-area-inset-bottom),24px)]"
    >
      <div className="flex flex-1 flex-col items-center justify-center">
        <button
          type="button"
          onClick={error ? restart : finish}
          aria-label={error ? "Try again" : "Use these words"}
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
          <motion.span aria-hidden style={{ scale: glow }} className={cn("absolute inset-10 rounded-full blur-xl transition-colors", error ? "bg-ink/10" : "bg-signal/30")} />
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

        <div className="mt-6 text-center" aria-live="polite">
          {error ? (
            <p className="mx-auto max-w-[28ch] text-[16px] text-graphite">{error}</p>
          ) : (
            <>
              <p className="font-display text-[24px] leading-tight font-semibold tracking-[-0.02em] text-ink">Listening</p>
              <p className="mt-1.5 text-[15px] text-graphite">
                {heard ? "Pause when you're done, or tap the tick." : "Say where and when, like you'd tell a friend."}
              </p>
            </>
          )}
        </div>
      </div>

      {/* what's been heard so far, live: settled words in ink, the guess in progress in grey */}
      <div
        ref={transcriptRef}
        className={cn(
          "mb-4 max-h-36 min-h-[5.5rem] overflow-y-auto rounded-[22px] bg-white px-4 py-3.5 text-[17px] leading-snug ring-1 ring-hairline transition-opacity",
          error && "opacity-50",
        )}
      >
        {heard ? (
          <p>
            <span className="text-ink">{final}</span>
            <span className="text-graphite">{interim}</span>
            {!error && <span aria-hidden className="ml-0.5 inline-block h-[1.05em] w-[2px] translate-y-[3px] animate-pulse bg-signal" />}
          </p>
        ) : (
          <p className="text-graphite/70">Your words show up here as you speak.</p>
        )}
      </div>

      <div className="flex items-center justify-between">
        <button type="button" onClick={cancel} aria-label="Cancel" className="flex size-14 items-center justify-center rounded-full bg-white text-ink ring-1 ring-hairline active:scale-95">
          <X className="size-6" />
        </button>
        <button
          type="button"
          onClick={finish}
          disabled={!heard}
          aria-label="Use these words"
          className="flex size-14 items-center justify-center rounded-full bg-ink text-white transition-opacity active:scale-95 disabled:opacity-30"
        >
          <Check className="size-6" />
        </button>
      </div>
    </motion.div>
  );
}
