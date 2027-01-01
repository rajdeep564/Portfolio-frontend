"use client";

import { useEffect } from "react";
import Lenis from "lenis";
import { setSmoothScroll } from "@/lib/smooth-scroll";

/** Smooths the mouse wheel and menu links. Touch scrolling stays native. Lenis respects reduced motion. */
export default function SmoothScroll() {
  useEffect(() => {
    const lenis = new Lenis({ autoRaf: true });
    setSmoothScroll(lenis);

    // Lenis's own link handling lets the browser jump first, which flashes. Keyboard visitors keep
    // the browser's jump, because it also moves their focus.
    function onClick(event: MouseEvent) {
      const isPlainClick = event.detail > 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey;
      if (!isPlainClick || !(event.target instanceof Element)) return;
      const hash = event.target.closest('a[href^="#"]')?.getAttribute("href");
      const target = hash && document.getElementById(hash.slice(1));
      if (!target) return;
      event.preventDefault();
      if (hash !== window.location.hash) window.history.pushState(null, "", hash);
      lenis.scrollTo(target);
    }
    document.addEventListener("click", onClick);

    return () => {
      document.removeEventListener("click", onClick);
      setSmoothScroll(null);
      lenis.destroy();
    };
  }, []);

  return null;
}
