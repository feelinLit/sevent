# Sevent: v1 prototype

Sevent is an AI-native rental flow for SIXT. Lena types one sentence. The AI composes a planning screen, then three complete rentals, and she swipes to get a key.
The journey and persona are in [`../ux-discovery`](../ux-discovery). Design and voice are in [`DESIGN.md`](DESIGN.md).

## Run

```bash
cd web
cp .env.example .env.local   # then paste the key into SIXT_LLM_API_KEY
npm install
npm run dev
```

Open http://localhost:3000 at phone width (the repo's `.claude/launch.json` runs it on 3210). On desktop the app is centred as a 430px column.

## How the generative UI works

```
sentence ──► /api/plan ──► Sonnet 5.5 ──JSONL patches──► pipeJsonRender ──► useChat ──► useJsonRenderMessage ──► <Renderer planRegistry>
answers  ──► /api/offer ─► Sonnet 5.5 ──JSONL patches──► …same… ──────────────────────────────────────────────► <Renderer offerRegistry>
```

- **Catalogs:** [`src/lib/catalog.ts`](src/lib/catalog.ts). These are the only components the model may use.
  - Plan: `PlanScreen`, `Understood`, `ChoiceChips`, `TradeoffSlider`, `YesNo`, `SizeCheck`.
  - Offer: `OfferDeck`, `OptionCard`.
- **Registries:** [`src/components/genui/`](src/components/genui). These are the real React implementations.
- **The model only picks ids** (vehicle, cover, extras) from [`src/lib/fleet.ts`](src/lib/fleet.ts). Every euro is computed by `priceOption()`, so prices are always consistent and the under-23 fee is always shown.
- **Planning state:** the planning step writes trip facts to `/state/trip`, and the controls bind to `/answers/*`. Both are sent to the offer step.
- **Latency:** `reasoningEffort: "low"` on Sonnet 5.5 cuts time-to-first-token from ~7s to ~1s. A full screen streams in 5–7s.

## From a TikTok, Reel or Short

Lena can paste a video link into the trip box, or share it straight to Sevent on Android (the PWA registers a `share_target` in [`manifest.ts`](src/app/manifest.ts)). iOS has no share target for web apps, so on iPhone she pastes the link.

```
link ──► /api/video ──► yt-dlp metadata (caption, hashtags, location, subtitles) + oEmbed fallback
                    └─► thumbnail + facts ──► Sonnet 5.5 (vision) ──► { place, sentence, needsWhen }
                                                                       └─► prefilled sentence ──► /api/plan
```

- **yt-dlp is optional.** Install it (`pipx install yt-dlp`) or set `YTDLP_BIN`. Without it, YouTube still works via oEmbed (title and thumbnail only). TikTok's oEmbed no longer returns the caption, so TikTok needs yt-dlp. Instagram is best effort and hasn't been tested with a real Reel.
- **Share target:** Android only offers "install" and the share sheet over HTTPS, so test it on a deployed URL or a tunnel, not the LAN address.
- **Privacy:** creator names and handles are never sent to the model or written to fixtures. Fixtures don't keep thumbnails either.
- **Replay:** results are cached in `fixtures/video/` and follow `DEMO_REPLAY` like plan and offer.

## Demo safety: replay

Every successful LLM response in dev is saved to `fixtures/{plan,offer}/<trip>.jsonl`. `DEMO_REPLAY` controls when they're used:

| value | behaviour |
|---|---|
| `auto` (default) | live LLM. If the call fails before streaming (key expired, proxy down), replay the closest fixture |
| `1` | always replay fixtures. No network, stable timing for the pitch |
| `0` | live only |

The three example trips on the home screen are already recorded.

## 3D models

- **Files:** `public/models/*.glb`, compressed with meshopt, webp textures, about 0.6–1.1 MB each.
- **Pipeline:** [`../tools/models`](../tools/models). It uses headless Blender to export, sets real-world scale and a common front direction, and remaps materials to roles (`paint`, `glass`, `chrome`, `tyre`, `trim`, `light_*`). Then it runs gltf-transform.
- **Viewer:** the role names are what [`car-stage.tsx`](src/components/stage/car-stage.tsx) uses to repaint cars. That's how the car turns orange on the key screen.
- **Van:** there's no van model yet. A primitive placeholder is drawn instead. Drop a `van.glb` in `public/models` and set `model` in `fleet.ts`.

## Credits

- **Audi A8 2010** by 50Groszy, CC BY-SA 3.0, via Blend Swap #13745. The author asks for credit and no commercial use.
- **Mercedes AMG GLS**, CC0, via Blend Swap #86693.
- **Zootopia car**, CC0, via Blend Swap #93777. It's fan art of a Disney design, so it's for the hackathon demo only.
- **Prices:** all prices and the under-23 fee are illustrative demo values, not SIXT tariffs.
