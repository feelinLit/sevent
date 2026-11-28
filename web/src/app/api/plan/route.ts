import type { UIMessage } from "ai";
import { planSystemPrompt } from "@/lib/catalog";
import { generate } from "@/lib/server/llm";
import { jsonRenderResponse, lastUserText } from "@/lib/server/ui-stream";

export const maxDuration = 30;

export async function POST(req: Request) {
  let body: { messages?: UIMessage[] };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  if (!Array.isArray(body?.messages)) {
    return Response.json({ error: "Missing messages array" }, { status: 400 });
  }
  const sentence = lastUserText(body.messages).slice(0, 300);
  if (!sentence) {
    return Response.json({ error: "Empty trip prompt" }, { status: 400 });
  }
  return jsonRenderResponse(
    generate({
      stage: "plan",
      key: sentence,
      instructions: planSystemPrompt(),
      prompt: sentence,
      signal: req.signal,
    }),
  );
}
