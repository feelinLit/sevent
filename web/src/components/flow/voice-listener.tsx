"use client";

import { Check, X } from "lucide-react";
import { motion, useMotionValue, useSpring, useTransform } from "motion/react";
import { useEffect, useRef, useState } from "react";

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
 * Full-screen listener: a soft orb that breathes with the voice, the words as they come in,
 * and two ways out. Hands the transcript back on Done, or when the speaker stops talking.
 */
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

  // live loudness, 0..1, smoothed so the orb moves like breath, not like a meter
  const level = useMotionValue(0);
  const soft = useSpring(level, { stiffness: 180, damping: 18, mass: 0.6 });
  const scale = useTransform(soft, [0, 1], [1, 1.32]);
  const halo = useTransform(soft, [0, 1], [1.05, 1.75]);
  const haloOpacity = useTransform(soft, [0, 1], [0.18, 0.42]);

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

  // microphone loudness for the orb; purely visual, the transcript doesn't depend on it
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
          <motion.span aria-hidden style={{ scale: halo, opacity: haloOpacity }} className="absolute inset-6 rounded-full bg-signal blur-2xl" />
          <motion.span
            aria-hidden
            animate={error ? { scale: 0.9 } : { scale: [1, 1.04, 1] }}
            transition={error ? { duration: 0.3 } : { duration: 3.2, repeat: Infinity, ease: "easeInOut" }}
            className="absolute inset-8"
          >
            <motion.span
              style={{ scale }}
              className="block size-full rounded-full shadow-[0_24px_60px_-20px_rgba(23,21,15,0.55)]"
              // ink sphere lit from the top left, with a warm rim where it catches the light
              animate={{ background: error ? "radial-gradient(circle at 32% 28%, #8c8a85 0%, #3d3b36 55%, #17150f 100%)" : "radial-gradient(circle at 32% 28%, #ffb27a 0%, #ff5f00 30%, #3a1d0a 78%, #17150f 100%)" }}
              transition={{ duration: 0.4 }}
            />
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
