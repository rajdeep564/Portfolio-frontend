"use client";

import { useEffect, useRef, useState } from "react";
import { useTheme } from "next-themes";
import { STOPS } from "@/components/system-map/stops";
import { cn } from "@/lib/utils";

type SceneHandle = ReturnType<typeof import("@/components/system-map/scene").createScene>;

export default function SystemMap({
  active,
  onSelect,
  onReady,
}: {
  active: number | null;
  onSelect: (stop: number) => void;
  onReady: (ready: boolean) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const labelRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const sceneRef = useRef<SceneHandle | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "unavailable">("loading");
  const { resolvedTheme } = useTheme();
  const dark = resolvedTheme === "dark";
  const startDarkRef = useRef(dark);

  useEffect(() => {
    let cancelled = false;
    // The 3D code loads after the page text, in its own file.
    import("@/components/system-map/scene")
      .then(({ createScene }) => {
        if (cancelled || !canvasRef.current) return;
        sceneRef.current = createScene(canvasRef.current, {
          dark: startDarkRef.current,
          still: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
          onMove: (points) =>
            points.forEach(({ x, y, height, overText }, i) => {
              const label = labelRefs.current[i];
              if (!label) return;
              label.style.transform = `translate(${x}px, ${y}px) translate(-50%, -2rem)`;
              label.style.height = `${height + 40}px`;
              // A tag gliding in with the camera stays hidden until it clears the text column.
              label.style.opacity = overText ? "0" : "1";
            }),
        });
        // The first frame is the slow one. The fade starts once it is done, so it stays smooth.
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            if (!cancelled) setStatus("ready");
          });
        });
      })
      .catch(() => {
        if (!cancelled) setStatus("unavailable");
      });
    return () => {
      cancelled = true;
      sceneRef.current?.destroy();
      sceneRef.current = null;
    };
  }, []);

  useEffect(() => {
    startDarkRef.current = dark;
    sceneRef.current?.setDark(dark);
  }, [dark, status]);

  useEffect(() => onReady(status === "ready"), [status, onReady]);

  useEffect(() => {
    if (status === "ready") sceneRef.current?.focusStop(active);
  }, [active, status]);

  if (status === "unavailable") return null;

  return (
    <div
      className={cn(
        "relative aspect-square w-full overflow-hidden transition-opacity duration-1000 ease-out sm:aspect-4/3 lg:absolute lg:inset-0 lg:aspect-auto",
        status === "ready" ? "opacity-100" : "opacity-0"
      )}
    >
      <canvas ref={canvasRef} className="absolute inset-0" aria-hidden />
      <div
        aria-hidden
        className={cn(
          "absolute inset-y-0 left-0 map-text-fade hidden transition-opacity duration-700 lg:block",
          active === null ? "opacity-0" : "opacity-100"
        )}
      />
      <ol aria-label="Projects on the map">
        {STOPS.map((stop, i) => (
          <li key={stop.label}>
            <button
              ref={(element) => {
                labelRefs.current[i] = element;
              }}
              type="button"
              aria-pressed={active === i}
              onClick={() => onSelect(i)}
              onPointerEnter={(event) => {
                if (event.pointerType === "mouse") sceneRef.current?.hoverStop(i);
              }}
              onPointerLeave={() => sceneRef.current?.hoverStop(null)}
              onFocus={() => sceneRef.current?.hoverStop(i)}
              onBlur={() => sceneRef.current?.hoverStop(null)}
              className="group absolute left-0 top-0 flex min-w-14 cursor-pointer items-start justify-center rounded-md text-xs font-medium transition-[opacity,visibility] duration-300 sm:min-w-20 sm:text-sm focus-visible:outline-2 focus-visible:outline-ring data-[away=true]:invisible [&[data-away=true]>span]:opacity-0"
              data-away={active !== null && active !== i}
            >
              <span
                className={cn(
                  "whitespace-nowrap rounded-md px-1.5 py-0.5 transition-[color,background-color,opacity,translate] duration-300 group-hover:-translate-y-1 group-hover:bg-foreground group-hover:text-background",
                  active === i ? "bg-foreground text-background" : "bg-background/80 text-foreground"
                )}
              >
                {stop.label}
              </span>
              {i === 0 && <span data-mochi-nap className="absolute top-10 size-px" />}
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}
