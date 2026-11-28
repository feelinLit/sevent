import { EndSensitivity, GoogleGenAI, Modality } from "@google/genai";
import { NextResponse } from "next/server";
import { finishTripTool, LIVE_MODEL, liveSystemInstruction } from "@/lib/live-rental";

export async function POST() {
  const apiKey =
    process.env.GEMINI_API_KEY ||
    process.env.GOOGLE_GENERATIVE_AI_API_KEY ||
    process.env.GOOGLE_API_KEY;

  if (!apiKey) {
    return NextResponse.json(
      {
        error: "missing_key",
        message: "Add GEMINI_API_KEY to web/.env.local to enable Gemini Live voice chat.",
      },
      { status: 503 },
    );
  }

  try {
    const ai = new GoogleGenAI({ apiKey, apiVersion: "v1alpha" });
    const token = await ai.authTokens.create({
      config: {
        uses: 1,
        liveConnectConstraints: {
          model: LIVE_MODEL,
          config: {
            responseModalities: [Modality.AUDIO],
            systemInstruction: {
              parts: [{ text: liveSystemInstruction() }],
            },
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
        },
      },
    });

    if (!token.name) {
      return NextResponse.json(
        { error: "token_failed", message: "Failed to create ephemeral token." },
        { status: 500 },
      );
    }

    return NextResponse.json({ token: token.name, model: LIVE_MODEL });
  } catch (err) {
    console.error("[live-token]", err);
    return NextResponse.json(
      {
        error: "token_failed",
        message: err instanceof Error ? err.message : "Failed to initialize Gemini Live session.",
      },
      { status: 500 },
    );
  }
}
