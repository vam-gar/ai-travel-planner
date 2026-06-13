import { z } from "zod";

/**
 * Core type contracts for the AI-generated travel itinerary.
 *
 * The Zod schemas below are the runtime "source of truth" used to validate
 * whatever JSON the model returns. The TypeScript interfaces are the
 * compile-time mirror of those schemas, so the rest of the app gets full
 * type-safety and editor autocomplete without re-declaring the shape twice.
 */

// ---------------------------------------------------------------------------
// Activity
// ---------------------------------------------------------------------------

export const timeOfDayValues = ["Morning", "Afternoon", "Evening"] as const;

export type TimeOfDay = (typeof timeOfDayValues)[number];

export interface Activity {
  timeOfDay: TimeOfDay;
  title: string;
  description: string;
  estimatedCost: string;
  lat: number;
  lng: number;
}

export const ActivitySchema = z.object({
  timeOfDay: z.enum(timeOfDayValues),
  title: z.string(),
  description: z.string(),
  estimatedCost: z.string(),
  lat: z.number(),
  lng: z.number(),
});

// ---------------------------------------------------------------------------
// Day
// ---------------------------------------------------------------------------

export interface ItineraryDay {
  dayNumber: number;
  theme: string;
  activities: Activity[];
}

export const ItineraryDaySchema = z.object({
  dayNumber: z.number(),
  theme: z.string(),
  activities: z.array(ActivitySchema),
});

// ---------------------------------------------------------------------------
// Budget
// ---------------------------------------------------------------------------

export interface BudgetBreakdown {
  stay: string;
  food: string;
  activities: string;
}

export const BudgetBreakdownSchema = z.object({
  stay: z.string(),
  food: z.string(),
  activities: z.string(),
});

// ---------------------------------------------------------------------------
// Itinerary (top-level travel plan)
// ---------------------------------------------------------------------------

export interface Itinerary {
  destination: string;
  durationDays: number;
  estimatedTotalCost: string;
  budgetBreakdown: BudgetBreakdown;
  days: ItineraryDay[];
}

export const ItinerarySchema = z.object({
  destination: z.string(),
  durationDays: z.number(),
  estimatedTotalCost: z.string(),
  budgetBreakdown: BudgetBreakdownSchema,
  days: z.array(ItineraryDaySchema),
});

/**
 * Convenience type inferred directly from the Zod schema. It is structurally
 * identical to the `Itinerary` interface above — keeping both means callers can
 * import whichever style they prefer, and a mismatch would surface as a type error.
 */
export type ItineraryFromSchema = z.infer<typeof ItinerarySchema>;
