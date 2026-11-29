import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { completeJson, replayMode } from "@/lib/server/llm";
import { fetchThumbnail, findVideoUrl, readVideo, type VideoFacts } from "@/lib/server/video";

export const maxDuration = 45;

/** What the home screen needs to turn a video into Lukas's one sentence. */
const Read = z.object({
  place: z.string().nullable().describe("Most specific named place, e.g. 'Lago di Braies'"),
  region: z.string().nullable().describe("Region and country, e.g. 'Dolomites, Italy'"),
  seen: z.string().describe("The scenery in one short line, max 50 chars"),
  sentence: z.string().describe("Lukas's trip in one sentence, like a text to a friend"),
  needsWhen: z.boolean().describe("true if neither the note nor the video says when"),
  confidence: z.enum(["high", "medium", "low"]),
});
export type VideoRead = z.infer<typeof Read> & { url: string; platform: VideoFacts["platform"]; thumb?: string };

const INSTRUCTIONS = [
  "You read a short travel video (TikTok, Instagram Reel or YouTube Short) that Lukas, 22, from Munich, saved because he wants to go there. He rents a car from SIXT for it.",
  "From the caption, hashtags, location tag, subtitles and thumbnail (on-screen text often names the spot), work out WHERE the video is.",
  "Then write the trip as Lukas would text a friend, in the style of: 'Alpine lake, Saturday to Sunday' or 'Lago di Braies in the Dolomites, Saturday to Sunday'. Name the place, add the region if it helps, max 90 chars.",
  "If Lukas added a note (timing, who, gear), fold it in. Never invent dates: if nothing says when, leave timing out and set needsWhen true.",
  "If you cannot tell the place, set place null, confidence low, and make the sentence describe the kind of trip ('Mountain lake road trip like the one in the video').",
  "'seen' is the scenery Lukas will get, max 50 chars, like 'Turquoise lake under Alpine peaks'. Never mention the thumbnail, caption, compilation or video itself there.",
  "Never mention creators, usernames or channels. Sentence case, no emojis, no exclamation marks.",
  'Answer with ONE JSON object and nothing else: {"place": string|null, "region": string|null, "seen": string, "sentence": string, "needsWhen": boolean, "confidence": "high"|"medium"|"low"}',
].join("\n");

const FIXTURES = path.join(process.cwd(), "fixtures", "video");
// "/@handle/" is a person's username: never part of a fixture name.
const slug = (s: string) =>
  s.toLowerCase().replace(/^https?:\/\/(www\.)?/, "").replace(/\/@[^/]+/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80);

export async function POST(req: Request) {
  const { text } = (await req.json()) as { text?: string };
  const found = findVideoUrl(text ?? "");
  if (!found) return Response.json({ error: "Paste a TikTok, Instagram or YouTube link." }, { status: 400 });
  // Share links add trackers (?feature=share, ?si=…): the same video must hit the same recording.
  const bare = new URL(found.url);
  for (const k of [...bare.searchParams.keys()]) if (k !== "v") bare.searchParams.delete(k);
  const key = `${slug(bare.toString())}${found.note ? `--${slug(found.note).slice(0, 30)}` : ""}`;

  if (replayMode() === "1") {
    const hit = await loadFixture(key);
    return hit ? Response.json(hit) : Response.json({ error: "No recorded demo for this video yet." }, { status: 404 });
  }

  try {
    const result = await live(found.url, found.platform, found.note);
    void saveFixture(key, result);
    return Response.json(result);
  } catch (err) {
    console.error("[video]", (err as Error).message);
    const hit = replayMode() === "auto" ? await loadFixture(key) : null;
    if (hit) return Response.json(hit);
    return Response.json({ error: "Couldn't read that video. Tell me where it is instead?" }, { status: 502 });
  }
}

async function live(url: string, platform: VideoFacts["platform"], note: string): Promise<VideoRead> {
  const facts = await readVideo(url);
  const thumb = await fetchThumbnail(facts.thumbnailUrl);
  const hasText = !!(facts.caption || facts.subtitles || facts.location);
  if (!hasText && !thumb) throw new Error("No caption, subtitles or thumbnail available.");

  // Only content-level facts go to the model: no uploader, channel or handle.
  const payload = {
    platform: facts.platform,
    caption: facts.caption,
    hashtags: facts.hashtags,
    location: facts.location,
    durationSec: facts.durationSec,
    subtitles: facts.subtitles,
    lukasNote: note || undefined,
  };
  const textPart = { type: "text" as const, text: `VIDEO\n${JSON.stringify(payload, null, 1)}` };

  const ask = (withImage: boolean) =>
    completeJson({
      instructions: INSTRUCTIONS,
      messages: [
        {
          role: "user",
          content: withImage && thumb ? [textPart, { type: "image", image: thumb.bytes, mediaType: thumb.mediaType }] : [textPart],
        },
      ],
    });

  let raw: unknown;
  try {
    raw = await ask(true);
  } catch (err) {
    // Proxy may not accept images; the caption alone is usually enough.
    if (!thumb || !hasText) throw err;
    console.warn("[video] vision call failed, retrying text-only:", (err as Error).message);
    raw = await ask(false);
  }
  const read = Read.parse(raw);
  const small = thumb && thumb.bytes.byteLength < 400_000 ? `data:${thumb.mediaType};base64,${Buffer.from(thumb.bytes).toString("base64")}` : undefined;
  return { ...read, url: facts.url, platform, thumb: small };
}

async function loadFixture(key: string): Promise<VideoRead | null> {
  return readFile(path.join(FIXTURES, `${key}.json`), "utf8").then((t) => JSON.parse(t) as VideoRead, () => null);
}

async function saveFixture(key: string, value: VideoRead) {
  if (process.env.NODE_ENV !== "development") return;
  try {
    await mkdir(FIXTURES, { recursive: true });
    const file = path.join(FIXTURES, `${key}.json`);
    const exists = await readFile(file).then(() => true, () => false);
    if (exists && process.env.RECORD_FIXTURES !== "1") return;
    // No thumbnail (often a creator's face) and no URL (TikTok URLs carry the @handle): fixtures get committed.
    const { thumb: _thumb, url: _url, ...rest } = value;
    void _thumb;
    void _url;
    await writeFile(file, JSON.stringify({ ...rest, url: "" }, null, 1));
  } catch {
    /* read-only FS in prod */
  }
}
