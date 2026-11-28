// js/motion.js
// Visual-only behaviour: typewriter, scroll reveal, pointer glow.
// Everything here is skipped when the user asks for reduced motion.

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

export function prefersReducedMotion() {
  return reducedMotion.matches;
}

const TYPE_DELAY_MS = 45;

/**
 * Returns a function that types the headline once.
 * All letters are in the page from the start (just invisible), so the
 * layout never jumps, and screen readers get the whole sentence.
 */
export function createTypewriter(heading) {
  const text = heading.textContent.trim();
  let timer = 0;
  let started = false;

  function finish() {
    clearTimeout(timer);
    heading.textContent = text;
    heading.classList.remove("is-pending");
  }

  reducedMotion.addEventListener("change", () => {
    if (reducedMotion.matches) {
      started = true;
      finish();
    }
  });

  return function start() {
    if (started) return;
    started = true;
    if (reducedMotion.matches) return finish();

    const visual = document.createElement("span");
    visual.setAttribute("aria-hidden", "true");
    const chars = [];

    // Group letters by word so lines only break between words.
    text.split(" ").forEach((word, index) => {
      if (index > 0) visual.append(" ");
      const wordEl = document.createElement("span");
      wordEl.className = "word";
      for (const char of word) {
        const charEl = document.createElement("span");
        charEl.className = "char";
        charEl.textContent = char;
        wordEl.append(charEl);
        chars.push(charEl);
      }
      visual.append(wordEl);
    });

    const spoken = document.createElement("span");
    spoken.className = "visually-hidden";
    spoken.textContent = text;
    heading.replaceChildren(spoken, visual);
    heading.classList.remove("is-pending");

    let i = 0;
    (function typeNext() {
      chars[i - 1]?.classList.remove("has-caret");
      chars[i].classList.add("is-typed", "has-caret");
      i += 1;
      if (i < chars.length) timer = setTimeout(typeNext, TYPE_DELAY_MS);
    })();
  };
}

/** Fade sections up the first time they scroll into view. */
export function setupScrollReveal(elements) {
  if (reducedMotion.matches || !("IntersectionObserver" in window)) return;

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add("is-revealed");
        observer.unobserve(entry.target);
      }
    },
    { threshold: 0.08 },
  );

  for (const element of elements) {
    element.classList.add("reveal"); // added by JS: without JS nothing is hidden
    observer.observe(element);
  }
}

/** A soft glow that follows the mouse over the hero (desktop only). */
export function setupParallax(area) {
  const hasMouse = window.matchMedia("(hover: hover) and (pointer: fine)");

  area.addEventListener("pointermove", (event) => {
    if (reducedMotion.matches || !hasMouse.matches) return;
    const box = area.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width - 0.5;
    const y = (event.clientY - box.top) / box.height - 0.5;
    area.style.setProperty("--pointer-x", x.toFixed(3));
    area.style.setProperty("--pointer-y", y.toFixed(3));
  });

  area.addEventListener("pointerleave", () => {
    area.style.removeProperty("--pointer-x");
    area.style.removeProperty("--pointer-y");
  });
}
