// js/chart.js
// Draws the upcoming payments as an SVG line that traces itself.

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
 * Sets up the chart inside `container`. It draws itself again every time
 * it comes back into view, and re-measures when its width changes.
 * Returns a function that updates the data.
 */
export function createPaymentsChart(container, data) {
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

    const total = data.reduce((sum, p) => sum + p.totalUsd, 0);

    if (total === 0) {
      const note = document.createElement("p");
      note.className = "no-data";
      note.textContent =
        "No upcoming payments. Add a subscription to see the next 12 months.";
      container.replaceChildren(note);
      return;
    }

    const plotW = Math.max(width - PAD.left - PAD.right, 50);
    const plotH = HEIGHT - PAD.top - PAD.bottom;
    const max = Math.ceil(Math.max(...data.map((p) => p.totalUsd)) * 1.15);

    const x = (i) => PAD.left + (i * plotW) / (data.length - 1);
    const y = (value) => PAD.top + plotH - (value / max) * plotH;

    const svg = el("svg", {
      viewBox: `0 0 ${width} ${HEIGHT}`,
      width,
      height: HEIGHT,
      role: "img",
      "aria-label": `Upcoming payments in USD. ${data
        .map((p) => `${formatMonth(p.month)}: ${usd.format(p.totalUsd)}`)
        .join(", ")}.`,
    });

    // Y axis: only the top of the scale and zero
    svg.append(
      el("text", { class: "chart-label", x: 4, y: 14 }, `$${max}`),
      el("text", { class: "chart-label", x: 4, y: HEIGHT - 30 }, "$0"),
    );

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

    const points = data.map((p, i) => `${x(i)},${y(p.totalUsd)}`);
    line = el("polyline", { class: "chart-line", points: points.join(" ") });
    svg.append(
      el("path", {
        class: "chart-area",
        d: `M${x(0)},${y(0)} L${points.join(" ")} L${x(data.length - 1)},${y(0)} Z`,
      }),
      line,
    );

    data.forEach((point, i) => {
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

    // The numbers in words, so they're readable without hovering.
    const biggest = data.reduce((a, b) => (b.totalUsd > a.totalUsd ? b : a));
    const summary = document.createElement("p");
    summary.className = "chart-note";
    summary.textContent = `12-month total: ${usd.format(total)}. Highest month: ${formatMonth(biggest.month)} (${usd.format(biggest.totalUsd)}).`;

    container.replaceChildren(svg, summary);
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
  return function update(nextData) {
    if (JSON.stringify(nextData) === JSON.stringify(data)) return;
    data = nextData;
    cancelAnimationFrame(frame);
    draw();
    if (!line) return;
    if (visible) animate();
    else if (!prefersReducedMotion()) hideLine();
  };
}
