import "server-only";
import { pipeJsonRender } from "@json-render/core";
import { createUIMessageStream, createUIMessageStreamResponse, type UIMessage } from "ai";

/** Wrap text deltas (JSONL patches) into an AI SDK UI message stream with json-render spec parts. */
export function jsonRenderResponse(deltas: AsyncGenerator<string>) {
  const id = crypto.randomUUID();
  const text = new ReadableStream({
    async start(controller) {
      controller.enqueue({ type: "text-start", id });
      try {
        for await (const delta of deltas) controller.enqueue({ type: "text-delta", id, delta });
        controller.enqueue({ type: "text-end", id });
        controller.close();
      } catch (err) {
        controller.error(err);
      }
    },
    cancel() {
      void deltas.return(undefined);
    },
  });

  const stream = createUIMessageStream({
    execute: ({ writer }) => {
      writer.merge(pipeJsonRender(text) as never);
    },
    onError: (err) =>
      (err as Error)?.message?.includes("fixture")
        ? "Sevent is offline and there's no recorded demo for this trip yet."
        : "Couldn't reach Sevent. Try again in a moment.",
  });
  return createUIMessageStreamResponse({ stream });
}

export function lastUserText(messages: UIMessage[] | undefined) {
  if (!Array.isArray(messages)) return "";
  const last = [...messages].reverse().find((m) => m?.role === "user");
  if (!Array.isArray(last?.parts)) return "";
  return last.parts
    .map((p) => (p.type === "text" ? p.text : ""))
    .join(" ")
    .trim();
}
