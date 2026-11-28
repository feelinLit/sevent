import type { UIMessage } from "ai";
import { offerSystemPrompt } from "@/lib/catalog";
import { friendPicksFor, networkHint } from "@/lib/network";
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
  const { messages, sentence, trip, answers, questions }: Body = await req.json();
  const prompt = [
    `Lena said: "${String(sentence).slice(0, 300)}"`,
    `Trip facts: ${JSON.stringify(trip)}`,
    `She answered: ${JSON.stringify(answers)}`,
    `Questions she was asked: ${JSON.stringify(questions)}`,
    lastUserText(messages) && `Extra note from Lena: ${lastUserText(messages)}`,
    networkHint(friendPicksFor(trip as Parameters<typeof friendPicksFor>[0], String(sentence))),
  ]
    .filter(Boolean)
    .join("\n");
  return jsonRenderResponse(
    generate({ stage: "offer", key: String(sentence), instructions: offerSystemPrompt(), prompt }),
  );
}
