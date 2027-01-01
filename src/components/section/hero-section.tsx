"use client";
/* eslint-disable @next/next/no-img-element */

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ArrowUpRight, X } from "lucide-react";
import { SHOW_STOP_EVENT } from "@/components/show-on-map";
import SystemMap from "@/components/system-map/system-map";
import { STOPS } from "@/components/system-map/stops";
import { Button } from "@/components/ui/button";
import { DATA } from "@/data/resume";
import { cn } from "@/lib/utils";

const SWAP_MS = 180;
// On small screens the map follows a request by itself, once per visit.
const TOUR_DELAY_MS = 1200;
const TOUR_STOP_MS = 4500;
const TOUR_KEY = "map-tour-seen";

function tourSeen() {
  try {
    return window.sessionStorage.getItem(TOUR_KEY) !== null;
  } catch {
    return true;
  }
}

function markTourSeen() {
  try {
    window.sessionStorage.setItem(TOUR_KEY, "1");
  } catch {
    // Storage is blocked, so the tour never starts either.
  }
}

export default function HeroSection() {
  const [active, setActive] = useState<number | null>(null);
  // The text on screen. It fades out before the next stop's text comes in.
  const [shown, setShown] = useState<number | null>(null);
  const leaving = active !== shown;
  const [touring, setTouring] = useState(false);
  const [mapReady, setMapReady] = useState(false);
  const [mapInView, setMapInView] = useState(false);
  const detailRef = useRef<HTMLHeadingElement>(null);
  const startRef = useRef<HTMLButtonElement>(null);
  const mapRef = useRef<HTMLDivElement>(null);
  const wasOpenRef = useRef(false);
  const stop = shown === null ? null : STOPS[shown];
  // The tour shows a short caption. The full details are for visitors who choose a stop.
  const open = stop !== null && !touring;

  /** The visitor takes over from the tour. */
  function select(next: number | null) {
    markTourSeen();
    setTouring(false);
    setActive(next);
  }

  useEffect(() => {
    if (active === shown) return;
    const timer = window.setTimeout(() => {
      setShown(active);
      if (active === null) setTouring(false);
    }, SWAP_MS);
    return () => window.clearTimeout(timer);
  }, [active, shown]);

  useEffect(() => {
    if (!mapRef.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => setMapInView(entry.intersectionRatio >= 0.8),
      { threshold: 0.8 }
    );
    observer.observe(mapRef.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!mapReady || !mapInView || touring || active !== null || tourSeen()) return;
    if (!window.matchMedia("(width < 64rem) and (prefers-reduced-motion: no-preference)").matches) return;
    const timer = window.setTimeout(() => {
      markTourSeen();
      setTouring(true);
      setActive(0);
    }, TOUR_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [mapReady, mapInView, touring, active]);

  // The tour waits while the map is scrolled out of view.
  useEffect(() => {
    if (!touring || !mapInView || active === null) return;
    const timer = window.setTimeout(
      () => setActive(active === STOPS.length - 1 ? null : active + 1),
      TOUR_STOP_MS
    );
    return () => window.clearTimeout(timer);
  }, [touring, mapInView, active]);

  useEffect(() => {
    if (touring || active !== shown) return;
    if (shown !== null) {
      wasOpenRef.current = true;
      detailRef.current?.focus({ preventScroll: true });
      // On small screens the map and the details stack below the intro.
      if (window.innerWidth < 1024) mapRef.current?.scrollIntoView({ block: "start" });
      return;
    }
    if (wasOpenRef.current) startRef.current?.focus({ preventScroll: true });
    wasOpenRef.current = false;
  }, [shown, active, touring]);

  useEffect(() => {
    function onShowStop(event: Event) {
      select((event as CustomEvent<number>).detail);
      document.getElementById("hero")?.scrollIntoView();
    }
    window.addEventListener(SHOW_STOP_EVENT, onShowStop);
    return () => window.removeEventListener(SHOW_STOP_EVENT, onShowStop);
  }, []);

  useEffect(() => {
    if (active === null) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setActive(null);
      if (event.key === "ArrowRight") setActive((current) => ((current ?? 0) + 1) % STOPS.length);
      if (event.key === "ArrowLeft") {
        setActive((current) => ((current ?? 0) + STOPS.length - 1) % STOPS.length);
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [active]);

  return (
    <section
      id="hero"
      className="relative isolate flex flex-col overflow-hidden pt-20 lg:h-svh lg:min-h-[640px] lg:justify-center lg:pt-14"
    >
      <div className="pointer-events-none z-10 mx-auto w-full max-w-7xl px-6 lg:px-10">
        <div
          data-leaving={leaving}
          className={cn(
            "hero-intro hero-text pointer-events-auto max-w-xl lg:w-[38%]",
            stop && "lg:hidden"
          )}
        >
          <img
            src={DATA.avatarUrl}
            alt={`${DATA.name}, ${DATA.role}`}
            className="mb-6 size-20 rounded-2xl"
          />
          <h1 className="text-5xl font-semibold leading-[0.95] tracking-tighter sm:text-6xl xl:text-7xl">
            {DATA.name}
          </h1>
          <p className="mt-6 max-w-md text-lg leading-relaxed text-muted-foreground text-pretty">
            I&apos;m a full stack developer in {DATA.location.split(",")[0]}. I build what happens
            after someone clicks: APIs, GenAI platforms and the systems that connect them.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Button
              ref={startRef}
              size="lg"
              className="cursor-pointer px-5"
              onClick={() => select(0)}
            >
              Follow a request
              <ArrowRight className="size-4" aria-hidden />
            </Button>
            <Button asChild size="lg" variant="outline" className="px-5">
              <a href={DATA.resumeUrl} download>
                Download resume
              </a>
            </Button>
          </div>
        </div>
      </div>

      <div ref={mapRef} className="mt-6 scroll-mt-14 lg:absolute lg:inset-0 lg:-z-10 lg:mt-0">
        <SystemMap active={active} onSelect={select} onReady={setMapReady} />
        {/* The space is always kept, so the page below never jumps. */}
        {!open && (
          <div className="flex min-h-28 items-start gap-4 px-6 pt-4 lg:hidden">
            {stop && shown !== null && (
              <>
                <div key={stop.label} data-leaving={leaving} className="hero-text hero-detail flex-1">
                  <p className="leading-snug text-pretty">{stop.step}</p>
                  <p className="mt-1.5 font-semibold text-primary">{stop.proof}</p>
                </div>
                <Button
                  size="icon"
                  variant="ghost"
                  className="-mr-2 -mt-2 size-11 cursor-pointer"
                  aria-label="Stop the tour"
                  onClick={() => setActive(null)}
                >
                  <X className="size-4" aria-hidden />
                </Button>
              </>
            )}
          </div>
        )}
      </div>

      {open && shown !== null && (
        <div className="pointer-events-none z-10 mx-auto w-full max-w-7xl px-6 pb-6 lg:px-10 lg:pb-0">
          <article className="pointer-events-auto max-w-xl lg:w-[38%]">
            <div
              data-leaving={active === null}
              className="hero-text mb-6 flex items-center gap-4 text-sm text-muted-foreground"
            >
              <span className="whitespace-nowrap tabular-nums">
                Stop {(active ?? shown) + 1} of {STOPS.length}
              </span>
              <span
                aria-hidden
                className="h-1 max-w-48 flex-1 overflow-hidden rounded-full bg-border"
              >
                <span
                  className="block size-full origin-left rounded-full bg-primary transition-transform duration-1000 ease-in-out"
                  style={{ transform: `scaleX(${((active ?? shown) + 1) / STOPS.length})` }}
                />
              </span>
              <Button
                size="icon"
                variant="ghost"
                className="ml-auto cursor-pointer"
                aria-label="Back to the whole map"
                onClick={() => setActive(null)}
              >
                <X className="size-4" aria-hidden />
              </Button>
            </div>
            <div key={stop.label} data-leaving={leaving} className="hero-detail hero-text">
              <h2
                ref={detailRef}
                tabIndex={-1}
                className="text-4xl font-semibold leading-none tracking-tighter outline-none sm:text-5xl"
              >
                {stop.label}
              </h2>
              <p className="mt-4 text-lg leading-relaxed text-pretty">{stop.step}</p>
              <p className="mt-6 text-2xl font-semibold tracking-tight text-primary">
                {stop.proof}
              </p>
              <p className="mt-6 text-sm leading-relaxed text-muted-foreground">
                Built with {stop.project.technologies.slice(0, 5).join(", ")}.
              </p>
              {stop.project.links.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
                >
                  {link.label}
                  <ArrowUpRight className="size-4" aria-hidden />
                </a>
              ))}
              <div className="mt-8 flex gap-3">
                <Button
                  size="icon"
                  variant="outline"
                  className="cursor-pointer"
                  aria-label="Previous stop"
                  onClick={() => setActive((shown + STOPS.length - 1) % STOPS.length)}
                >
                  <ArrowLeft className="size-4" aria-hidden />
                </Button>
                <Button
                  size="lg"
                  className="cursor-pointer"
                  onClick={() => setActive(shown === STOPS.length - 1 ? null : shown + 1)}
                >
                  {shown === STOPS.length - 1
                    ? "See the whole map"
                    : `Next: ${STOPS[shown + 1].label}`}
                  <ArrowRight className="size-4" aria-hidden />
                </Button>
              </div>
            </div>
          </article>
        </div>
      )}
    </section>
  );
}
