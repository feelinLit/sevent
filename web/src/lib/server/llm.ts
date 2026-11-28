import "server-only";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { streamText } from "ai";
import { mkdir, readFile, readdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";

const provider = createOpenAICompatible({
  name: "sixt",
  baseURL: process.env.SIXT_LLM_BASE_URL ?? "https://llm.orange.sixt.com/v1",
  apiKey: process.env.SIXT_LLM_API_KEY,
});

const MODEL = process.env.SIXT_LLM_MODEL ?? "claude-sonnet-5.5";
const REPLAY = (process.env.DEMO_REPLAY ?? "auto") as "1" | "0" | "auto";
const FIXTURES = path.join(process.cwd(), "fixtures");

export type Stage = "plan" | "offer";

/** Text deltas from the LLM, or from a recorded fixture when the LLM is unavailable. */
export async function* generate(opts: {
  stage: Stage;
  key: string; // the trip sentence, used to name / find fixtures
  instructions: string;
  prompt: string;
  signal?: AbortSignal;
}): AsyncGenerator<string> {
  if (REPLAY === "1") {
    yield* replay(opts.stage, opts.key, opts.signal);
    return;
  }

  let full = "";
  let started = false;
  // A hung proxy must not leave Lena staring at "Reading your trip": abort if nothing arrives.
  const abort = new AbortController();
  const onExternalAbort = () => abort.abort(opts.signal?.reason);
  if (opts.signal?.aborted) abort.abort(opts.signal.reason);
  else opts.signal?.addEventListener("abort", onExternalAbort, { once: true });
  const firstChunk = setTimeout(() => abort.abort(new Error("first chunk timeout")), 12_000);
  try {
    const result = streamText({
      model: provider(MODEL),
      instructions: opts.instructions,
      prompt: opts.prompt,
      // Sonnet with default reasoning takes ~7s to first token; "low" brings it to ~1s.
      providerOptions: { sixt: { reasoningEffort: "low" } },
      maxRetries: 1,
      abortSignal: abort.signal,
    });
    for await (const delta of result.textStream) {
      if (!started) clearTimeout(firstChunk);
      started = true;
      full += delta;
      yield delta;
    }
  } catch (err) {
    if (opts.signal?.aborted) return;
    console.error(`[llm:${opts.stage}]`, err instanceof Error ? err.message : String(err));
    if (started || REPLAY !== "auto") throw err;
  } finally {
    clearTimeout(firstChunk);
    opts.signal?.removeEventListener("abort", onExternalAbort);
  }

  if (opts.signal?.aborted) return;
  if (started && full.trim()) {
    void record(opts.stage, opts.key, full);
    return;
  }
  // Failed before anything streamed (expired key, proxy down, empty stream).
  if (REPLAY === "auto") {
    console.warn(`[llm:${opts.stage}] no output from LLM, replaying fixture`);
    yield* replay(opts.stage, opts.key, opts.signal);
    return;
  }
  throw new Error("The LLM returned nothing.");
}

/* ------------------------------ fixtures ------------------------------ */

function slug(s: string) {
  return (
    s
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 60) || "trip"
  );
}

/** New trips are recorded once; existing fixtures are frozen unless RECORD_FIXTURES=1. */
async function record(stage: Stage, key: string, text: string) {
  if (process.env.NODE_ENV !== "development") return;
  try {
    const dir = path.join(FIXTURES, stage);
    await mkdir(dir, { recursive: true });
    const file = path.join(dir, `${slug(key)}.jsonl`);
    const exists = await stat(file).then(() => true, () => false);
    if (exists && process.env.RECORD_FIXTURES !== "1") return;
    await writeFile(file, text);
  } catch {
    /* read-only FS in prod, ignore */
  }
}

const THEMES: [RegExp, RegExp][] = [
  [/mov|sofa|flat|umzug|boxes/, /mov|sofa|flat/],
  [/christmas|xmas|home|parents/, /christmas|home/],
  [/alp|lake|mountain|ski|snow/, /alp|lake|mountain/],
];

async function findFixture(stage: Stage, key: string) {
  const dir = path.join(FIXTURES, stage);
  const files = (await readdir(dir).catch(() => [])).filter((f) => f.endsWith(".jsonl"));
  if (!files.length) return null;
  const exact = files.find((f) => f === `${slug(key)}.jsonl`);
  if (exact) return path.join(dir, exact);
  const k = key.toLowerCase();
  for (const [inKey, inFile] of THEMES) {
    if (inKey.test(k)) {
      const hit = files.find((f) => inFile.test(f));
      if (hit) return path.join(dir, hit);
    }
  }
  return path.join(dir, files[0]);
}

async function* replay(stage: Stage, key: string, signal?: AbortSignal): AsyncGenerator<string> {
  const file = await findFixture(stage, key);
  if (!file) throw new Error(`No ${stage} fixture recorded yet and the LLM is unavailable.`);
  const text = await readFile(file, "utf8");
  await sleep(700);
  if (signal?.aborted) return;
  // Stream line by line in small slices so the UI paints progressively, like the real thing.
  for (const line of text.split("\n")) {
    for (let i = 0; i < line.length; i += 48) {
      if (signal?.aborted) return;
      yield line.slice(i, i + 48);
      await sleep(18);
    }
    yield "\n";
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
