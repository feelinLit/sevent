import type { UIMessage } from "ai";
import { planSystemPrompt } from "@/lib/catalog";
import { generate } from "@/lib/server/llm";
import { jsonRenderResponse, lastUserText } from "@/lib/server/ui-stream";

export const maxDuration = 30;

export async function POST(req: Request) {
  const { messages }: { messages: UIMessage[] } = await req.json();
  const sentence = lastUserText(messages).slice(0, 300);
  return jsonRenderResponse(
    generate({ stage: "plan", key: sentence, instructions: planSystemPrompt(), prompt: sentence }),
  );
}
