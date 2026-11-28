import { streamText } from "ai";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { planSystemPrompt } from "../src/lib/catalog";

const provider = createOpenAICompatible({
  name: "sixt",
  baseURL: process.env.SIXT_LLM_BASE_URL!,
  apiKey: process.env.SIXT_LLM_API_KEY!,
});
const models = process.argv.slice(2);
const prompt = "Alpine lake, Saturday to Sunday";
const sys = planSystemPrompt();
console.log("system prompt chars:", sys.length);
for (const m of models) {
  const t0 = performance.now();
  let first = 0, firstEl = 0, text = "";
  try {
    const r = streamText({ model: provider(m), instructions: sys, prompt });
    for await (const d of r.textStream) {
      if (!first) first = performance.now() - t0;
      text += d;
      if (!firstEl && /"\/elements\/[^"]+"/.test(text) && text.split("\n").filter(l => l.includes("/elements/")).length >= 2) firstEl = performance.now() - t0;
    }
    const total = performance.now() - t0;
    console.log(`${m.padEnd(22)} first token ${(first/1000).toFixed(2)}s · 2nd element ${(firstEl/1000).toFixed(2)}s · done ${(total/1000).toFixed(2)}s · ${text.split("\n").length} lines`);
    if (m === models[0]) console.log(text.slice(0, 1500));
  } catch (e) { console.log(m, "ERROR", (e as Error).message.slice(0, 200)); }
}
