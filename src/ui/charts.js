const clamp = (x, min, max) => Math.min(max, Math.max(min, x));
const number = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 2 });
const dateFmt = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "short", timeZone: "Europe/Moscow" });
const timeFmt = new Intl.DateTimeFormat("ru-RU", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Moscow" });
const label = (v, short = false) => typeof v === "number" ? (short ? "" : dateFmt.format(v) + " · ") + timeFmt.format(v) : /^\d{4}-\d\d-\d\d$/.test(v) ? dateFmt.format(new Date(v)) + (short ? "" : " " + v.slice(0, 4)) : v;
const percent = (n) => 100 * n + "%";
export function zoomRange(total, count, focus, fraction = 0.5) {
  const size = clamp(Math.round(count), Math.min(2, total), total);
  const start = clamp(Math.round(focus - fraction * (size - 1)), 0, total - size);
  return [start, start + size - 1];
}
export function lineChart(labels, series, options = {}) {
  if (!labels.length) return '<div class="empty">Нет наблюдений</div>';
  const data = JSON.stringify({ labels, series, ...options }).replaceAll("&", "&amp;").replaceAll("'", "&#39;").replaceAll("<", "&lt;");
  return `<pulse-line data-model='${data}'></pulse-line>`;
}
export function mini(rows, key, name, options = {}) {
  return lineChart(rows.map((r) => r.день ?? r.д ?? r.когда), [{ name, values: rows.map((r) => r[key]) }], { mini: true, ...options });
}
function drawLine(plot, model) {
  const { labels, series, mini: mini2, profile } = model;
  const axis = document.createElement("div");
  axis.className = "plot-axis";
  if (!mini2) plot.after(axis);
  const height = mini2 ? 32 : profile ? 98 : 150;
  const pad = mini2 ? 4 : 9;
  const colors = ["var(--accent)", "var(--fg-subtle)"];
  return (lo, hi) => {
    const ids = Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
    const t = labels[lo], timed = typeof t === "number";
    const x = (i) => hi === lo ? 0.5 : timed ? (labels[i] - t) / (labels[hi] - t || 1) : (i - lo) / (hi - lo);
    const points = ids.map((i) => ({ x: x(i), ys: [], text: [label(labels[i])] }));
    let paths = "";
    series.forEach(({ name, values, unit = "", other, otherUnit }, k) => {
      const vs = values.slice(lo, hi + 1).filter(Number.isFinite);
      const normal = k === 0 && Number.isFinite(model.normal) ? model.normal : null;
      const bounds = normal == null ? vs : [...vs, normal];
      const min = Math.min(...bounds), max = Math.max(...bounds);
      if (normal != null && vs.length) {
        const y = min === max ? height / 2 : pad + (max - normal) / (max - min) * (height - 2 * pad);
        paths += '<path d="M0 ' + y + 'H600" stroke="var(--fg-muted)" stroke-dasharray="5 5"/>';
      }
      const color = colors[k % colors.length];
      const segments = [];
      let prev;
      ids.forEach((i, j) => {
        const v = values[i], p = points[j], ok = Number.isFinite(v);
        p.text.push(name + "  " + (ok ? number.format(v) + (unit ? " " + unit : "") : "—"));
        if (Number.isFinite(other?.[i])) p.text.push(number.format(other[i]) + " " + otherUnit);
        if (!ok) {
          prev = null;
          return;
        }
        const y = min === max ? height / 2 : pad + (max - v) / (max - min) * (height - 2 * pad);
        p.ys.push({ y: y / height, color });
        const a = (p.x * 600).toFixed(2), b = y.toFixed(2);
        if (!prev || timed && labels[i] - labels[i - 1] > 3e5) segments.push("M" + a + " " + b);
        else if (profile) {
          const mid = (prev.x + p.x) * 300;
          segments[segments.length - 1] += " C" + mid + " " + prev.y + " " + mid + " " + b + " " + a + " " + b;
        } else segments[segments.length - 1] += " L" + a + " " + b;
        prev = { x: p.x, y: b };
      });
      if (!vs.length) return;
      if (min < 0 && max > 0) {
        const zero = pad + max / (max - min) * (height - 2 * pad);
        paths += '<path d="M0 ' + zero + 'H600" stroke="var(--fg-subtle)" stroke-dasharray="4 4"/>';
      }
      if ((profile || model.fill) && vs.length === ids.length) paths += '<path d="' + segments[0] + " L600 " + height + ' H0 Z" fill="' + color + '" opacity=".09"/>';
      paths += '<path d="' + segments.join(" ") + '" stroke="' + color + '" stroke-width="' + (mini2 ? 1.6 : 2.2) + '" vector-effect="non-scaling-stroke"/>';
      for (const seg of segments) if (!seg.includes(" L") && !seg.includes(" C")) {
        const [cx, cy] = seg.slice(1).split(" ");
        paths += '<circle cx="' + cx + '" cy="' + cy + '" r="3" fill="' + color + '"/>';
      }
      if (profile && prev) paths += '<circle cx="' + prev.x * 600 + '" cy="' + prev.y + '" r="3" fill="' + color + '"/>';
    });
    plot.innerHTML = paths ? `<svg viewBox="0 0 600 ${height}" preserveAspectRatio="none" fill="none" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${paths}</svg>` : "Нет наблюдений";
    if (!mini2) {
      const count = Math.min(ids.length, profile ? 4 : 3);
      const ticks = Array.from({ length: count }, (_, i) => label(labels[lo + Math.round(i * (hi - lo) / (count - 1 || 1))], true));
      if (timed && count === 3) {
        const vs = series[0].values.slice(lo, hi + 1).filter(Number.isFinite);
        ticks[1] = vs.length ? "мин " + Math.min(...vs) + " · макс " + Math.max(...vs) : "";
      }
      axis.replaceChildren(...ticks.map((text) => Object.assign(document.createElement("span"), { textContent: text })));
    }
    return points;
  };
}
let active;
function dismiss() {
  active?.();
}
function interactive(plot, total, render, { money, mini: mini2, vertical = false } = {}) {
  plot.classList.add("plot");
  plot.tabIndex = 0;
  plot.setAttribute("role", "group");
  plot.setAttribute("aria-label", "График. Стрелки для выбора точки, плюс и минус для масштаба");
  const tools = document.createElement("div");
  tools.className = "plot-controls";
  const names = [["prev", "‹", "Назад"], ["out", "−", "Уменьшить"], ["reset", "1×", "Весь период"], ["in", "+", "Увеличить"], ["next", "›", "Вперёд"]];
  tools.innerHTML = names.map(([id, text, title]) => `<button type="button" data-zoom="${id}" aria-label="${title}" title="${title}">${text}</button>`).join("");
  if (!mini2 && total > 2) plot.before(tools);
  const [back, minus, reset, plus, forward] = tools.children;
  let lo = 0, hi = total - 1, index = null, points, pinch, start, dragged = false;
  const guide = document.createElement("span");
  guide.className = "plot-guide";
  const tip = document.createElement("div");
  tip.className = "plot-tip";
  tip.setAttribute("role", "status");
  function clear() {
    tip.remove();
    guide.remove();
    plot.classList.remove("inspecting");
    if (active === clear) active = null;
  }
  function draw(range) {
    clear();
    [lo, hi] = range;
    points = render(lo, hi);
    plot.dataset.range = lo + "-" + hi;
    index = index == null ? null : clamp(index, lo, hi);
    back.hidden = forward.hidden = hi - lo + 1 === total;
    back.disabled = lo === 0;
    forward.disabled = hi === total - 1;
    minus.disabled = reset.disabled = hi - lo + 1 === total;
    plus.disabled = hi - lo < 2;
    reset.textContent = number.format(Math.round(total / (hi - lo + 1) * 10) / 10) + "×";
  }
  function show(i) {
    if (active === clear && index === i) return;
    if (active !== clear) dismiss();
    active = clear;
    index = clamp(i, lo, hi);
    const p = points[index - lo];
    if (p.measure) Object.assign(p, p.measure());
    plot.classList.add("inspecting");
    guide.style.left = percent(p.x);
    guide.replaceChildren(...p.ys.map(({ y: y2, color }) => {
      const marker = document.createElement("i");
      marker.style.top = percent(y2);
      marker.style.color = color;
      return marker;
    }));
    plot.append(guide);
    const masked = money && document.documentElement.classList.contains("hide-sums");
    tip.textContent = masked ? p.text[0] + " · Сумма скрыта" : p.text.join("\n");
    tip.classList.toggle("money-tip", Boolean(money && !masked));
    (plot.closest("dialog") || document.body).append(tip);
    const rect = plot.getBoundingClientRect();
    const x = rect.left + rect.width * p.x;
    guide.style.setProperty("--guide-y", percent(p.ys[0]?.y ?? 0.5));
    guide.style.setProperty("--guide-x", -rect.width * p.x + "px");
    guide.style.setProperty("--guide-w", rect.width + "px");
    const y = rect.top + (p.ys[0]?.y ?? 0.5) * rect.height;
    tip.style.left = clamp(x - tip.offsetWidth / 2, 8, innerWidth - tip.offsetWidth - 8) + "px";
    tip.style.top = clamp(y - tip.offsetHeight - 25 < 8 ? y + 26 : y - tip.offsetHeight - 25, 8, innerHeight - tip.offsetHeight - 8) + "px";
  }
  function nearest(x, y) {
    const r = plot.getBoundingClientRect();
    const f = vertical ? (y - r.top) / r.height : (x - r.left) / r.width;
    let best = 0;
    const value = (p) => vertical ? p.ys[0].y : p.x;
    for (let j = 1; j < points.length; j++) {
      if (Math.abs(value(points[j]) - f) < Math.abs(value(points[best]) - f)) best = j;
    }
    return lo + best;
  }
  function action(id) {
    const n = hi - lo + 1, step = Math.max(1, Math.floor(n / 2));
    if (id === "reset") {
      index = null;
      draw([0, total - 1]);
      return;
    }
    if (id === "prev" || id === "next") {
      index = null;
      draw(zoomRange(total, n, lo + (id === "prev" ? -step : step), 0));
    } else draw(zoomRange(total, id === "in" ? Math.ceil(n / 2) : n * 2, index ?? (lo + hi) / 2));
  }
  tools.onclick = (e) => {
    const b = e.target.closest("button");
    if (b) {
      e.preventDefault();
      e.stopPropagation();
      action(b.dataset.zoom);
    }
  };
  plot.addEventListener("keydown", (e) => {
    if (mini2 && e.key === "Enter") {
      e.preventDefault();
      plot.click();
      return;
    }
    if (e.key === "Escape") return clear();
    if (e.key.startsWith("Arrow")) show(index == null ? lo : index + (["ArrowLeft", "ArrowUp"].includes(e.key) ? -1 : 1));
    else if (["+", "=", "-", "0"].includes(e.key)) action(e.key === "0" ? "reset" : e.key === "-" ? "out" : "in");
    else return;
    e.preventDefault();
  });
  plot.addEventListener("wheel", (e) => {
    if (!e.ctrlKey && !e.metaKey && !e.shiftKey) return;
    e.preventDefault();
    const i = nearest(e.clientX, e.clientY), n = hi - lo + 1;
    draw(zoomRange(total, n * (e.deltaY > 0 ? 1.4 : 0.7), i, (i - lo) / (n - 1 || 1)));
    show(i);
  }, { passive: false });
  plot.addEventListener("pointerdown", () => {
    dragged = false;
  });
  plot.addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch" || pinch) return;
    show(nearest(e.clientX, e.clientY));
  });
  plot.addEventListener("pointerleave", (e) => {
    if (e.pointerType !== "touch") clear();
  });
  plot.addEventListener("blur", clear);
  const distance = (a, b) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
  plot.addEventListener("touchstart", (e) => {
    const [a, b] = e.touches;
    dragged = !!b;
    if (b) {
      const focus = nearest((a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2);
      pinch = { distance: distance(a, b), n: hi - lo + 1, focus, fraction: (focus - lo) / (hi - lo || 1) };
    } else {
      start = a;
      show(nearest(a.clientX, a.clientY));
    }
  }, { passive: true });
  plot.addEventListener("touchmove", (e) => {
    const [a, b] = e.touches;
    if (!e.cancelable) return clear();
    if (pinch && b) {
      e.preventDefault();
      const { distance: d, n, focus, fraction } = pinch;
      const range = zoomRange(total, n * d / Math.max(1, distance(a, b)), focus, fraction);
      if (lo !== range[0] || hi !== range[1]) draw(range);
      show(focus);
    } else if (start && !b && !pinch) {
      if (!dragged && Math.abs(a.clientY - start.clientY) > Math.abs(a.clientX - start.clientX)) {
        start = null;
        clear();
        return;
      }
      e.preventDefault();
      dragged = true;
      show(nearest(a.clientX, a.clientY));
    }
  }, { passive: false });
  const end = () => {
    pinch = start = null;
  };
  plot.addEventListener("touchend", end);
  plot.addEventListener("touchcancel", () => {
    end();
    clear();
  });
  plot.addEventListener("click", (e) => {
    if (dragged) {
      e.preventDefault();
      e.stopPropagation();
      dragged = false;
    }
  }, true);
  plot.addEventListener("dblclick", () => action("reset"));
  draw([0, hi]);
}
if (typeof window !== "undefined") {
  window.addEventListener("scroll", dismiss, { passive: true });
  window.addEventListener("hashchange", dismiss);
  window.addEventListener("resize", dismiss);
  window.addEventListener("hashchange", () => document.querySelector(".plot-detail[open]")?.close());
  document.addEventListener("pointerdown", dismiss, true);
  customElements.define("pulse-line", class extends HTMLElement {
    connectedCallback() {
      if (!this.dataset.model) return;
      const model = JSON.parse(this.dataset.model);
      delete this.dataset.model;
      this.className = model.mini ? "mini" : model.profile ? "profile-plot" : "";
      const plot = document.createElement("div");
      this.append(plot);
      interactive(plot, model.labels.length, drawLine(plot, model), model);
      if (model.mini) {
        plot.setAttribute("aria-label", model.series[0].name + " · открыть график");
        plot.onclick = (e) => {
          e.preventDefault();
          e.stopPropagation();
          dismiss();
          const dialog = document.createElement("dialog");
          dialog.className = "plot-detail";
          dialog.innerHTML = '<header><strong></strong><button type="button" aria-label="Закрыть">×</button></header>' + lineChart(model.labels, model.series, { money: model.money });
          dialog.querySelector("strong").textContent = model.series[0].name;
          dialog.querySelector("button").onclick = () => dialog.close();
          dialog.onclose = () => dialog.remove();
          dialog.onclick = (event) => {
            if (event.target === dialog) dialog.close();
          };
          document.body.append(dialog);
          dialog.showModal();
        };
      }
    }
    disconnectedCallback() {
      dismiss();
    }
  });
}
export function bindBars(root) {
  dismiss();
  for (const plot of root.querySelectorAll(".bars,.fin-bars,.depth,.sleep-bar,.funnel")) {
    if (plot.classList.contains("plot")) continue;
    const bars = [...plot.children];
    if (!bars.length) continue;
    const money = plot.matches(".fin-bars"), vertical = plot.matches(".funnel");
    const axis = plot.nextElementSibling;
    const caps = axis?.matches(".depth-cap") ? [...axis.children] : [];
    const captions = caps.length === bars.length ? caps : [];
    const edges = caps.map((c) => c.textContent);
    const ticks = axis?.matches(".axis") ? [...axis.children] : [];
    const texts = bars.map((bar) => {
      const tag = bar.dataset.tip || bar.title;
      bar.removeAttribute("title");
      if (money) return [tag, number.format(Number(bar.dataset.amount)) + " ₽"];
      if (vertical) return [bar.firstChild.textContent + " · " + bar.querySelector("b").textContent];
      return [tag];
    });
    interactive(plot, bars.length, (lo, hi) => {
      bars.forEach((bar, i) => {
        const display = i < lo || i > hi ? "none" : "";
        bar.style.display = display;
        if (captions[i]) captions[i].style.display = display;
      });
      if (caps.length === 2 && !captions.length) {
        caps[0].textContent = lo === 0 ? edges[0] : texts[lo][0].split(":")[0];
        caps[1].textContent = hi === bars.length - 1 ? edges[1] : texts[hi][0].split(":")[0];
      }
      if (ticks.length >= 2) {
        ticks[0].textContent = texts[lo][0].split(":")[0];
        ticks.at(-1).textContent = texts[hi][0].split(":")[0];
      }
      plot.classList.toggle("dense", hi - lo >= 8);
      return bars.slice(lo, hi + 1).map((bar, j) => {
        const measure = () => {
          const bounds = plot.getBoundingClientRect();
          const rect = bar.getBoundingClientRect();
          const edge = bar.querySelector("i:last-of-type")?.getBoundingClientRect() ?? rect;
          const x = vertical ? edge.right : rect.left + rect.width / 2;
          const y = vertical || plot.matches(".sleep-bar") ? rect.top + rect.height / 2 : edge.top;
          return { x: (x - bounds.left) / (bounds.width || 1), ys: [{ y: (y - bounds.top) / (bounds.height || 1), color: "var(--accent)" }] };
        };
        return { ...measure(), measure, text: texts[lo + j] };
      });
    }, { money, vertical });
  }
}
