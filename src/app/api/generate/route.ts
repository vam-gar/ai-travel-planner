import { streamObject } from "ai";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { ItinerarySchema } from "@/types/itinerary";
import { rateLimit, clientIp } from "@/lib/rate-limit";

// Explicitly instantiate the Google provider with the API key from the
// environment.
const googleProvider = createGoogleGenerativeAI({
  apiKey: process.env.GOOGLE_GENERATIVE_AI_API_KEY,
});

// Force the Node.js runtime so the Google provider can read the API key from
// process.env. (Edge would also work, but Node keeps things predictable here.)
export const runtime = "nodejs";

// Allow up to 60s — structured generation over several days can take a while.
export const maxDuration = 60;

const SYSTEM_PROMPT = `You are a master world-travel concierge. Build an optimized, realistic daily travel itinerary based on user constraints. Provide explicit names of actual, real-world restaurants, hotels, cafes, and neighborhoods. Do not return generic placeholders.`;

interface GenerateRequestBody {
  destination?: unknown;
  days?: unknown;
  budget?: unknown;
  vibe?: unknown;
}

// Per-IP cap. Generation is expensive (~30s + API cost), so keep this tight
// enough to deter abuse but loose enough that a curious visitor can retry.
const RATE_LIMIT = { limit: 5, windowMs: 60_000 } as const;

export async function POST(req: Request) {
  // 0. Throttle per client IP before doing any work or spending API quota.
  const { allowed, retryAfterSeconds } = rateLimit(clientIp(req), RATE_LIMIT);
  if (!allowed) {
    return Response.json(
      {
        error: `Too many requests. Please wait ${retryAfterSeconds}s and try again.`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(retryAfterSeconds) },
      },
    );
  }

  // 1. Parse the body defensively — a malformed JSON payload should not 500.
  let body: GenerateRequestBody;
  try {
    body = await req.json();
  } catch {
    return Response.json(
      { error: "Invalid request body: expected JSON." },
      { status: 400 },
    );
  }

  const { destination, days, budget, vibe } = body;

  // 2. Validate the required fields and coerce `days` to a usable number.
  const missing: string[] = [];
  if (typeof destination !== "string" || destination.trim() === "") {
    missing.push("destination");
  }
  if (typeof budget !== "string" || budget.trim() === "") {
    missing.push("budget");
  }
  if (typeof vibe !== "string" || vibe.trim() === "") {
    missing.push("vibe");
  }

  const durationDays =
    typeof days === "number" ? days : Number.parseInt(String(days), 10);
  if (!Number.isFinite(durationDays) || durationDays < 1) {
    missing.push("days");
  }

  if (missing.length > 0) {
    return Response.json(
      {
        error: `Missing or invalid field(s): ${missing.join(", ")}.`,
      },
      { status: 400 },
    );
  }

  // 3. Make sure the model is actually configured before we try to call it.
  if (!process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
    return Response.json(
      {
        error:
          "Server is not configured: missing GOOGLE_GENERATIVE_AI_API_KEY.",
      },
      { status: 500 },
    );
  }

  const userPrompt = [
    `Destination: ${destination}`,
    `Trip length: ${durationDays} day(s)`,
    `Total budget: ${budget}`,
    `Desired vibe / travel style: ${vibe}`,
    "",
    `Produce a complete ${durationDays}-day itinerary. The "days" array must contain exactly ${durationDays} entries, numbered 1 through ${durationDays}. Each day needs a clear theme and Morning, Afternoon, and Evening activities with real, named venues.`,
    `For every single activity, you must look up and provide approximate highly accurate 'lat' and 'lng' numeric floating-point coordinates for the real-world venue so they can be plotted on an interactive map.`,
  ].join("\n");

  // 4. Stream a structured object that conforms to ItinerarySchema.
  try {
    const result = streamObject({
      model: googleProvider("gemini-2.5-flash"),
      schema: ItinerarySchema,
      system: SYSTEM_PROMPT,
      prompt: userPrompt,
      onError({ error }) {
        // Errors thrown mid-stream surface here rather than rejecting the call.
        console.error("[api/generate] stream error:", error);
      },
    });

    return result.toTextStreamResponse();
  } catch (error) {
    console.error("[api/generate] generation failed:", error);
    return Response.json(
      { error: "Failed to generate itinerary. Please try again." },
      { status: 502 },
    );
  }
}
