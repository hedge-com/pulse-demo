import { money, percent } from "./format.js";
const DUR = 900, STAGGER = 80;
const fmt = { money: (v) => money(v), percent: (v) => percent(v), percent0: (v) => percent(v, { digits: 0 }), int: (v) => Math.round(v).toLocaleString("ru-RU") };
const ease = (p) => 1 - Math.pow(1 - p, 3);
export function initMotion(root = document) {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches || new URLSearchParams(location.search).has("still");
  const hidden = document.documentElement.classList.contains("hide-sums");
  root.querySelectorAll("[data-reveal]").forEach((el, i) => {
    if (still) return;
    el.style.animationDelay = `${i * STAGGER}ms`;
    el.classList.add("dc-reveal");
  });
  root.querySelectorAll("[data-count]").forEach((el) => {
    const to = +el.dataset.count, f = fmt[el.dataset.format || "int"];
    if (still || hidden && el.hasAttribute("data-money")) {
      el.innerHTML = f(to);
      return;
    }
    const t0 = performance.now();
    const step = (now) => {
      const p = Math.min(1, (now - t0) / DUR);
      el.innerHTML = f(p < 1 ? to * ease(p) : to);
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}
