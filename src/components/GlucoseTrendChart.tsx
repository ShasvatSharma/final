"use client";

import { useMemo, useState } from "react";
import { MEAL_SLOTS } from "@/lib/clinical/constants";
import type { GlucoseReading } from "@/types/database";

interface GlucoseTrendChartProps {
  readings: GlucoseReading[];
}

const SLOT_ORDER: Record<string, number> = {
  fasting: 0,
  post_breakfast: 1,
  post_lunch: 2,
  post_dinner: 3,
};

export function GlucoseTrendChart({ readings }: GlucoseTrendChartProps) {
  const [seriesFilter, setSeriesFilter] = useState<
    "all" | "fasting" | "post_meal"
  >("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const points = useMemo(() => {
    const filtered = readings.filter((r) => {
      if (seriesFilter === "fasting") return r.mealSlot === "fasting";
      if (seriesFilter === "post_meal") return r.mealSlot !== "fasting";
      return true;
    });
    return [...filtered].sort((a, b) => {
      const dateCmp = a.loggedDate.localeCompare(b.loggedDate);
      if (dateCmp !== 0) return dateCmp;
      return (SLOT_ORDER[a.mealSlot] ?? 9) - (SLOT_ORDER[b.mealSlot] ?? 9);
    });
  }, [readings, seriesFilter]);

  if (readings.length === 0) {
    return (
      <div className="rounded-3xl border border-dashed border-[#d8cfc0] bg-white/70 p-6 text-center text-sm text-[#526165]">
        Your blood glucose trend chart will appear here once you log your first
        reading.
      </div>
    );
  }

  const width = 680;
  const height = 240;
  const padLeft = 46;
  const padRight = 24;
  const padTop = 22;
  const padBottom = 38;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const values = points.map((p) => p.valueMgDl);
  const minVal = Math.min(65, ...values, 95);
  const maxVal = Math.max(150, ...values, 125);
  const yMin = Math.floor(minVal / 10) * 10;
  const yMax = Math.ceil(maxVal / 10) * 10;
  const ySpan = Math.max(20, yMax - yMin);

  const getY = (val: number) =>
    padTop + ((yMax - val) / ySpan) * plotH;

  const getX = (idx: number) => {
    if (points.length <= 1) return padLeft + plotW / 2;
    return padLeft + (idx / (points.length - 1)) * plotW;
  };

  const selectedPoint =
    points.find((p) => p.id === selectedId) ?? points[points.length - 1];

  const yTicks = [yMin, 95, 120, yMax].filter(
    (v, i, arr) => v >= yMin && v <= yMax && arr.indexOf(v) === i
  );

  const linePath =
    points.length > 1
      ? points
          .map((p, idx) => `${idx === 0 ? "M" : "L"} ${getX(idx)} ${getY(p.valueMgDl)}`)
          .join(" ")
      : "";

  return (
    <div className="rounded-3xl border border-[#e6dfd3] bg-white p-5 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-[#1e292b]">
            Glucose Trend Overview
          </h3>
          <p className="text-xs text-[#526165]">
            Fasting target &lt; 95 mg/dL · 2-hr Post-Meal target &lt; 120 mg/dL
          </p>
        </div>

        <div className="inline-flex rounded-xl bg-[#f3efe7] p-1 text-xs font-medium">
          {(
            [
              { id: "all", label: "All" },
              { id: "fasting", label: "Fasting" },
              { id: "post_meal", label: "2-Hr Post-Meal" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSeriesFilter(tab.id)}
              className={`rounded-lg px-2.5 py-1 transition ${
                seriesFilter === tab.id
                  ? "bg-white text-[#1e292b] shadow-xs"
                  : "text-[#526165] hover:text-[#1e292b]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {points.length === 0 ? (
        <p className="py-10 text-center text-xs text-[#526165]">
          No readings in this filter yet.
        </p>
      ) : (
        <>
          <div className="mt-4 overflow-x-auto">
            <svg
              viewBox={`0 0 ${width} ${height}`}
              className="h-56 w-full min-w-[440px]"
              role="img"
              aria-label="Home blood glucose readings chart"
            >
              {/* Grid lines */}
              {yTicks.map((tick) => {
                const y = getY(tick);
                const isFastingRef = tick === 95;
                const isPostRef = tick === 120;
                return (
                  <g key={tick}>
                    <line
                      x1={padLeft}
                      y1={y}
                      x2={width - padRight}
                      y2={y}
                      stroke={
                        isFastingRef
                          ? "#2b6b5c"
                          : isPostRef
                          ? "#1f6e7a"
                          : "#ebe4d8"
                      }
                      strokeWidth={isFastingRef || isPostRef ? 1.25 : 1}
                      strokeDasharray={
                        isFastingRef || isPostRef ? "5 4" : undefined
                      }
                      opacity={isFastingRef || isPostRef ? 0.75 : 1}
                    />
                    <text
                      x={padLeft - 8}
                      y={y + 4}
                      textAnchor="end"
                      fontSize="10"
                      fill={
                        isFastingRef
                          ? "#2b6b5c"
                          : isPostRef
                          ? "#1f6e7a"
                          : "#647478"
                      }
                      fontWeight={isFastingRef || isPostRef ? "600" : "400"}
                    >
                      {tick}
                    </text>
                  </g>
                );
              })}

              {/* Threshold labels on right edge */}
              {seriesFilter !== "post_meal" && (
                <text
                  x={width - padRight}
                  y={getY(95) - 5}
                  textAnchor="end"
                  fontSize="9.5"
                  fill="#2b6b5c"
                  fontWeight="600"
                >
                  Fasting &lt; 95
                </text>
              )}
              {seriesFilter !== "fasting" && (
                <text
                  x={width - padRight}
                  y={getY(120) - 5}
                  textAnchor="end"
                  fontSize="9.5"
                  fill="#1f6e7a"
                  fontWeight="600"
                >
                  Post-Meal &lt; 120
                </text>
              )}

              {/* Connecting line */}
              {linePath && (
                <path
                  d={linePath}
                  fill="none"
                  stroke="#94b5ab"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {/* Points */}
              {points.map((point, idx) => {
                const cx = getX(idx);
                const cy = getY(point.valueMgDl);
                const target = MEAL_SLOTS[point.mealSlot].targetMgDl;
                const isPass = point.valueMgDl < target;
                const isFasting = point.mealSlot === "fasting";
                const isSelected = selectedPoint?.id === point.id;
                const fill = isPass ? "#2b6b5c" : "#c47a2c";

                return (
                  <g
                    key={point.id}
                    className="cursor-pointer"
                    onClick={() => setSelectedId(point.id)}
                    onMouseEnter={() => setSelectedId(point.id)}
                  >
                    {isSelected && (
                      <circle
                        cx={cx}
                        cy={cy}
                        r={10}
                        fill={fill}
                        opacity={0.18}
                      />
                    )}
                    {isFasting ? (
                      <rect
                        x={cx - 5}
                        y={cy - 5}
                        width={10}
                        height={10}
                        rx={2}
                        fill={fill}
                        stroke="#ffffff"
                        strokeWidth={1.5}
                      />
                    ) : (
                      <circle
                        cx={cx}
                        cy={cy}
                        r={5.5}
                        fill={fill}
                        stroke="#ffffff"
                        strokeWidth={1.5}
                      />
                    )}

                    {/* Sparse X-axis date labels */}
                    {(idx === 0 ||
                      idx === points.length - 1 ||
                      points[idx - 1]?.loggedDate !== point.loggedDate) && (
                      <text
                        x={cx}
                        y={height - 12}
                        textAnchor="middle"
                        fontSize="9.5"
                        fill="#526165"
                      >
                        {point.loggedDate.slice(5)}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Selected point pill + Legend */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[#f0eae0] pt-3 text-xs">
            <div className="flex flex-wrap items-center gap-4 text-[#526165]">
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-xs bg-[#2b6b5c]" />
                <span>Square = Fasting</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#2b6b5c]" />
                <span>Circle = Post-Meal</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#c47a2c]" />
                <span>Amber = At/Above Target</span>
              </span>
            </div>

            {selectedPoint && (
              <div className="rounded-xl bg-[#faf7f2] px-3 py-1.5 text-xs text-[#1e292b]">
                <span className="font-semibold">
                  {selectedPoint.loggedDate} ·{" "}
                  {MEAL_SLOTS[selectedPoint.mealSlot].shortLabel}:
                </span>{" "}
                <span className="tabular-nums font-bold">
                  {selectedPoint.valueMgDl} mg/dL
                </span>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
