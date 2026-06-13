"use client";

import * as React from "react";
import { motion } from "framer-motion";
import {
  Loader2,
  MapPin,
  Wallet,
  Compass,
  Gem,
  TriangleAlert,
  ArrowRight,
  type LucideIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

/**
 * The shape of the data this form collects. It maps 1:1 onto the request body
 * the `/api/generate` route expects, so the parent can forward it untouched.
 */
export interface TravelFormValues {
  destination: string;
  days: number;
  budget: BudgetLevel;
  vibe: TripVibe;
}

export type BudgetLevel = "Budget" | "Moderate" | "Luxury";
export type TripVibe = "Adventure" | "Relaxation" | "Foodie" | "Culture";

/** Budget tiers, presented as luxury-flavoured choice cards. */
const BUDGET_OPTIONS: readonly {
  value: BudgetLevel;
  title: string;
  copy: string;
  icon: LucideIcon;
}[] = [
  {
    value: "Budget",
    title: "Thrifty Explorer",
    copy: "Local gems and clever picks — every dollar earns its place.",
    icon: Wallet,
  },
  {
    value: "Moderate",
    title: "Balanced Voyager",
    copy: "Comfort and adventure in effortless harmony.",
    icon: Compass,
  },
  {
    value: "Luxury",
    title: "Elite Jetsetter",
    copy: "First-class stays and the kind of extras you'll never forget.",
    icon: Gem,
  },
];

/** Trip vibes, presented as emoji choice chips. */
const VIBE_OPTIONS: readonly {
  value: TripVibe;
  label: string;
  emoji: string;
}[] = [
  { value: "Adventure", label: "Adventure", emoji: "🧭" },
  { value: "Foodie", label: "Foodie", emoji: "🍕" },
  { value: "Relaxation", label: "Relaxation", emoji: "🧘" },
  { value: "Culture", label: "History", emoji: "🏛️" },
];

// Duration options 1–7 days.
const DURATIONS: readonly number[] = [1, 2, 3, 4, 5, 6, 7];

export interface TravelFormProps {
  /** Called with validated values when the user submits the form. */
  onSubmit: (values: TravelFormValues) => void;
  /** When true the submit button shows a spinner and the form locks. */
  isLoading?: boolean;
  /** When true an inline "service unavailable" banner is shown. */
  error?: boolean;
  className?: string;
}

/**
 * Full-screen, luxury landing form. Fully controlled internally; it only hands
 * the finished values up to the parent via `onSubmit`. Budget and vibe are
 * single-choice (matching the value types) but rendered as tactile cards/chips
 * instead of native drop-downs.
 */
export function TravelForm({
  onSubmit,
  isLoading = false,
  error = false,
  className,
}: TravelFormProps) {
  const [destination, setDestination] = React.useState("");
  const [days, setDays] = React.useState<number>(3);
  const [budget, setBudget] = React.useState<BudgetLevel>("Moderate");
  const [vibe, setVibe] = React.useState<TripVibe>("Adventure");

  const canSubmit = destination.trim().length > 0 && !isLoading;

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSubmit) return;
    onSubmit({ destination: destination.trim(), days, budget, vibe });
  }

  return (
    <main className="relative flex min-h-screen w-full items-center justify-center overflow-hidden bg-slate-950 px-4 py-16 text-slate-50">
      <GridBackground />

      <motion.form
        onSubmit={handleSubmit}
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
        className={cn("relative z-10 w-full max-w-2xl", className)}
      >
        {/* ---- Hero heading ---- */}
        <div className="mb-9 text-center">
          <span className="mb-4 inline-flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-900/60 px-3 py-1 text-xs font-medium tracking-wide text-slate-300 backdrop-blur">
            <span className="size-1.5 rounded-full bg-emerald-400" />
            AI-crafted itineraries
          </span>
          <h1 className="bg-gradient-to-br from-white via-slate-100 to-emerald-300 bg-clip-text text-4xl font-black tracking-tight text-transparent sm:text-6xl">
            Where should we escape next?
          </h1>
          <p className="mx-auto mt-4 max-w-md text-base text-slate-400">
            Set the scene and we&apos;ll compose a day-by-day journey — pinned,
            priced, and ready to roam.
          </p>
        </div>

        {error ? (
          <div className="mb-5 flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
            <TriangleAlert className="size-4 shrink-0" />
            <span>
              We couldn&apos;t reach the itinerary service — it may have timed
              out. Please try again in a moment.
            </span>
          </div>
        ) : null}

        {/* ---- Glass panel ---- */}
        <div className="space-y-7 rounded-3xl border border-slate-800 bg-slate-900/50 p-6 shadow-2xl shadow-black/40 backdrop-blur-md sm:p-8">
          {/* Destination */}
          <div className="space-y-2">
            <label
              htmlFor="destination"
              className="text-xs font-semibold tracking-wider text-slate-400 uppercase"
            >
              Destination
            </label>
            <div className="relative">
              <MapPin className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-slate-500" />
              <input
                id="destination"
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                placeholder="e.g. Kyoto, Japan"
                disabled={isLoading}
                autoComplete="off"
                className="h-13 w-full rounded-xl border border-slate-700 bg-slate-950/60 py-3.5 pr-4 pl-12 text-base text-slate-100 outline-none transition placeholder:text-slate-500 focus:border-emerald-400/60 focus:ring-2 focus:ring-emerald-400/20 disabled:opacity-60"
              />
            </div>
          </div>

          {/* Budget level — choice cards */}
          <fieldset className="space-y-3">
            <legend className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
              Budget level
            </legend>
            <div className="grid gap-3 sm:grid-cols-3">
              {BUDGET_OPTIONS.map((option) => (
                <BudgetCard
                  key={option.value}
                  option={option}
                  selected={budget === option.value}
                  disabled={isLoading}
                  onSelect={() => setBudget(option.value)}
                />
              ))}
            </div>
          </fieldset>

          {/* Trip vibe — choice chips */}
          <fieldset className="space-y-3">
            <legend className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
              Trip vibe
            </legend>
            <div className="flex flex-wrap gap-2.5">
              {VIBE_OPTIONS.map((option) => (
                <VibeChip
                  key={option.value}
                  emoji={option.emoji}
                  label={option.label}
                  selected={vibe === option.value}
                  disabled={isLoading}
                  onSelect={() => setVibe(option.value)}
                />
              ))}
            </div>
          </fieldset>

          {/* Duration — segmented day picker */}
          <fieldset className="space-y-3">
            <legend className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
              Duration
            </legend>
            <div className="flex flex-wrap gap-2">
              {DURATIONS.map((d) => (
                <DayPill
                  key={d}
                  day={d}
                  selected={days === d}
                  disabled={isLoading}
                  onSelect={() => setDays(d)}
                />
              ))}
            </div>
          </fieldset>

          {/* Submit */}
          <Button
            type="submit"
            size="lg"
            disabled={!canSubmit}
            className="h-13 w-full rounded-xl bg-emerald-500 text-base font-semibold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400 disabled:opacity-50"
          >
            {isLoading ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Crafting your itinerary…
              </>
            ) : (
              <>
                Design my journey
                <ArrowRight className="size-4" />
              </>
            )}
          </Button>
        </div>
      </motion.form>
    </main>
  );
}

/** Drifting grid lines + slow aurora blobs behind the form. */
function GridBackground() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <motion.div
        className="absolute inset-[-25%] opacity-[0.15]"
        style={{
          backgroundImage:
            "linear-gradient(to right, rgb(148 163 184) 1px, transparent 1px), linear-gradient(to bottom, rgb(148 163 184) 1px, transparent 1px)",
          backgroundSize: "56px 56px",
          maskImage:
            "radial-gradient(ellipse at center, black 30%, transparent 72%)",
          WebkitMaskImage:
            "radial-gradient(ellipse at center, black 30%, transparent 72%)",
        }}
        animate={{ backgroundPosition: ["0px 0px", "56px 56px"] }}
        transition={{ duration: 16, ease: "linear", repeat: Infinity }}
      />
      <motion.div
        className="absolute -top-40 -left-28 size-[30rem] rounded-full bg-emerald-500/20 blur-3xl"
        animate={{ x: [0, 60, 0], y: [0, 40, 0], scale: [1, 1.15, 1] }}
        transition={{ duration: 15, ease: "easeInOut", repeat: Infinity }}
      />
      <motion.div
        className="absolute -right-28 -bottom-44 size-[34rem] rounded-full bg-indigo-500/20 blur-3xl"
        animate={{ x: [0, -50, 0], y: [0, -30, 0], scale: [1.1, 1, 1.1] }}
        transition={{ duration: 18, ease: "easeInOut", repeat: Infinity }}
      />
    </div>
  );
}

function BudgetCard({
  option,
  selected,
  disabled,
  onSelect,
}: {
  option: { value: BudgetLevel; title: string; copy: string; icon: LucideIcon };
  selected: boolean;
  disabled?: boolean;
  onSelect: () => void;
}) {
  const Icon = option.icon;
  return (
    <motion.button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onSelect}
      whileHover={{ scale: disabled ? 1 : 1.03 }}
      whileTap={{ scale: disabled ? 1 : 0.97 }}
      transition={{ type: "spring", stiffness: 400, damping: 25 }}
      className={cn(
        "flex h-full flex-col items-start gap-2 rounded-2xl border p-4 text-left transition-colors disabled:opacity-60",
        selected
          ? "border-emerald-400/70 bg-emerald-500/10 shadow-[0_0_22px_-4px_rgba(16,185,129,0.45)]"
          : "border-slate-700 bg-slate-800/40 hover:border-slate-600 hover:bg-slate-800/70",
      )}
    >
      <span
        className={cn(
          "flex size-9 items-center justify-center rounded-lg ring-1 transition-colors",
          selected
            ? "bg-emerald-400/15 text-emerald-300 ring-emerald-400/40"
            : "bg-slate-700/50 text-slate-300 ring-slate-600/50",
        )}
      >
        <Icon className="size-4" />
      </span>
      <span
        className={cn(
          "text-sm font-semibold",
          selected ? "text-emerald-100" : "text-slate-100",
        )}
      >
        {option.title}
      </span>
      <span className="text-xs leading-relaxed text-slate-400">
        {option.copy}
      </span>
    </motion.button>
  );
}

function VibeChip({
  emoji,
  label,
  selected,
  disabled,
  onSelect,
}: {
  emoji: string;
  label: string;
  selected: boolean;
  disabled?: boolean;
  onSelect: () => void;
}) {
  return (
    <motion.button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onSelect}
      whileHover={{ scale: disabled ? 1 : 1.06 }}
      whileTap={{ scale: disabled ? 1 : 0.95 }}
      transition={{ type: "spring", stiffness: 400, damping: 22 }}
      className={cn(
        "flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition-colors disabled:opacity-60",
        selected
          ? "border-emerald-400/70 bg-emerald-500/10 text-emerald-100 shadow-[0_0_20px_-4px_rgba(16,185,129,0.5)]"
          : "border-slate-700 bg-slate-800/40 text-slate-300 hover:border-slate-600 hover:bg-slate-800/70",
      )}
    >
      <span className="text-base leading-none">{emoji}</span>
      {label}
    </motion.button>
  );
}

function DayPill({
  day,
  selected,
  disabled,
  onSelect,
}: {
  day: number;
  selected: boolean;
  disabled?: boolean;
  onSelect: () => void;
}) {
  return (
    <motion.button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onSelect}
      whileHover={{ scale: disabled ? 1 : 1.08 }}
      whileTap={{ scale: disabled ? 1 : 0.94 }}
      transition={{ type: "spring", stiffness: 400, damping: 22 }}
      className={cn(
        "flex h-10 min-w-10 items-center justify-center rounded-xl border px-3 text-sm font-semibold transition-colors disabled:opacity-60",
        selected
          ? "border-emerald-400/70 bg-emerald-500/10 text-emerald-100 shadow-[0_0_18px_-4px_rgba(16,185,129,0.5)]"
          : "border-slate-700 bg-slate-800/40 text-slate-300 hover:border-slate-600 hover:bg-slate-800/70",
      )}
    >
      {day}
      <span className="ml-1 text-xs font-normal text-slate-400">
        {day === 1 ? "day" : "days"}
      </span>
    </motion.button>
  );
}

export default TravelForm;
