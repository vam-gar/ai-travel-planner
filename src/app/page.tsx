"use client";

import * as React from "react";
import { experimental_useObject as useObject } from "@ai-sdk/react";
import { motion, AnimatePresence } from "framer-motion";
import { Compass, RotateCcw } from "lucide-react";

import type { DeepPartial } from "ai";

import { ItinerarySchema, type Itinerary } from "@/types/itinerary";
import {
  TravelForm,
  type TravelFormValues,
} from "@/components/travel/TravelForm";
import { ItineraryView } from "@/components/travel/ItineraryView";
import { Button } from "@/components/ui/button";

/**
 * The landing page is the application's single source of truth. It owns the
 * streaming itinerary state via `experimental_useObject` and crossfades between
 * three frames — the luxury form, a cinematic radar loader, and the dual-pane
 * dashboard — based on that state.
 */
export default function Home() {
  const { object, submit, isLoading, error, clear } = useObject({
    api: "/api/generate",
    schema: ItinerarySchema,
  });

  // Tracks whether the user has kicked off a generation. Combined with the hook
  // state below, it lets us tell apart "fresh form" from "a run that finished
  // but produced nothing" — the silent-failure case where the model stream
  // errors before emitting any tokens (e.g. an API timeout).
  const [submitted, setSubmitted] = React.useState(false);

  // The destination the user just asked for. Captured on submit so the loader
  // can reference the city instantly, without waiting for it to stream back.
  const [pendingDestination, setPendingDestination] = React.useState("");

  // A run finished (no longer loading) yet we have no object: it failed.
  const generationFailed = submitted && !isLoading && !object;
  const showError = Boolean(error) || generationFailed;

  // The single source of truth for which frame is on screen.
  const phase: "loading" | "result" | "form" = isLoading
    ? "loading"
    : object
      ? "result"
      : "form";

  function handleSubmit(values: TravelFormValues) {
    setSubmitted(true);
    setPendingDestination(values.destination);
    submit(values);
  }

  function handleReset() {
    setSubmitted(false);
    setPendingDestination("");
    clear();
  }

  return (
    <AnimatePresence mode="wait">
      {phase === "loading" ? (
        <Frame key="loading">
          <LoadingScreen destination={pendingDestination} object={object} />
        </Frame>
      ) : phase === "result" ? (
        <Frame key="result">
          {/* On desktop the header (80px) + grid (100vh-80px) sum to exactly
              100vh, so `lg:overflow-hidden` clips any sub-pixel rounding —
              no phantom scrollbar. Below `lg` the panels stack and scroll. */}
          <main className="min-h-screen bg-slate-950 text-slate-50 lg:h-screen lg:overflow-hidden">
            {/* 80px top bar — the dashboard grid fills the rest exactly. */}
            <header className="flex h-20 items-center justify-between border-b border-slate-800 px-6">
              <p className="flex items-center gap-2 font-semibold">
                <Compass className="size-5 text-emerald-400" />
                <span>Wanderlust</span>
              </p>
              <Button
                variant="outline"
                onClick={handleReset}
                className="border-slate-700 bg-slate-900 text-slate-100 hover:bg-slate-800 hover:text-slate-50"
              >
                <RotateCcw className="size-4" />
                Plan Another Trip
              </Button>
            </header>
            {object ? <ItineraryView itinerary={object} /> : null}
          </main>
        </Frame>
      ) : (
        <Frame key="form">
          <TravelForm
            onSubmit={handleSubmit}
            isLoading={isLoading}
            error={showError}
          />
        </Frame>
      )}
    </AnimatePresence>
  );
}

/** Crossfade wrapper so each frame enters/exits cleanly. */
function Frame({ children }: { children: React.ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.4, ease: "easeInOut" }}
    >
      {children}
    </motion.div>
  );
}

// ---------------------------------------------------------------------------
// Loading scene — cinematic radar
// ---------------------------------------------------------------------------

/** City-aware status cues; cycled while the model streams. */
function cuesFor(city: string): string[] {
  const place = city || "your destination";
  return [
    `Scanning ${place} for hidden alleys…`,
    `Reserving the best tables in ${place}…`,
    `Triangulating coordinates across ${place}…`,
    `Chasing ${place}'s rooftop sunsets…`,
    `Asking ${place} locals for their secrets…`,
    `Pacing your days in ${place} just right…`,
  ];
}

/**
 * Full-screen dark radar loader. Concentric rings and a rotating sweep evoke a
 * scanner locking onto the city, while the status line cross-fades through
 * city-aware cues and a live readout of days as they stream in.
 */
function LoadingScreen({
  destination,
  object,
}: {
  destination: string;
  object: DeepPartial<Itinerary> | undefined;
}) {
  const cues = React.useMemo(() => cuesFor(destination), [destination]);
  const [index, setIndex] = React.useState(0);

  React.useEffect(() => {
    const id = setInterval(() => {
      setIndex((i) => (i + 1) % cues.length);
    }, 2400);
    return () => clearInterval(id);
  }, [cues.length]);

  // Real-time progress: count days the stream has materialised so far.
  const daysCharted = (object?.days ?? []).filter(
    (d) => d != null && typeof d.dayNumber === "number",
  ).length;
  const city = object?.destination || destination;

  return (
    <main className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-12 overflow-hidden bg-slate-950 px-6 text-center text-slate-50">
      {/* Ambient glow */}
      <div
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-1/2 size-[40rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-emerald-500/10 blur-3xl"
      />

      <Radar />

      <div className="relative space-y-3">
        <p className="text-xs font-semibold tracking-[0.25em] text-emerald-400/80 uppercase">
          {city ? `Locking onto ${city}` : "Locking on"}
        </p>
        <h2 className="text-2xl font-semibold sm:text-3xl">
          Charting your journey
        </h2>
        <div className="h-5">
          <AnimatePresence mode="wait">
            <motion.p
              key={index}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.35, ease: "easeOut" }}
              className="text-sm text-slate-400"
            >
              {cues[index]}
            </motion.p>
          </AnimatePresence>
        </div>
        {daysCharted > 0 ? (
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="text-xs font-medium text-emerald-300/90"
          >
            {daysCharted} {daysCharted === 1 ? "day" : "days"} charted…
          </motion.p>
        ) : null}
      </div>
    </main>
  );
}

/** Concentric radar with a rotating sweep, ping rings, and a few blips. */
function Radar() {
  return (
    <div className="relative flex size-64 items-center justify-center sm:size-72">
      {/* Static range rings */}
      {[1, 0.66, 0.33].map((scale) => (
        <span
          key={scale}
          className="absolute rounded-full border border-emerald-400/20"
          style={{ width: `${scale * 100}%`, height: `${scale * 100}%` }}
        />
      ))}

      {/* Crosshair axes */}
      <span className="absolute h-full w-px bg-emerald-400/15" />
      <span className="absolute h-px w-full bg-emerald-400/15" />

      {/* Outward ping rings */}
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          className="absolute size-full rounded-full border border-emerald-400/40"
          animate={{ scale: [0.18, 1], opacity: [0.7, 0] }}
          transition={{
            duration: 3,
            ease: "easeOut",
            repeat: Infinity,
            delay: i,
          }}
        />
      ))}

      {/* Rotating sweep */}
      <motion.div
        aria-hidden
        className="absolute size-full overflow-hidden rounded-full"
        style={{
          background:
            "conic-gradient(from 0deg, rgba(16,185,129,0) 0deg, rgba(16,185,129,0) 300deg, rgba(16,185,129,0.35) 350deg, rgba(16,185,129,0.55) 360deg)",
        }}
        animate={{ rotate: 360 }}
        transition={{ duration: 4, ease: "linear", repeat: Infinity }}
      />

      {/* Blips */}
      <motion.span
        className="absolute size-2 rounded-full bg-emerald-300 shadow-[0_0_12px] shadow-emerald-400"
        style={{ top: "32%", left: "60%" }}
        animate={{ opacity: [0, 1, 0], scale: [0.6, 1, 0.6] }}
        transition={{ duration: 2.4, repeat: Infinity, delay: 0.6 }}
      />
      <motion.span
        className="absolute size-1.5 rounded-full bg-emerald-300 shadow-[0_0_10px] shadow-emerald-400"
        style={{ top: "64%", left: "40%" }}
        animate={{ opacity: [0, 1, 0], scale: [0.6, 1, 0.6] }}
        transition={{ duration: 2.4, repeat: Infinity, delay: 1.6 }}
      />

      {/* Core */}
      <span className="absolute size-3 rounded-full bg-emerald-400 shadow-[0_0_22px] shadow-emerald-400" />
    </div>
  );
}
