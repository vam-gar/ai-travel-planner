# Wanderlust — AI Travel Itinerary Planner

Tell Wanderlust where you're headed and it composes a complete, day-by-day
travel itinerary — real named venues, a budget breakdown, and an **interactive
map with a pin on every stop** — streamed live from Google Gemini and rendered
into a premium dual-pane dashboard.

Built with Next.js 16 (App Router), React 19, the Vercel AI SDK, and Leaflet.

---

## Quick demo

The whole experience is three frames that cross-fade into one another:

1. **The brief** — a full-screen luxury form. Pick a destination, trip length,
   budget tier (_Thrifty Explorer / Balanced Voyager / Elite Jetsetter_) and a
   vibe (🧭 Adventure · 🍕 Foodie · 🧘 Relaxation · 🏛️ History) via tactile
   selectable cards and chips, not native drop-downs.

2. **The scan** — a cinematic dark **radar** loader that locks onto your city,
   cross-fades through status cues ("_Triangulating coordinates across
   Kyoto…_"), and shows days being charted **in real time** as the model
   streams them back.

3. **The dashboard** — a split-screen: a scrollable, tabbed **timeline** of the
   trip on the left, and an **interactive map** on the right. Each activity is
   plotted as a pin; click a card to fly to and highlight its pin (and vice
   versa). Switch day tabs and the map re-centers on that day's stops.

```text
  ┌──────────────────────────────┐     ┌──────────────────────────────┐
  │  Where should we escape       │     │  Day 1 · Day 2 · Day 3        │
  │  next?                        │     │  ┌────────────┐  ╔══════════╗ │
  │                               │ ──▶ │  │ 09:00 …    │  ║   🗺  📍   ║ │
  │  [ Kyoto, Japan          ]    │     │  │ 13:00 …    │  ║      📍   ║ │
  │  ( Thrifty )( Balanced )(Elite)│    │  │ 19:00 …    │  ║   📍      ║ │
  │  🧭 🍕 🧘 🏛   1·2·3·4·5·6·7    │     │  └────────────┘  ╚══════════╝ │
  │        [ Design my journey ]  │     │   timeline (5/12)  map (7/12) │
  └──────────────────────────────┘     └──────────────────────────────┘
        landing form                          dual-pane dashboard
```

> _Tip for the repo: drop a screen-recording here_ — `![demo](docs/demo.gif)` —
> the live transitions are the best part and a GIF sells them instantly.

### Run it yourself

```bash
npm install
echo "GOOGLE_GENERATIVE_AI_API_KEY=your_key_here" > .env.local   # from https://aistudio.google.com/apikey
npm run dev          # → http://localhost:3000
```

---

## Features

- **Structured AI streaming** — the itinerary is generated as a typed object and
  streamed token-by-token, so days and activities appear progressively instead
  of after one long wait.
- **LLM-to-map pipeline** — Gemini returns `lat`/`lng` for every venue, fed
  straight into Leaflet pins (no slow client-side geocoding round-trips).
- **Coordinate hardening** — hallucinated, out-of-range, or "Null Island" (0,0)
  coordinates are filtered at render so a bad guess gets no pin rather than one
  in the ocean.
- **Bidirectional card ↔ pin highlighting** with smooth map fly-to.
- **Per-IP rate limiting** on the AI endpoint to protect the API quota on a
  public deploy.
- **Graceful states** throughout — streaming, empty/partial data, generation
  failure, and map-unavailable all have real handling.

---

## Architecture

### Data flow

```text
TravelForm ──submit──▶ Home (page.tsx)
                         │  experimental_useObject({ api, schema })
                         ▼
                 POST /api/generate
                         │  • per-IP rate limit  (lib/rate-limit.ts)
                         │  • validate body
                         ▼
              streamObject({ model: gemini-2.5-flash,
                             schema: ItinerarySchema })   ◀── types/itinerary.ts
                         │  toTextStreamResponse()
                         ▼
       Home re-renders on every partial  ──▶ ItineraryView
                                                 │  derive markers (validated)
                                                 ▼
                                            ItineraryMap (Leaflet, ssr:false)
```

**Zod schemas are the single source of truth.** [`src/types/itinerary.ts`](src/types/itinerary.ts)
defines `ItinerarySchema`; the same schema is passed to `streamObject` on the
server (to constrain the model's output) and to `useObject` on the client (to
validate and type the stream). The matching TypeScript interfaces are the
compile-time mirror, so the whole app shares one shape.

**Everything is one streaming state.** [`src/app/page.tsx`](src/app/page.tsx) owns
the `experimental_useObject` hook and derives which of three frames to show
(`loading | result | form`) from the hook state — no duplicated state, no
effects driving the UI. Frames cross-fade via a single `AnimatePresence`.

**The map is strictly client-only.** Leaflet touches `window`, so
[`ItineraryMap`](src/components/travel/ItineraryMap.tsx) is loaded with
`next/dynamic({ ssr: false })` from within a Client Component — the supported
Next.js pattern. A `MapController` (via `useMap`) imperatively refits the
viewport to the active day's pins, flies to a clicked pin, and revalidates size
on mount. Pins are inline-SVG `divIcon`s (no image assets → no bundler
icon-404s), tinted per time-of-day and re-keyed per day so old markers clear.

### Key files

| Path | Responsibility |
| --- | --- |
| [`src/app/page.tsx`](src/app/page.tsx) | Owns streaming state; routes between form / radar loader / dashboard |
| [`src/app/api/generate/route.ts`](src/app/api/generate/route.ts) | Rate-limit + validate + `streamObject` from Gemini |
| [`src/types/itinerary.ts`](src/types/itinerary.ts) | Zod schemas + types — the shared contract |
| [`src/components/travel/TravelForm.tsx`](src/components/travel/TravelForm.tsx) | Full-screen landing form (animated grid, choice cards/chips) |
| [`src/components/travel/ItineraryView.tsx`](src/components/travel/ItineraryView.tsx) | Dual-pane dashboard; timeline + coordinate validation |
| [`src/components/travel/ItineraryMap.tsx`](src/components/travel/ItineraryMap.tsx) | Leaflet map, pins, fly-to controller |
| [`src/lib/rate-limit.ts`](src/lib/rate-limit.ts) | In-memory per-IP sliding-window limiter |

---

## Tech stack

- **Framework** — Next.js 16.2 (App Router, Turbopack), React 19.2
- **AI** — Vercel AI SDK (`ai`, `@ai-sdk/react`, `@ai-sdk/google`) + Google
  Gemini 2.5 Flash, via `streamObject` / `experimental_useObject`
- **Validation** — Zod
- **Map** — `react-leaflet` 5 + `leaflet`, Esri "World Dark Gray" tiles
- **UI** — Tailwind CSS v4, shadcn-style primitives (Base UI), Framer Motion,
  Lucide icons

---

## Getting started

**Prerequisites:** Node.js 20.19+ (or 22.13+) and a free
[Google AI Studio API key](https://aistudio.google.com/apikey).

```bash
# 1. Install
npm install

# 2. Configure — create .env.local with your key
echo "GOOGLE_GENERATIVE_AI_API_KEY=your_key_here" > .env.local

# 3. Develop
npm run dev          # http://localhost:3000

# 4. Production build
npm run build && npm run start
```

---

## Deployment

Deploys to [Vercel](https://vercel.com) straight from the repo:

1. Import the repo, then add `GOOGLE_GENERATIVE_AI_API_KEY` as an environment
   variable. (`.env*` is git-ignored, so the key is never committed.)
2. **Set a spend cap** on the Google AI side — the rate limiter slows abuse, but
   a billing cap is the real backstop on a public URL.
3. Generation can take ~30s, so confirm your plan's function timeout covers it
   (`maxDuration = 60` is already set on the route).

---

## Notable engineering decisions

- **Validate coordinates at render, not in the schema.** `streamObject`
  validates the _whole_ object, so strict `lat`/`lng` bounds in Zod would reject
  an entire itinerary over one bad number. Filtering in `ItineraryView` keeps
  failures local — one missing pin instead of an empty screen.
- **Derive the active day during render** instead of storing it. As days stream
  in, the selection stays valid without effects or re-render cascades.
- **Override Leaflet's tile blend mode.** Leaflet 1.9 sets
  `mix-blend-mode: plus-lighter` on tiles, which additively washes _dark_
  basemaps into a dark panel until they vanish; it's forced back to `normal`.
- **React Compiler-aware.** Manual `useMemo`s that conflicted with the
  compiler's auto-memoization were removed rather than fought.

## Known limitations

- Coordinates are model-generated: the guard catches _impossible_ and
  Null-Island values, but a _valid-but-slightly-wrong_ pin is inherent to LLM
  output (real verification would need a reverse-geocode lookup per stop).
- The rate limiter is in-memory and per-instance — fine for a demo; swap for
  `@upstash/ratelimit` (Redis) if you need a hard global cap.
- The dashboard is desktop-first; below `lg` the panels stack and scroll.
