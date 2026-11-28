import type { UIMessage } from "ai";
import { offerSystemPrompt } from "@/lib/catalog";
import { generate } from "@/lib/server/llm";
import { jsonRenderResponse, lastUserText } from "@/lib/server/ui-stream";

export const maxDuration = 30;

interface Body {
  messages: UIMessage[];
  sentence: string;
  trip: unknown;
  answers: unknown;
  questions: { key: string; question: string }[];
}

export async function POST(req: Request) {
  let body: Partial<Body>;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const sentence = typeof body?.sentence === "string" ? body.sentence.trim().slice(0, 300) : "";
  if (!sentence) {
    return Response.json({ error: "Missing trip sentence" }, { status: 400 });
  }
  const messages = Array.isArray(body.messages) ? body.messages : [];
  const prompt = [
    `Lena said: "${sentence}"`,
    `Trip facts: ${JSON.stringify(body.trip ?? {})}`,
    `She answered: ${JSON.stringify(body.answers ?? {})}`,
    `Questions she was asked: ${JSON.stringify(body.questions ?? [])}`,
    lastUserText(messages) && `Extra note from Lena: ${lastUserText(messages)}`,
  ]
    .filter(Boolean)
    .join("\n");
  return jsonRenderResponse(
    generate({
      stage: "offer",
      key: sentence,
      instructions: offerSystemPrompt(),
      prompt,
      signal: req.signal,
    }),
  );
}
