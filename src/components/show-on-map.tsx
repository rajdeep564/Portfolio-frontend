"use client";

export const SHOW_STOP_EVENT = "show-stop";

export default function ShowOnMap({ stop, label }: { stop: number; label: string }) {
  return (
    <button
      type="button"
      aria-label={`Show ${label} on the map`}
      onClick={() => window.dispatchEvent(new CustomEvent<number>(SHOW_STOP_EVENT, { detail: stop }))}
      className="cursor-pointer text-sm font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
    >
      Show on map
    </button>
  );
}
