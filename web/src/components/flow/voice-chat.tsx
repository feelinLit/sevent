"use client";

import { EndSensitivity, GoogleGenAI, Modality, type LiveServerMessage, type Session } from "@google/genai";
import { Check, RotateCcw, X } from "lucide-react";
import { motion, useMotionValue, useSpring, useTransform, type MotionValue } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { finishTripTool, liveSystemInstruction, type LiveTripResult } from "@/lib/live-rental";
import { cn } from "@/lib/utils";

/** Maps Float32 audio samples to 0..1 on a decibel scale. */
function loudness(buf: Float32Array): number {
  let sum = 0;
  for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
  const db = 20 * Math.log10(Math.sqrt(sum / buf.length) + 1e-8);
  return Math.min(1, Math.max(0, (db + 58) / 40));
}

function downsampleTo16k(input: Float32Array, inputRate: number): Float32Array {
  if (inputRate === 16000) return input;
  const ratio = inputRate / 16000;
  const length = Math.round(input.length / ratio);
  const output = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    const pos = i * ratio;
    const idx = Math.floor(pos);
    const frac = pos - idx;
    const a = input[idx] ?? 0;
    const b = input[idx + 1] ?? a;
    output[i] = a + (b - a) * frac;
  }
  return output;
}

function float32ToPcm16Base64(samples: Float32Array): string {
  const buf = new ArrayBuffer(samples.length * 2);
  const view = new DataView(buf);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  const bytes = new Uint8Array(buf);
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function base64Pcm16ToFloat32(b64: string): Float32Array {
  const binary = atob(b64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) bytes[i] = binary.charCodeAt(i);
  const view = new DataView(bytes.buffer);
  const samples = new Float32Array(len / 2);
  for (let i = 0; i < samples.length; i++) {
    samples[i] = view.getInt16(i * 2, true) / 32768;
  }
  return samples;
}

/** Three layered sine waves, tapered at the edges, whose height follows the active voice. */
function Wave({ level, still, speaking }: { level: MotionValue<number>; still: boolean; speaking: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const stillRef = useRef(still);
  const speakingRef = useRef(speaking);
  useEffect(() => {
    stillRef.current = still;
    speakingRef.current = speaking;
  }, [still, speaking]);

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
      { color: "rgba(255,95,0,0.65)", speed: 1.6, freq: 1.6, amp: 1, width: 2.5 },
      { color: "rgba(255,178,122,0.6)", speed: -1.1, freq: 2.3, amp: 0.7, width: 2 },
      { color: "rgba(255,255,255,0.95)", speed: 2.2, freq: 1.2, amp: 0.85, width: 2.5 },
    ];
    let raf = 0;
    let t = 0;
    let amp = 0.12;
    const draw = () => {
      const v = level.get();
      t += (1 + v * 1.6 + (speakingRef.current ? 0.5 : 0)) / 60;
      const target = stillRef.current ? 0 : 0.14 + v * 0.86;
      amp += (target - amp) * 0.2;
      g.clearRect(0, 0, W, H);
      g.lineCap = "round";
      for (const w of waves) {
        g.beginPath();
        for (let x = 0; x <= W; x += 2) {
          const k = (x / W) * 2 - 1;
          const env = Math.exp(-k * k * 3.2);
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

export function VoiceChat({
  onCancel,
  onComplete,
  onFallbackText,
}: {
  onCancel: () => void;
  onComplete: (result: LiveTripResult) => void;
  onFallbackText: (text: string) => void;
}) {
  const [status, setStatus] = useState<"connecting" | "listening" | "speaking" | "finishing" | "error">("connecting");
  const [error, setError] = useState<string | null>(null);
  const [userText, setUserText] = useState("");
  const [aiText, setAiText] = useState("");
  const [attempt, setAttempt] = useState(0);

  const sessionRef = useRef<Session | null>(null);
  const closedRef = useRef(false);
  const userTextRef = useRef("");
  const aiTurnDoneRef = useRef(true);
  const clearPlaybackRef = useRef<() => void>(() => {});
  const transcriptRef = useRef<HTMLDivElement>(null);
  const onCompleteRef = useRef(onComplete);
  useEffect(() => {
    onCompleteRef.current = onComplete;
  });

  const level = useMotionValue(0);
  const soft = useSpring(level, { stiffness: 220, damping: 20, mass: 0.5 });
  const pulse = useTransform(soft, [0, 1], [1, 1.14]);
  const glow = useTransform(soft, [0, 1], [1, 1.45]);

  useEffect(() => {
    const el = transcriptRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [userText, aiText]);

  useEffect(() => {
    closedRef.current = false;
    setStatus("connecting");
    setError(null);
    setUserText("");
    setAiText("");
    userTextRef.current = "";

    let micStream: MediaStream | null = null;
    let micCtx: AudioContext | null = null;
    let playCtx: AudioContext | null = null;
    let processor: ScriptProcessorNode | null = null;
    let nextPlayTime = 0;
    const activeSources = new Set<AudioBufferSourceNode>();
    let pendingFinishTimer: ReturnType<typeof setTimeout> | undefined;

    const clearPlayback = () => {
      for (const src of activeSources) {
        try {
          src.stop();
        } catch {}
      }
      activeSources.clear();
      if (playCtx) nextPlayTime = playCtx.currentTime;
    };
    clearPlaybackRef.current = clearPlayback;

    const cleanup = () => {
      closedRef.current = true;
      clearTimeout(pendingFinishTimer);
      clearPlayback();
      try {
        processor?.disconnect();
      } catch {}
      micStream?.getTracks().forEach((t) => t.stop());
      micCtx?.close().catch(() => {});
      playCtx?.close().catch(() => {});
      try {
        sessionRef.current?.close();
      } catch {}
      sessionRef.current = null;
    };

    const start = async () => {
      try {
        const res = await fetch("/api/live-token", { method: "POST" });
        const data = (await res.json()) as { token?: string; model?: string; message?: string };
        if (!res.ok || !data.token || !data.model) {
          throw new Error(data.message || "Could not start voice session.");
        }
        if (closedRef.current) return;

        micStream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        });
        if (closedRef.current) {
          micStream.getTracks().forEach((t) => t.stop());
          return;
        }

        playCtx = new AudioContext({ sampleRate: 24000 });
        if (playCtx.state === "suspended") await playCtx.resume().catch(() => {});
        nextPlayTime = playCtx.currentTime;

        const ai = new GoogleGenAI({ apiKey: data.token, apiVersion: "v1alpha" });
        const session = await ai.live.connect({
          model: data.model,
          config: {
            responseModalities: [Modality.AUDIO],
            systemInstruction: { parts: [{ text: liveSystemInstruction() }] },
            tools: [{ functionDeclarations: [finishTripTool] }],
            inputAudioTranscription: {},
            outputAudioTranscription: {},
            realtimeInputConfig: {
              automaticActivityDetection: {
                endOfSpeechSensitivity: EndSensitivity.END_SENSITIVITY_LOW,
                silenceDurationMs: 1100,
              },
            },
          },
          callbacks: {
            onopen: () => {
              if (closedRef.current) return;
              setStatus("listening");
            },
            onmessage: (msg: LiveServerMessage) => {
              if (closedRef.current) return;

              // Handle tool call when Sevent finishes collecting trip details
              if (msg.toolCall?.functionCalls?.length) {
                for (const call of msg.toolCall.functionCalls) {
                  if (call.name === "finish_trip_planning" && call.args) {
                    const result = call.args as unknown as LiveTripResult;
                    setStatus("finishing");
                    sessionRef.current?.sendToolResponse({
                      functionResponses: [
                        {
                          id: call.id ?? call.name,
                          name: call.name,
                          response: { ok: true },
                        },
                      ],
                    });
                    const remainingMs = playCtx
                      ? Math.max(400, (nextPlayTime - playCtx.currentTime) * 1000 + 250)
                      : 400;
                    pendingFinishTimer = setTimeout(() => {
                      if (!closedRef.current) {
                        cleanup();
                        onCompleteRef.current(result);
                      }
                    }, Math.min(remainingMs, 3500));
                  }
                }
              }

              const content = msg.serverContent;
              if (!content) return;

              if (content.interrupted) {
                clearPlayback();
                setStatus("listening");
              }

              if (content.inputTranscription?.text) {
                userTextRef.current += content.inputTranscription.text;
                setUserText(userTextRef.current);
              }

              if (content.outputTranscription?.text) {
                const chunk = content.outputTranscription.text;
                if (aiTurnDoneRef.current) {
                  aiTurnDoneRef.current = false;
                  setAiText(chunk);
                } else {
                  setAiText((prev) => prev + chunk);
                }
              }

              if (content.modelTurn?.parts && playCtx) {
                for (const part of content.modelTurn.parts) {
                  if (part.inlineData?.data) {
                    const samples = base64Pcm16ToFloat32(part.inlineData.data);
                    const buffer = playCtx.createBuffer(1, samples.length, 24000);
                    buffer.getChannelData(0).set(samples);
                    const src = playCtx.createBufferSource();
                    src.buffer = buffer;
                    src.connect(playCtx.destination);

                    const startAt = Math.max(playCtx.currentTime, nextPlayTime);
                    src.start(startAt);
                    nextPlayTime = startAt + buffer.duration;
                    activeSources.add(src);
                    setStatus((s) => (s === "finishing" ? s : "speaking"));
                    level.set(loudness(samples));

                    src.onended = () => {
                      activeSources.delete(src);
                      if (activeSources.size === 0 && !closedRef.current) {
                        setStatus((s) => (s === "finishing" ? s : "listening"));
                      }
                    };
                  }
                }
              }

              if (content.turnComplete) {
                aiTurnDoneRef.current = true;
                if (activeSources.size === 0) {
                  setStatus((s) => (s === "finishing" ? s : "listening"));
                }
              }
            },
            onerror: (e: ErrorEvent) => {
              if (closedRef.current) return;
              console.error("[voice-chat]", e);
              setError(e.message || "Voice connection dropped. Tap to retry.");
              setStatus("error");
            },
            onclose: () => {
              if (!closedRef.current) {
                setStatus((s) => (s === "finishing" ? s : "error"));
                setError((prev) => prev ?? "Voice session ended. Tap to reconnect.");
              }
            },
          },
        });

        if (closedRef.current) {
          session.close();
          return;
        }
        sessionRef.current = session;
        setStatus("listening");

        // Mic capture -> 16kHz PCM16 -> Gemini Live
        micCtx = new AudioContext({ sampleRate: 16000 });
        if (micCtx.state === "suspended") await micCtx.resume().catch(() => {});
        const source = micCtx.createMediaStreamSource(micStream);
        processor = micCtx.createScriptProcessor(2048, 1, 1);
        const silentGain = micCtx.createGain();
        silentGain.gain.value = 0;

        processor.onaudioprocess = (e) => {
          if (closedRef.current || !sessionRef.current) return;
          // Pause mic transmission while Sevent is speaking so speaker echo cannot trigger duplicate/overlapping turns
          if (activeSources.size > 0) return;
          const raw = e.inputBuffer.getChannelData(0);
          level.set(loudness(raw));
          const pcm = downsampleTo16k(raw, micCtx!.sampleRate);
          const b64 = float32ToPcm16Base64(pcm);
          try {
            sessionRef.current.sendRealtimeInput({
              audio: { data: b64, mimeType: "audio/pcm;rate=16000" },
            });
          } catch {}
        };

        source.connect(processor);
        processor.connect(silentGain);
        silentGain.connect(micCtx.destination);
      } catch (err) {
        if (closedRef.current) return;
        const msg = err instanceof Error ? err.message : "Could not access microphone or Gemini Live.";
        setError(msg);
        setStatus("error");
      }
    };

    void start();
    return cleanup;
  }, [attempt, level]);

  const handleCancel = useCallback(() => {
    closedRef.current = true;
    try {
      sessionRef.current?.close();
    } catch {}
    onCancel();
  }, [onCancel]);

  const handleUseTranscript = useCallback(() => {
    const t = userTextRef.current.trim();
    if (!t) return;
    closedRef.current = true;
    try {
      sessionRef.current?.close();
    } catch {}
    onFallbackText(t);
  }, [onFallbackText]);

  const isError = status === "error";
  const isSpeaking = status === "speaking";

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label="Voice chat with Sevent"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
      className="absolute inset-0 z-50 flex flex-col bg-sheet/65 px-5 pt-[max(env(safe-area-inset-top),20px)] pb-[max(env(safe-area-inset-bottom),24px)] backdrop-blur-xl backdrop-saturate-150"
    >
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center">
        <motion.button
          type="button"
          onClick={
            isError
              ? () => setAttempt((a) => a + 1)
              : isSpeaking
                ? () => {
                    clearPlaybackRef.current();
                    setStatus("listening");
                  }
                : undefined
          }
          aria-label={isError ? "Reconnect voice chat" : isSpeaking ? "Tap to interrupt" : "Voice chat orb"}
          initial={{ scale: 0.35, y: 160, opacity: 0 }}
          animate={{ scale: 1, y: 0, opacity: 1 }}
          exit={{ scale: 0.6, y: 80, opacity: 0, transition: { duration: 0.2 } }}
          transition={{ type: "spring", stiffness: 260, damping: 22, mass: 0.9 }}
          className="relative flex size-56 shrink-0 items-center justify-center"
        >
          {!isError &&
            [0, 1, 2].map((i) => (
              <motion.span
                key={i}
                aria-hidden
                className={cn(
                  "absolute inset-10 rounded-full border transition-colors",
                  isSpeaking ? "border-signal/60" : "border-signal/35",
                )}
                initial={{ scale: 1, opacity: 0 }}
                animate={{ scale: [1, 1.9], opacity: [0.7, 0] }}
                transition={{ duration: isSpeaking ? 1.8 : 2.7, repeat: Infinity, ease: "easeOut", delay: i * 0.6 }}
              />
            ))}
          <motion.span
            aria-hidden
            style={{ scale: glow }}
            className={cn(
              "absolute inset-10 rounded-full blur-xl transition-colors",
              isError ? "bg-ink/10" : isSpeaking ? "bg-signal/45" : "bg-signal/25",
            )}
          />
          <motion.span
            aria-hidden
            style={{ scale: pulse }}
            className={cn(
              "absolute inset-10 overflow-hidden rounded-full transition-colors duration-300",
              isError ? "bg-graphite" : "bg-ink shadow-[0_18px_50px_-18px_rgba(23,21,15,0.6)]",
            )}
          >
            <Wave level={soft} still={isError || status === "connecting"} speaking={isSpeaking} />
          </motion.span>
        </motion.button>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={{ delay: 0.12, duration: 0.3 }}
          className="mt-2 flex w-full min-h-0 flex-col items-center text-center"
          aria-live="polite"
        >
          <p className="font-display text-[22px] leading-tight font-semibold tracking-[-0.02em] text-ink">
            {status === "connecting"
              ? "Connecting…"
              : status === "speaking"
                ? "Sevent is speaking"
                : status === "finishing"
                  ? "Putting your options together…"
                  : isError
                    ? "Connection paused"
                    : "Listening"}
          </p>

          {(aiText || userText) && !isError && (
            <div
              ref={transcriptRef}
              className="mt-3 max-h-40 w-full space-y-2 overflow-y-auto px-3 text-[15px] leading-snug [mask-image:linear-gradient(to_bottom,transparent,black_1rem)] pt-3"
            >
              {aiText && <p className="font-medium text-ink">{aiText}</p>}
              {userText && <p className="text-graphite">You: {userText}</p>}
            </div>
          )}

          <p className={cn("mx-auto mt-2 max-w-[32ch] text-[14px]", isError ? "text-ink" : "text-graphite")}>
            {error ??
              (isSpeaking
                ? "Tap the circle to interrupt."
                : !aiText && !userText
                  ? "Say hello or tell Sevent where you're headed."
                  : "Talk naturally — Sevent will ask a couple of quick questions and find your car.")}
          </p>
        </motion.div>
      </div>

      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={handleCancel}
          aria-label="Cancel"
          className="flex size-14 items-center justify-center rounded-full bg-white text-ink ring-1 ring-hairline active:scale-95"
        >
          <X className="size-6" />
        </button>

        {isError ? (
          <button
            type="button"
            onClick={() => setAttempt((a) => a + 1)}
            aria-label="Retry voice chat"
            className="flex size-14 items-center justify-center rounded-full bg-ink text-white active:scale-95"
          >
            <RotateCcw className="size-6" />
          </button>
        ) : (
          <button
            type="button"
            onClick={handleUseTranscript}
            disabled={!userText.trim()}
            aria-label="Skip to plan with what I said"
            className="flex size-14 items-center justify-center rounded-full bg-ink text-white transition-opacity active:scale-95 disabled:opacity-30"
          >
            <Check className="size-6" />
          </button>
        )}
      </div>
    </motion.div>
  );
}
