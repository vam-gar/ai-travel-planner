"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { motion, AnimatePresence } from "framer-motion";
import {
  Sun,
  Compass,
  Moon,
  Utensils,
  MapPin,
  Wallet,
  BedDouble,
  Sparkles,
  Map as MapIcon,
  Loader2,
  type LucideIcon,
} from "lucide-react";

import type { DeepPartial } from "ai";

import { cn } from "@/lib/utils";
import type {
  Itinerary,
  ItineraryDay,
  Activity,
  TimeOfDay,
} from "@/types/itinerary";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { MapMarker } from "@/components/travel/ItineraryMap";

/**
 * The interactive map talks to `window`/Leaflet, so it must never render on the
 * server. We're already inside a Client Component, so `next/dynamic` with
 * `ssr: false` is the supported way to defer it to the browser (see
 * next/dist/docs › lazy-loading).
 */
const ItineraryMap = dynamic(
  () => import("@/components/travel/ItineraryMap"),
  {
    ssr: false,
    loading: () => <MapPlaceholder pending />,
  },
);

/**
 * `streamObject` hands us the itinerary as a progressively-filled object, so
 * every field may be absent while the model is still writing. We reuse the AI
 * SDK's own `DeepPartial` and guard at render time rather than assuming a
 * fully-formed object.
 */
export interface ItineraryViewProps {
  itinerary: DeepPartial<Itinerary>;
  className?: string;
}

interface TimeOfDayStyle {
  icon: LucideIcon;
  /** Hex used for the matching Leaflet pin. */
  hex: string;
  /** Tailwind classes for the activity card's icon chip. */
  chip: string;
  /** Accent text used for the time-of-day label. */
  label: string;
}

/** Visual treatment for each part of the day, tuned for the dark canvas. */
const TIME_OF_DAY_STYLES: Record<TimeOfDay, TimeOfDayStyle> = {
  Morning: {
    icon: Sun,
    hex: "#fbbf24",
    chip: "bg-amber-400/10 text-amber-300 ring-amber-400/30",
    label: "text-amber-300/90",
  },
  Afternoon: {
    icon: Compass,
    hex: "#38bdf8",
    chip: "bg-sky-400/10 text-sky-300 ring-sky-400/30",
    label: "text-sky-300/90",
  },
  Evening: {
    icon: Moon,
    hex: "#818cf8",
    chip: "bg-indigo-400/10 text-indigo-300 ring-indigo-400/30",
    label: "text-indigo-300/90",
  },
};

const FALLBACK_STYLE: TimeOfDayStyle = {
  icon: Utensils,
  hex: "#94a3b8",
  chip: "bg-slate-400/10 text-slate-300 ring-slate-400/30",
  label: "text-slate-300/90",
};

function styleFor(timeOfDay: string | undefined): TimeOfDayStyle {
  if (timeOfDay && timeOfDay in TIME_OF_DAY_STYLES) {
    return TIME_OF_DAY_STYLES[timeOfDay as TimeOfDay];
  }
  return FALLBACK_STYLE;
}

/**
 * The model can hallucinate coordinates, so a value being present isn't enough
 * to trust it on a map. We reject anything out of geographic range and the
 * tell-tale "Null Island" (0, 0) the model emits when it doesn't actually know
 * — so a bad guess simply gets no pin instead of dropping one in the ocean.
 */
function isPlottable(
  lat: number | undefined,
  lng: number | undefined,
): lat is number {
  return (
    typeof lat === "number" &&
    typeof lng === "number" &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180 &&
    // Null Island: both within ~0.01° of (0, 0).
    !(Math.abs(lat) < 0.01 && Math.abs(lng) < 0.01)
  );
}

export function ItineraryView({ itinerary, className }: ItineraryViewProps) {
  const { destination, estimatedTotalCost, budgetBreakdown, days } = itinerary;

  // Only render days that already have a usable identity.
  const readyDays = (days ?? []).filter(
    (day): day is DeepPartial<ItineraryDay> & { dayNumber: number } =>
      day != null && typeof day.dayNumber === "number",
  );

  // The user's explicit tab choice; the *effective* active day is derived during
  // render so it stays valid as days stream in.
  const [selectedDay, setSelectedDay] = React.useState<string | null>(null);

  // The activity the user clicked, scoped to the day it belongs to so switching
  // tabs naturally clears the highlight.
  const [active, setActive] = React.useState<{
    day: string;
    index: number;
  } | null>(null);

  const firstDay = readyDays[0] ? String(readyDays[0].dayNumber) : "";
  const selectionIsValid =
    selectedDay != null &&
    readyDays.some((d) => String(d.dayNumber) === selectedDay);
  const activeDay = selectionIsValid ? selectedDay : firstDay;

  const activeDayData = readyDays.find(
    (d) => String(d.dayNumber) === activeDay,
  );
  const activities = activeDayData?.activities ?? [];

  // Only activities the model has tagged with real coordinates can be plotted.
  // (No manual memo — the React Compiler memoizes this derivation for us.)
  const markers: MapMarker[] = activities.flatMap((activity, index) => {
    if (!activity || !isPlottable(activity.lat, activity.lng)) {
      return [];
    }
    return [
      {
        index,
        lat: activity.lat,
        lng: activity.lng!,
        title: activity.title ?? "Untitled stop",
        timeOfDay: activity.timeOfDay,
        color: styleFor(activity.timeOfDay).hex,
      },
    ];
  });

  const activeIndex = active && active.day === activeDay ? active.index : null;

  function toggleActivity(index: number) {
    setActive((prev) =>
      prev && prev.day === activeDay && prev.index === index
        ? null
        : { day: activeDay, index },
    );
  }

  return (
    <div
      className={cn(
        "grid grid-cols-1 gap-6 overflow-hidden p-6 lg:h-[calc(100vh-80px)] lg:grid-cols-12",
        className,
      )}
    >
      {/* ===== Left panel — timeline (5 cols) ===== */}
      <section className="flex min-h-0 flex-col overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/50 shadow-xl shadow-black/20 backdrop-blur-md lg:col-span-5">
        {/* Summary header */}
        <header className="shrink-0 border-b border-slate-800 p-5">
          <p className="flex items-center gap-1.5 text-xs font-medium tracking-wide text-slate-400 uppercase">
            <MapPin className="size-3.5" />
            Your itinerary
          </p>
          <div className="mt-1 flex flex-wrap items-end justify-between gap-3">
            <h1 className="text-2xl font-semibold text-slate-50">
              {destination ?? "Planning…"}
            </h1>
            {estimatedTotalCost ? (
              <div className="text-right">
                <p className="text-[11px] text-slate-400">Estimated total</p>
                <p className="text-xl font-semibold text-emerald-300">
                  {estimatedTotalCost}
                </p>
              </div>
            ) : null}
          </div>

          {/* Cost tracker */}
          {budgetBreakdown ? (
            <div className="mt-4 grid grid-cols-3 gap-2">
              <CostCell
                icon={BedDouble}
                label="Stay"
                value={budgetBreakdown.stay}
              />
              <CostCell
                icon={Utensils}
                label="Food"
                value={budgetBreakdown.food}
              />
              <CostCell
                icon={Sparkles}
                label="Activities"
                value={budgetBreakdown.activities}
              />
            </div>
          ) : null}
        </header>

        {/* Day tabs */}
        {readyDays.length > 0 ? (
          <div className="shrink-0 border-b border-slate-800 px-5 py-3">
            <Tabs value={activeDay} onValueChange={setSelectedDay}>
              <TabsList className="flex w-full flex-wrap gap-1 bg-slate-800/60">
                {readyDays.map((day) => (
                  <TabsTrigger
                    key={day.dayNumber}
                    value={String(day.dayNumber)}
                    className="data-active:bg-slate-700 data-active:text-slate-50"
                  >
                    Day {day.dayNumber}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          </div>
        ) : null}

        {/* Scrollable timeline */}
        <div className="min-h-0 flex-1 overflow-y-auto p-5">
          {readyDays.length === 0 ? (
            <p className="text-center text-sm text-slate-400">
              Building your day-by-day plan…
            </p>
          ) : (
            <AnimatePresence mode="wait">
              <motion.div
                key={activeDay}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.25, ease: "easeOut" }}
              >
                {activeDayData?.theme ? (
                  <h2 className="mb-4 text-sm font-medium text-slate-300">
                    {activeDayData.theme}
                  </h2>
                ) : null}

                <ol className="relative space-y-3 border-l border-slate-800 pl-5">
                  {activities.map((activity, index) => (
                    <ActivityCard
                      key={`${activeDay}-${index}`}
                      activity={activity}
                      isActive={activeIndex === index}
                      hasCoords={isPlottable(activity?.lat, activity?.lng)}
                      onClick={() => toggleActivity(index)}
                    />
                  ))}
                </ol>
              </motion.div>
            </AnimatePresence>
          )}
        </div>
      </section>

      {/* ===== Right panel — interactive map (7 cols) ===== */}
      <section className="relative h-[420px] overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/50 shadow-xl shadow-black/20 backdrop-blur-md lg:col-span-7 lg:h-auto">
        {markers.length > 0 ? (
          <ItineraryMap
            markers={markers}
            activeIndex={activeIndex}
            dayKey={activeDay}
            onMarkerSelect={toggleActivity}
          />
        ) : (
          <MapPlaceholder />
        )}
      </section>
    </div>
  );
}

function CostCell({
  icon: Icon,
  label,
  value,
}: {
  icon: LucideIcon;
  label: string;
  value?: string;
}) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-800/40 px-3 py-2">
      <p className="flex items-center gap-1.5 text-[11px] text-slate-400">
        <Icon className="size-3" />
        {label}
      </p>
      <p className="mt-0.5 truncate text-sm font-medium text-slate-100">
        {value ?? "—"}
      </p>
    </div>
  );
}

function ActivityCard({
  activity,
  isActive,
  hasCoords,
  onClick,
}: {
  activity: DeepPartial<Activity> | undefined;
  isActive: boolean;
  hasCoords: boolean;
  onClick: () => void;
}) {
  if (!activity) return null;

  const style = styleFor(activity.timeOfDay);
  const Icon = style.icon;

  return (
    <li className="relative">
      {/* Timeline node */}
      <span
        className={cn(
          "absolute top-4 -left-[27px] size-3 rounded-full ring-4 ring-slate-900 transition-colors",
          isActive ? "bg-emerald-400" : "bg-slate-600",
        )}
      />
      <button
        type="button"
        onClick={onClick}
        className={cn(
          "w-full rounded-xl border bg-slate-800/40 p-3 text-left transition-all",
          "hover:border-slate-600 hover:bg-slate-800/70",
          isActive
            ? "border-emerald-400/50 bg-slate-800/80 ring-1 ring-emerald-400/30"
            : "border-slate-800",
        )}
      >
        <div className="flex items-start gap-3">
          <span
            className={cn(
              "flex size-9 shrink-0 items-center justify-center rounded-lg ring-1",
              style.chip,
            )}
          >
            <Icon className="size-4" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              {activity.timeOfDay ? (
                <p
                  className={cn(
                    "text-[10px] font-semibold tracking-wider uppercase",
                    style.label,
                  )}
                >
                  {activity.timeOfDay}
                </p>
              ) : (
                <span />
              )}
              {activity.estimatedCost ? (
                <span className="flex items-center gap-1 rounded-md bg-slate-700/60 px-1.5 py-0.5 text-[11px] text-slate-300">
                  <Wallet className="size-3" />
                  {activity.estimatedCost}
                </span>
              ) : null}
            </div>
            <p className="mt-0.5 truncate text-sm font-medium text-slate-100">
              {activity.title ?? "…"}
            </p>
            {activity.description ? (
              <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-400">
                {activity.description}
              </p>
            ) : null}
            {hasCoords ? (
              <p className="mt-1.5 flex items-center gap-1 text-[10px] font-medium text-slate-500">
                <MapPin className="size-2.5" />
                {isActive ? "Highlighted on map" : "Tap to locate on map"}
              </p>
            ) : null}
          </div>
        </div>
      </button>
    </li>
  );
}

/** Shown while the map chunk loads, or before any venue has coordinates. */
function MapPlaceholder({ pending = false }: { pending?: boolean }) {
  return (
    <div className="flex h-full min-h-[360px] w-full flex-col items-center justify-center gap-3 bg-slate-900/60 text-slate-500">
      {pending ? (
        <Loader2 className="size-7 animate-spin" />
      ) : (
        <MapIcon className="size-7" />
      )}
      <p className="text-sm">
        {pending ? "Loading map…" : "Pins appear as venues are mapped…"}
      </p>
    </div>
  );
}

export default ItineraryView;
