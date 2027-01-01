import type Lenis from "lenis";

let lenis: Lenis | null = null;

export function setSmoothScroll(instance: Lenis | null) {
  lenis = instance;
}

/** Glides to an element. Before the smooth scrolling has loaded, it jumps there. */
export function scrollToElement(element: HTMLElement | null) {
  if (!element) return;
  if (lenis) lenis.scrollTo(element);
  else element.scrollIntoView();
}
