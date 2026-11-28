import "server-only";
import { execFile } from "node:child_process";

/**
 * Turns a TikTok / Reels / Shorts link into the few facts that say where a trip goes.
 *
 * Tiers, each best effort with a short timeout:
 *  1. yt-dlp metadata (`-j --skip-download`): full caption, hashtags, location, subtitles, thumbnail.
 *     Optional: set YTDLP_BIN, or have `yt-dlp` on PATH. Without it we fall back to tier 2.
 *  2. Public oEmbed (YouTube; Instagram tokenless since June 2026; TikTok, which now returns only a thumbnail).
 *
 * Privacy: creator names, handles and channels are never kept, sent to the LLM or written to fixtures.
 */

export type Platform = "tiktok" | "instagram" | "youtube";

export interface VideoFacts {
  url: string;
  platform: Platform;
  caption?: string;
  hashtags: string[];
  location?: string;
  durationSec?: number;
  subtitles?: string;
  thumbnailUrl?: string;
  sources: string[];
}

const HOSTS: [RegExp, Platform][] = [
  [/(^|\.)tiktok\.com$/, "tiktok"],
  [/(^|\.)instagram\.com$/, "instagram"],
  [/(^|\.)youtube\.com$|^youtu\.be$/, "youtube"],
];

function platformOf(u: URL): Platform | null {
  if (u.protocol !== "https:" && u.protocol !== "http:") return null;
  return HOSTS.find(([re]) => re.test(u.hostname.toLowerCase()))?.[1] ?? null;
}

/** Finds the first supported video link in free text, e.g. what a share sheet puts in `text`. */
export function findVideoUrl(text: string): { url: string; platform: Platform; note: string } | null {
  for (const m of text.matchAll(/https?:\/\/[^\s<>"']+/g)) {
    try {
      const u = new URL(m[0]);
      const platform = platformOf(u);
      if (platform) return { url: u.toString(), platform, note: text.replace(m[0], " ").replace(/\s+/g, " ").trim() };
    } catch {
      /* not a URL */
    }
  }
  return null;
}

/** Follows short links (vt.tiktok.com, youtu.be …), but only ever to allowlisted hosts. */
async function canonical(url: string): Promise<string> {
  let current = url;
  for (let hop = 0; hop < 4; hop++) {
    const res = await fetch(current, { method: "HEAD", redirect: "manual", signal: AbortSignal.timeout(5_000) }).catch(() => null);
    const loc = res?.headers.get("location");
    if (!res || res.status < 300 || res.status >= 400 || !loc) break;
    const next = new URL(loc, current);
    if (!platformOf(next)) break;
    current = next.toString();
  }
  const u = new URL(current);
  for (const k of [...u.searchParams.keys()]) if (k !== "v") u.searchParams.delete(k); // drop share trackers
  return u.toString();
}

/* ------------------------------ tier 1: yt-dlp ------------------------------ */

function ytdlp(url: string): Promise<Record<string, unknown> | null> {
  const bin = process.env.YTDLP_BIN || "yt-dlp";
  return new Promise((resolve) => {
    // execFile, never a shell: the URL is a single argv entry.
    execFile(
      bin,
      ["-j", "--skip-download", "--no-playlist", "--no-warnings", "--", url],
      { timeout: 20_000, maxBuffer: 32 * 1024 * 1024 },
      (err, stdout) => {
        if (err) {
          console.warn("[video] yt-dlp unavailable or failed:", err.message.split("\n")[0]);
          return resolve(null);
        }
        try {
          resolve(JSON.parse(stdout.trim().split("\n").pop() ?? ""));
        } catch {
          resolve(null);
        }
      },
    );
  });
}

type SubTrack = { ext?: string; url?: string }[];

async function fetchSubtitles(info: Record<string, unknown>): Promise<string | undefined> {
  const pools = [info.subtitles, info.automatic_captions] as (Record<string, SubTrack> | undefined)[];
  for (const pool of pools) {
    if (!pool) continue;
    const lang = Object.keys(pool).find((l) => /^(en|de|it)/.test(l)) ?? Object.keys(pool)[0];
    const track = pool[lang]?.find((t) => t.ext === "vtt" && t.url?.startsWith("https://"));
    if (!track?.url) continue;
    const res = await fetch(track.url, { signal: AbortSignal.timeout(6_000) }).catch(() => null);
    if (!res?.ok) continue;
    const lines = (await res.text())
      .split("\n")
      .filter((l) => l && !/^(WEBVTT|Kind:|Language:|\d+$|[\d:.]+ -->)/.test(l))
      .map((l) => l.replace(/<[^>]+>/g, "").trim());
    const dedup = lines.filter((l, i) => l && l !== lines[i - 1]);
    if (dedup.length) return dedup.join(" ").slice(0, 2_000);
  }
  return undefined;
}

/* ------------------------------ tier 2: oEmbed ------------------------------ */

async function oembed(url: string, platform: Platform): Promise<{ title?: string; thumbnailUrl?: string } | null> {
  const endpoint = {
    youtube: `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url)}`,
    tiktok: `https://www.tiktok.com/oembed?url=${encodeURIComponent(url)}`,
    instagram: `https://graph.facebook.com/v23.0/instagram_oembed?url=${encodeURIComponent(url)}`,
  }[platform];
  const res = await fetch(endpoint, { signal: AbortSignal.timeout(6_000) }).catch(() => null);
  if (!res?.ok) return null;
  const d = (await res.json().catch(() => null)) as { title?: string; thumbnail_url?: string; html?: string } | null;
  if (!d) return null;
  // Instagram dropped title/thumbnail in 2025; the caption, if any, is inside the embed blockquote.
  const fromHtml = d.html
    ?.match(/<p[^>]*>([\s\S]*?)<\/p>/)?.[1]
    ?.replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return { title: d.title || fromHtml || undefined, thumbnailUrl: d.thumbnail_url };
}

/* --------------------------------- public --------------------------------- */

/** @handles are people; keep the words, drop the names. */
const scrub = (s: string) => s.replace(/@[\w.]+/g, "").replace(/\s+/g, " ").trim();
const norm = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]/g, "");
/** The uploader's names, normalised, so "#JaneTravels" matches "Jane Travels" or "@jane.travels". */
const creatorKeys = (info: Record<string, unknown>) =>
  [info.uploader, info.channel, info.uploader_id, info.creator]
    .filter((x): x is string => typeof x === "string")
    .map(norm)
    .filter((k) => k.length >= 4);
const hashtagsOf = (s: string) => [...new Set([...s.matchAll(/#([\p{L}\p{N}_]+)/gu)].map((m) => m[1]))].slice(0, 20);

export async function readVideo(rawUrl: string): Promise<VideoFacts> {
  const first = findVideoUrl(rawUrl);
  if (!first) throw new Error("Not a TikTok, Instagram or YouTube link.");
  const url = await canonical(first.url).catch(() => first.url);
  const facts: VideoFacts = { url, platform: first.platform, hashtags: [], sources: [] };

  const [info, oe] = await Promise.all([ytdlp(url), oembed(url, first.platform)]);

  if (info) {
    facts.sources.push("yt-dlp");
    const text = [info.title, info.description].filter((x): x is string => typeof x === "string");
    // TikTok's title is a truncated description; prefer the longest.
    const caption = text.sort((a, b) => b.length - a.length)[0];
    // Creators often tag their own name (#JaneTravels): that's a person, not the place.
    const creator = creatorKeys(info);
    const isCreator = (tag: string) => creator.some((c) => norm(tag).includes(c));
    if (caption) facts.caption = scrub(caption).replace(/#([\p{L}\p{N}_]+)/gu, (m, t: string) => (isCreator(t) ? "" : m)).slice(0, 1_500);
    const tags = Array.isArray(info.tags) ? (info.tags as string[]) : [];
    facts.hashtags = [...new Set([...tags, ...hashtagsOf(caption ?? "")])].filter((t) => !isCreator(t)).slice(0, 20);
    if (typeof info.location === "string") facts.location = info.location;
    if (typeof info.duration === "number") facts.durationSec = Math.round(info.duration);
    if (typeof info.thumbnail === "string") facts.thumbnailUrl = info.thumbnail;
    facts.subtitles = await fetchSubtitles(info).catch(() => undefined);
  }
  if (oe) {
    facts.sources.push("oembed");
    if (!facts.caption && oe.title) {
      facts.caption = scrub(oe.title).slice(0, 1_500);
      facts.hashtags = hashtagsOf(oe.title);
    }
    facts.thumbnailUrl ??= oe.thumbnailUrl;
  }
  return facts;
}

/** Thumbnail bytes for the vision call and the preview card. Capped, images only. */
export async function fetchThumbnail(url?: string): Promise<{ bytes: Uint8Array; mediaType: string } | null> {
  if (!url?.startsWith("https://")) return null;
  const res = await fetch(url, { signal: AbortSignal.timeout(6_000) }).catch(() => null);
  const type = res?.headers.get("content-type")?.split(";")[0] ?? "";
  if (!res?.ok || !type.startsWith("image/")) return null;
  const bytes = new Uint8Array(await res.arrayBuffer());
  if (bytes.byteLength > 1_500_000) return null;
  return { bytes, mediaType: type };
}
