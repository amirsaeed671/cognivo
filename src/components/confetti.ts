import confetti from "canvas-confetti";

/** A short celebratory burst from the top of the screen. */
export function fireConfetti(count = 90) {
  if (typeof window === "undefined") return;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  confetti({
    particleCount: count,
    spread: 80,
    startVelocity: 45,
    origin: { x: 0.5, y: 0 },
    angle: 270,
    colors: ["#6C5CE7", "#FFB100", "#2ECC71", "#FF5C5C", "#A99BFF"],
    disableForReducedMotion: true,
  });
}
