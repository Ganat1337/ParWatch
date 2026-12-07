// js/chart.js
// Draws the upcoming payments as an SVG line that traces itself.

import { prefersReducedMotion } from "./motion.js";

const SVG_NS = "http://www.w3.org/2000/svg";
const HEIGHT = 292;
const PAD = { top: 36, right: 72, bottom: 56, left: 48 };
const DURATION = "1.7s";
const EASING = "cubic-bezier(0.65, 0, 0.35, 1)";

const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 2,
});
const usdPerMonth = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});
const shortMonth = new Intl.DateTimeFormat("en-US", { month: "short" });
const longMonth = new Intl.DateTimeFormat("en-US", {
  month: "short",
  year: "numeric",
});

function formatMonth(key, formatter = longMonth) {
  const [year, month] = key.split("-").map(Number);
  return formatter.format(new Date(year, month - 1, 1));
}

function el(name, attributes = {}, text) {
  const node = document.createElementNS(SVG_NS, name);
  for (const [key, value] of Object.entries(attributes)) {
    node.setAttribute(key, value);
  }
  if (text !== undefined) node.textContent = text;
  return node;
}

/**
 * Sets up the chart inside `container`. It draws once on first view and
 * re-measures when its width changes.
 * Returns a function that updates the data.
 */
export function createPaymentsChart(container, data) {
  let line = null;
  let visible = false;
  let hasAnimated = false;
  let width = 0;
  let frame = 0;

  function hideLine() {
    if (!line) return;
    const length = line.getTotalLength();
    line.style.transition = "none";
    line.style.strokeDasharray = length;
    line.style.strokeDashoffset = length;
  }

  function showLine() {
    if (!line) return;
    line.style.removeProperty("transition");
    line.style.removeProperty("stroke-dasharray");
    line.style.removeProperty("stroke-dashoffset");
  }

  function animate() {
    cancelAnimationFrame(frame);
    if (!line) return;
    if (prefersReducedMotion()) {
      hasAnimated = true;
      return showLine();
    }

    hasAnimated = true;
    hideLine();
    // Two frames: the browser must paint the hidden state first.
    frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        line.style.transition = `stroke-dashoffset ${DURATION} ${EASING}`;
        line.style.strokeDashoffset = 0;
      });
    });
  }

  function draw() {
    line = null;
    width = Math.round(container.clientWidth);

    const total = data.reduce((sum, p) => sum + p.totalUsd, 0);

    if (data.length === 0 || total === 0) {
      const note = document.createElement("p");
      note.className = "no-data";
      note.textContent =
        "No upcoming payments. Add a subscription to see the next 12 months.";
      container.replaceChildren(note);
      return;
    }

    const plotW = Math.max(width - PAD.left - PAD.right, 50);
    const plotH = HEIGHT - PAD.top - PAD.bottom;
    const dataMax = Math.max(...data.map((p) => p.totalUsd));
    const scaleStep = dataMax > 100 ? 50 : dataMax > 20 ? 10 : 5;
    const max = Math.max(scaleStep, Math.ceil(dataMax / scaleStep) * scaleStep);
    const baseline = PAD.top + plotH;
    const splitIndex = Math.min(2, Math.max(data.length - 2, 0));

    const x = (i) =>
      PAD.left + (i * plotW) / Math.max(data.length - 1, 1);
    const y = (value) => PAD.top + plotH - (value / max) * plotH;
    const pathFor = (start, end) =>
      data
        .slice(start, end + 1)
        .map((point, index) => `${index === 0 ? "M" : "L"}${x(start + index)},${y(point.totalUsd)}`)
        .join(" ");
    const areaFor = (start, end) =>
      `${pathFor(start, end)} L${x(end)},${baseline} L${x(start)},${baseline} Z`;

    const svg = el("svg", {
      viewBox: `0 0 ${width} ${HEIGHT}`,
      width,
      height: HEIGHT,
      role: "img",
      "aria-label": `Upcoming payments in USD. ${data
        .map((p) => `${formatMonth(p.month)}: ${usd.format(p.totalUsd)}`)
        .join(", ")}.`,
    });

    const defs = el("defs");
    const actualGradient = el("linearGradient", {
      id: "actual-area-gradient",
      x1: 0,
      y1: PAD.top,
      x2: 0,
      y2: baseline,
      gradientUnits: "userSpaceOnUse",
    });
    actualGradient.append(
      el("stop", { offset: "0%", "stop-color": "var(--color-accent)", "stop-opacity": "0.25" }),
      el("stop", { offset: "100%", "stop-color": "var(--color-accent)", "stop-opacity": "0" }),
    );

    const projectionGradient = el("linearGradient", {
      id: "projection-fade",
      x1: 0,
      y1: PAD.top,
      x2: 0,
      y2: baseline,
      gradientUnits: "userSpaceOnUse",
    });
    projectionGradient.append(
      el("stop", { offset: "0%", "stop-color": "white", "stop-opacity": "0.55" }),
      el("stop", { offset: "100%", "stop-color": "white", "stop-opacity": "0" }),
    );

    const hatch = el("pattern", {
      id: "projection-hatch",
      width: 8,
      height: 8,
      patternUnits: "userSpaceOnUse",
      patternTransform: "rotate(45)",
    });
    hatch.append(
      el("path", {
        d: "M0 0V8",
        class: "chart-hatch-line",
      }),
    );

    const mask = el("mask", {
      id: "projection-mask",
      x: PAD.left,
      y: PAD.top,
      width: plotW,
      height: plotH,
      maskUnits: "userSpaceOnUse",
    });
    mask.append(
      el("rect", {
        x: PAD.left,
        y: PAD.top,
        width: plotW,
        height: plotH,
        fill: "url(#projection-fade)",
      }),
    );
    defs.append(actualGradient, projectionGradient, hatch, mask);
    svg.append(defs);

    const yLevels = [max, max / 2, 0];
    yLevels.forEach((value) => {
      const position = y(value);
      svg.append(
        el("line", {
          class: "chart-gridline",
          x1: PAD.left,
          x2: width - PAD.right,
          y1: position,
          y2: position,
        }),
        el(
          "text",
          {
            class: "chart-label chart-y-label",
            x: PAD.left - 8,
            y: position + 4,
            "text-anchor": "end",
          },
          value === 0 ? "$0" : `$${Number(value.toFixed(2))}`,
        ),
      );
    });

    // X axis: skip labels when there isn't room. The year is shown on the
    // first label and on January.
    const every = Math.max(1, Math.ceil((data.length * 54) / plotW));
    data.forEach((point, i) => {
      if (i % every !== 0) return;
      const withYear = i === 0 || point.month.endsWith("-01");
      svg.append(
        el(
          "text",
          {
            class: "chart-label",
            x: x(i),
            y: HEIGHT - 8,
            "text-anchor": "middle",
          },
          formatMonth(point.month, withYear ? longMonth : shortMonth),
        ),
      );
    });

    svg.append(
      el("path", {
        class: "chart-area chart-area-actual",
        d: areaFor(0, splitIndex),
        fill: "url(#actual-area-gradient)",
      }),
      el("path", {
        class: "chart-area chart-area-projection",
        d: areaFor(splitIndex, data.length - 1),
        fill: "url(#projection-hatch)",
        mask: "url(#projection-mask)",
      }),
    );

    line = el("path", {
      class: "chart-line chart-line-actual",
      d: pathFor(0, splitIndex),
    });
    const projectionLine = el("path", {
      class: "chart-line chart-line-projection",
      d: pathFor(splitIndex, data.length - 1),
    });
    svg.append(line, projectionLine);

    if (data.length > 1) {
      svg.append(
        el("line", {
          class: "chart-guide",
          x1: PAD.left,
          x2: x(data.length - 1),
          y1: y(data[data.length - 1].totalUsd),
          y2: y(data[data.length - 1].totalUsd),
        }),
        el("line", {
          class: "chart-guide",
          x1: x(data.length - 1),
          x2: x(data.length - 1),
          y1: y(data[data.length - 1].totalUsd),
          y2: baseline,
        }),
      );
    }

    data.forEach((point, i) => {
      const hit = el("circle", {
        class: "chart-hit",
        cx: x(i),
        cy: y(point.totalUsd),
        r: 12,
      });
      hit.append(
        el("title", {}, `${formatMonth(point.month)}: ${usd.format(point.totalUsd)}`),
      );
      svg.append(hit);
    });

    if (data.length > 1) {
      svg.append(
        el("circle", {
          class: "chart-terminal-marker",
          cx: x(splitIndex),
          cy: y(data[splitIndex].totalUsd),
          r: 5,
        }),
        el("circle", {
          class: "chart-end-marker",
          cx: x(data.length - 1),
          cy: y(data[data.length - 1].totalUsd),
          r: 4,
        }),
        el(
          "text",
          {
            class: "chart-end-label",
            x: x(data.length - 1) - 8,
            y: y(data[data.length - 1].totalUsd) - 10,
            "text-anchor": "end",
          },
          `~${usdPerMonth.format(data[data.length - 1].totalUsd)}/mo`,
        ),
      );
    }

    const laterPeak = Math.max(...data.slice(1).map((point) => point.totalUsd), 0);
    if (data[0].totalUsd > 0 && data[0].totalUsd > laterPeak * 1.35) {
      svg.append(
        el(
          "text",
          {
            class: "chart-annotation",
            x: Math.min(x(0) + 8, width - PAD.right - 90),
            y: Math.max(y(data[0].totalUsd) - 12, PAD.top - 8),
          },
          "one-time setup",
        ),
      );
    }

    // The numbers in words, so they're readable without hovering.
    const biggest = data.reduce((a, b) => (b.totalUsd > a.totalUsd ? b : a));
    const summary = document.createElement("p");
    summary.className = "chart-note";
    summary.textContent = `12-month total: ${usd.format(total)}. Highest month: ${formatMonth(biggest.month)} (${usd.format(biggest.totalUsd)}).`;

    container.replaceChildren(svg, summary);
  }

  draw();
  if (line && !prefersReducedMotion()) hideLine();
  else if (line) hasAnimated = true;

  const intersectionObserver = new IntersectionObserver(
    ([entry]) => {
      if (entry.isIntersecting) {
        visible = true;
        if (!hasAnimated && line) animate();
        if (hasAnimated) intersectionObserver.unobserve(container);
      }
    },
    { threshold: 0.2 },
  );
  intersectionObserver.observe(container);

  const observer = new ResizeObserver(() => {
    if (Math.round(container.clientWidth) === width) return;
    draw();
    if (!line) return;
    if (hasAnimated || prefersReducedMotion()) showLine();
    else hideLine();
  });
  observer.observe(container);

  /** Redraws with new data. Returns nothing. */
  return function update(nextData) {
    if (JSON.stringify(nextData) === JSON.stringify(data)) return;
    data = nextData;
    cancelAnimationFrame(frame);
    draw();
    if (!line) return;
    if (visible && !hasAnimated) {
      animate();
      intersectionObserver.unobserve(container);
    }
    else if (hasAnimated || prefersReducedMotion()) showLine();
    else if (!prefersReducedMotion()) hideLine();
  };
}
