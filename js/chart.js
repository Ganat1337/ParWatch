// js/chart.js
// Draws the spending history as an SVG line that traces itself.

import { prefersReducedMotion } from "./motion.js";

const SVG_NS = "http://www.w3.org/2000/svg";
const HEIGHT = 280;
const PAD = { top: 34, right: 28, bottom: 54, left: 28 };
const DURATION = "1.7s";
const EASING = "cubic-bezier(0.65, 0, 0.35, 1)";

const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 2,
});
const monthLabel = new Intl.DateTimeFormat("en-US", {
  month: "short",
  year: "2-digit",
});

function formatMonth(key) {
  const [year, month] = key.split("-").map(Number);
  return monthLabel.format(new Date(year, month - 1, 1));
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
 * Sets up the chart inside `container`. It draws itself again every time
 * it comes back into view, and re-measures when its width changes.
 * Returns a function that updates the data.
 */
export function createHistoryChart(container, history) {
  let line = null;
  let visible = false;
  let width = 0;
  let frame = 0;

  function hideLine() {
    const length = line.getTotalLength();
    line.style.transition = "none";
    line.style.strokeDasharray = length;
    line.style.strokeDashoffset = length;
  }

  function showLine() {
    line.style.transition = "none";
    line.style.strokeDasharray = "none";
    line.style.strokeDashoffset = 0;
  }

  function animate() {
    cancelAnimationFrame(frame);
    if (!line) return;
    if (prefersReducedMotion()) return showLine();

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

    if (history.length === 0) {
      const note = document.createElement("p");
      note.className = "no-data";
      note.textContent =
        "No history yet. Add a subscription to start this month's total.";
      container.replaceChildren(note);
      return;
    }

    const plotW = Math.max(width - PAD.left - PAD.right, 50);
    const plotH = HEIGHT - PAD.top - PAD.bottom;
    const max =
      Math.ceil(Math.max(...history.map((p) => p.totalUsd)) * 1.15) || 1;

    const x = (i) =>
      PAD.left +
      (history.length === 1 ? plotW / 2 : (i * plotW) / (history.length - 1));
    const y = (value) => PAD.top + plotH - (value / max) * plotH;

    const svg = el("svg", {
      viewBox: `0 0 ${width} ${HEIGHT}`,
      width,
      height: HEIGHT,
      role: "img",
      "aria-label": `Monthly spending in USD. ${history
        .map((p) => `${formatMonth(p.month)}: ${usd.format(p.totalUsd)}`)
        .join(", ")}.`,
    });

    // Y axis: only the top of the scale and zero
    svg.append(
      el("text", { class: "chart-label", x: 4, y: 14 }, `$${max}`),
      el("text", { class: "chart-label", x: 4, y: HEIGHT - 30 }, "$0"),
    );

    // X axis: skip labels when there isn't room (the newest is always shown)
    const every = Math.max(1, Math.ceil((history.length * 54) / plotW));
    history.forEach((point, i) => {
      if ((history.length - 1 - i) % every !== 0) return;
      svg.append(
        el(
          "text",
          {
            class: "chart-label",
            x: x(i),
            y: HEIGHT - 8,
            "text-anchor": "middle",
          },
          formatMonth(point.month),
        ),
      );
    });

    if (history.length > 1) {
      const points = history.map((p, i) => `${x(i)},${y(p.totalUsd)}`);
      svg.append(
        el("path", {
          class: "chart-area",
          d: `M${x(0)},${y(0)} L${points.join(" ")} L${x(history.length - 1)},${y(0)} Z`,
        }),
      );
      line = el("polyline", {
        class: "chart-line",
        points: points.join(" "),
      });
      svg.append(line);
    }

    // One month can't make a line, so show it as a bar with its value.
    const single = history.length === 1;
    if (single) {
      const [point] = history;
      const barWidth = Math.min(96, plotW / 2);
      svg.append(
        el("line", {
          class: "chart-baseline",
          x1: PAD.left,
          x2: PAD.left + plotW,
          y1: y(0),
          y2: y(0),
        }),
        el("rect", {
          class: "chart-bar",
          x: x(0) - barWidth / 2,
          y: y(point.totalUsd),
          width: barWidth,
          height: y(0) - y(point.totalUsd),
          rx: 4,
        }),
        el(
          "text",
          {
            class: "chart-value",
            x: x(0),
            y: y(point.totalUsd) - 10,
            "text-anchor": "middle",
          },
          usd.format(point.totalUsd),
        ),
      );
    }

    (single ? [] : history).forEach((point, i) => {
      const dot = el("circle", {
        class: "chart-dot",
        cx: x(i),
        cy: y(point.totalUsd),
        r: 4,
      });
      dot.append(
        el("title", {}, `${formatMonth(point.month)}: ${usd.format(point.totalUsd)}`),
      );
      svg.append(dot);
    });

    container.replaceChildren(svg);

    if (history.length === 1) {
      const note = document.createElement("p");
      note.className = "chart-note";
      note.textContent =
        "This is your first saved month. It turns into a line once a second month is saved: open ParWatch next month.";
      container.append(note);
    }
  }

  draw();
  if (line && !prefersReducedMotion()) hideLine();

  new IntersectionObserver(
    ([entry]) => {
      if (entry.isIntersecting && !visible) {
        visible = true;
        animate();
      } else if (!entry.isIntersecting) {
        visible = false;
        cancelAnimationFrame(frame);
        if (line && !prefersReducedMotion()) hideLine(); // ready to replay
      }
    },
    { threshold: 0.35 },
  ).observe(container);

  const observer = new ResizeObserver(() => {
    if (Math.round(container.clientWidth) === width) return;
    draw();
    if (!line) return;
    if (visible || prefersReducedMotion()) showLine();
    else hideLine();
  });
  observer.observe(container);

  /** Redraws with new data. Returns nothing. */
  return function update(nextHistory) {
    if (JSON.stringify(nextHistory) === JSON.stringify(history)) return;
    history = nextHistory;
    cancelAnimationFrame(frame);
    draw();
    if (!line) return;
    if (visible) animate();
    else if (!prefersReducedMotion()) hideLine();
  };
}
