// js/motion.js
// Visual-only behaviour: hero intro, scroll reveal, and pointer glow.
// Everything here is skipped when the user asks for reduced motion.

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

export function prefersReducedMotion() {
  return reducedMotion.matches;
}

/**
 * Returns a function that reveals the headline once, keeping a single
 * accessible text node while the visual words animate independently.
 */
export function createHeroIntro(heading) {
  const text = heading.textContent.trim();
  let started = false;

  reducedMotion.addEventListener("change", () => {
    if (reducedMotion.matches) {
      started = true;
      heading.textContent = text;
      heading.classList.remove("is-pending");
    }
  });

  return function start() {
    if (started) return;
    started = true;
    if (reducedMotion.matches) {
      heading.textContent = text;
      heading.classList.remove("is-pending");
      return;
    }

    const visual = document.createElement("span");
    visual.setAttribute("aria-hidden", "true");

    text.split(" ").forEach((word, index) => {
      if (index > 0) visual.append(" ");
      const wordEl = document.createElement("span");
      wordEl.className = "word word-entrance";
      wordEl.style.setProperty("--word-delay", `${index * 70}ms`);
      wordEl.textContent = word;
      visual.append(wordEl);
    });

    const spoken = document.createElement("span");
    spoken.className = "visually-hidden";
    spoken.textContent = text;
    heading.replaceChildren(spoken, visual);
    heading.classList.remove("is-pending");
    heading.closest(".hero-top")?.classList.add("is-intro-started");
  };
}

/** Fade sections up the first time they scroll into view. */
export function setupScrollReveal(elements) {
  if (reducedMotion.matches || !("IntersectionObserver" in window)) return;

  let countUpStarted = false;
  const total = document.getElementById("total-egp");
  let countObserver = null;

  function countTotalUp() {
    if (countUpStarted || !total) return;
    const amount = total.querySelector(".amount");
    if (!amount) {
      if (!countObserver) {
        countObserver = new MutationObserver(() => {
          if (!total.querySelector(".amount")) return;
          countObserver.disconnect();
          countTotalUp();
        });
        countObserver.observe(total, { childList: true, subtree: true });
      }
      return;
    }

    const finalText = amount.textContent;
    const finalValue = Number(finalText.replace(/,/g, ""));
    if (!Number.isFinite(finalValue)) return;

    countUpStarted = true;
    const formatter = new Intl.NumberFormat("en-US", {
      maximumFractionDigits: 0,
    });
    const startedAt = performance.now();
    const duration = 1000;

    function tick(now) {
      if (!amount.isConnected || !total.contains(amount)) return;
      const progress = Math.min((now - startedAt) / duration, 1);
      const eased = 1 - (1 - progress) ** 3;
      amount.textContent =
        progress === 1 ? finalText : formatter.format(finalValue * eased);
      if (progress < 1) requestAnimationFrame(tick);
    }

    amount.textContent = "0";
    requestAnimationFrame(tick);
  }

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add("in");
        if (entry.target.id === "summary") countTotalUp();
        observer.unobserve(entry.target);
      }
    },
    { threshold: 0.2 },
  );

  for (const [index, element] of elements.entries()) {
    element.classList.add("reveal");
    element.style.setProperty("--reveal-delay", `${index * 70}ms`);
    observer.observe(element);
  }
}

/** A soft glow that follows the mouse over the hero (desktop only). */
export function setupParallax(area) {
  const hasMouse = window.matchMedia("(hover: hover) and (pointer: fine)");
  const illustration = area.querySelector(".hero-visual");
  let scrollFrame = 0;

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

  window.addEventListener(
    "scroll",
    () => {
      if (reducedMotion.matches || !illustration || scrollFrame) return;
      scrollFrame = requestAnimationFrame(() => {
        illustration.style.setProperty(
          "--hero-scroll-y",
          `${window.scrollY * -0.06}px`,
        );
        scrollFrame = 0;
      });
    },
    { passive: true },
  );
}

export function setupStickyHeader(header) {
  function update() {
    header.classList.toggle("is-scrolled", window.scrollY > 24);
  }

  update();
  window.addEventListener("scroll", update, { passive: true });
}
