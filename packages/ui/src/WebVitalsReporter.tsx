"use client";

import { useEffect } from "react";

export interface WebVitalMetric {
  name: "LCP" | "CLS" | "FCP" | "TTFB" | "INP";
  value: number;
  rating: "good" | "needs-improvement" | "poor";
  surface: string;
  path: string;
  timestamp: string;
}

function rateMetric(name: WebVitalMetric["name"], value: number): WebVitalMetric["rating"] {
  switch (name) {
    case "LCP":
      return value <= 2500 ? "good" : value <= 4000 ? "needs-improvement" : "poor";
    case "CLS":
      return value <= 0.1 ? "good" : value <= 0.25 ? "needs-improvement" : "poor";
    case "FCP":
      return value <= 1800 ? "good" : value <= 3000 ? "needs-improvement" : "poor";
    case "TTFB":
      return value <= 800 ? "good" : value <= 1800 ? "needs-improvement" : "poor";
    case "INP":
      return value <= 200 ? "good" : value <= 500 ? "needs-improvement" : "poor";
  }
}

function emitVital(metric: WebVitalMetric, endpoint?: string) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<WebVitalMetric>("lurexa:web-vital", { detail: metric }));

  if (!endpoint) return;
  try {
    const payload = JSON.stringify(metric);
    if (typeof navigator.sendBeacon === "function") {
      navigator.sendBeacon(endpoint, new Blob([payload], { type: "application/json" }));
    } else {
      void fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: payload,
        keepalive: true,
      });
    }
  } catch {
    // Telemetry must never disrupt user experience
  }
}

export interface WebVitalsReporterProps {
  surface: string;
  endpoint?: string;
}

/**
 * Lightweight, zero-dependency Core Web Vitals (LCP, CLS, FCP, TTFB, INP) RUM observer.
 * Dispatches `lurexa:web-vital` browser events and optionally beacons to NEXT_PUBLIC_WEB_VITALS_ENDPOINT.
 */
export function WebVitalsReporter({ surface, endpoint }: WebVitalsReporterProps) {
  useEffect(() => {
    if (typeof window === "undefined" || typeof PerformanceObserver === "undefined") return;
    const beaconUrl = endpoint ?? process.env.NEXT_PUBLIC_WEB_VITALS_ENDPOINT?.trim() ?? undefined;
    const observers: PerformanceObserver[] = [];

    const report = (name: WebVitalMetric["name"], value: number) => {
      if (!Number.isFinite(value) || value < 0) return;
      const currentPath = window.location.pathname || "/";
      emitVital(
        {
          name,
          value: Math.round(value * 1000) / 1000,
          rating: rateMetric(name, value),
          surface,
          path: currentPath,
          timestamp: new Date().toISOString(),
        },
        beaconUrl,
      );
    };

    // TTFB from Navigation Timing Level 2
    const navEntries = performance.getEntriesByType("navigation");
    const navEntry = navEntries[0] as PerformanceNavigationTiming | undefined;
    if (navEntry && navEntry.responseStart > 0) {
      report("TTFB", navEntry.responseStart);
    }

    const observe = (
      type: string,
      callback: (entries: PerformanceEntryList) => void,
      extraInit?: Record<string, unknown>,
    ) => {
      try {
        const observer = new PerformanceObserver((list) => callback(list.getEntries()));
        observer.observe({ type, buffered: true, ...extraInit } as PerformanceObserverInit);
        observers.push(observer);
      } catch {
        // Unsupported entry type in current browser
      }
    };

    // FCP
    observe("paint", (entries) => {
      for (const entry of entries) {
        if (entry.name === "first-contentful-paint") {
          report("FCP", entry.startTime);
        }
      }
    });

    // LCP (report final candidate on visibilitychange/pagehide)
    let latestLcp = 0;
    observe("largest-contentful-paint", (entries) => {
      const last = entries[entries.length - 1];
      if (last) latestLcp = last.startTime;
    });

    // CLS (W3C max session window: 1s gap, 5s max duration)
    let maxClsSessionValue = 0;
    let currentSessionValue = 0;
    let firstEntryStart = 0;
    let lastEntryStart = 0;
    observe("layout-shift", (entries) => {
      for (const entry of entries as Array<PerformanceEntry & { value?: number; hadRecentInput?: boolean }>) {
        if (entry.hadRecentInput || typeof entry.value !== "number") continue;
        if (
          currentSessionValue > 0 &&
          entry.startTime - lastEntryStart < 1000 &&
          entry.startTime - firstEntryStart < 5000
        ) {
          currentSessionValue += entry.value;
          lastEntryStart = entry.startTime;
        } else {
          currentSessionValue = entry.value;
          firstEntryStart = entry.startTime;
          lastEntryStart = entry.startTime;
        }
        if (currentSessionValue > maxClsSessionValue) {
          maxClsSessionValue = currentSessionValue;
        }
      }
    });

    // INP via Event Timing with 16ms threshold (captures fast + slow interactions)
    let worstInp = 0;
    observe(
      "event",
      (entries) => {
        for (const entry of entries as Array<PerformanceEntry & { duration?: number; interactionId?: number }>) {
          if (entry.interactionId && typeof entry.duration === "number" && entry.duration > worstInp) {
            worstInp = entry.duration;
          }
        }
      },
      { durationThreshold: 16 },
    );

    let flushed = false;
    const flushOnHide = () => {
      if (flushed) return;
      flushed = true;
      if (latestLcp > 0) report("LCP", latestLcp);
      report("CLS", maxClsSessionValue);
      if (worstInp > 0) report("INP", worstInp);
    };

    const handleVisibility = () => {
      if (document.visibilityState === "hidden") flushOnHide();
    };
    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("pagehide", flushOnHide);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("pagehide", flushOnHide);
      for (const observer of observers) observer.disconnect();
    };
  }, [surface, endpoint]);

  return null;
}
