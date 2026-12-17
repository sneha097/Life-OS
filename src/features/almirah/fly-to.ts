import type { Place } from "@/core/memory/place";

/**
 * Sends a paper copy of the message from the desk to where it's kept, so people
 * can see where their things go.
 */
export function flyTo(place: Place, words: string, from: HTMLElement | null) {
  const target = document.querySelector<HTMLElement>(`[data-place="${place}"]`);
  const prefersStill = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!target || !from || prefersStill) return;

  const start = from.getBoundingClientRect();
  const end = target.getBoundingClientRect();

  const paper = document.createElement("div");
  paper.textContent = words;
  paper.ariaHidden = "true";
  paper.className =
    "pointer-events-none fixed z-50 line-clamp-3 w-56 bg-paper px-4 py-3 font-hand text-lg leading-snug text-ink shadow-lg";
  paper.style.left = `${start.left + 24}px`;
  paper.style.top = `${start.top}px`;
  document.body.append(paper);

  const x = end.left + end.width / 2 - (start.left + 24 + 112);
  const y = Math.min(end.top + end.height / 2, innerHeight - 40) - start.top;
  paper
    .animate(
      [
        { transform: "none", offset: 0 },
        { transform: "translateY(-18px) rotate(-3deg)", offset: 0.25 },
        {
          transform: `translate(${x}px, ${y}px) rotate(8deg) scale(0.35)`,
          opacity: 0.9,
          offset: 1,
        },
      ],
      { duration: 750, easing: "cubic-bezier(0.5, 0, 0.3, 1)" },
    )
    .finished.then(() => {
      paper.remove();
      target.animate(
        [
          { transform: "none" },
          { transform: "translateY(5px) scale(1.015)" },
          { transform: "none" },
        ],
        { duration: 280, easing: "ease-out" },
      );
    });
}
