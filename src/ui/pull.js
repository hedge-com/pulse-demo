export function pullToRefresh(refresh) {
  const main = document.querySelector(".main");
  const badge = document.createElement("div");
  badge.className = "pull";
  badge.setAttribute("role", "status");
  badge.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">
        <path class="turn" d="M20 10a8.3 8.3 0 1 0-1.6 7M20 4v6h-6"/>
        <path class="tick" d="m5 12 4.5 4.5L19 7"/></svg><span></span>`;
  document.body.append(badge);
  const status = badge.querySelector("span");
  const threshold = 86;
  let start, busy = false, timer;
  function hide() {
    clearTimeout(timer);
    start = null;
    badge.dataset.state = "";
    status.textContent = "";
  }
  function blocked(target) {
    if (document.body.classList.contains("menu-open") || scrollY > 0 || window.visualViewport?.scale > 1 || target.closest("input, textarea, select, [contenteditable], .plot, .plot-controls, dialog")) return true;
    for (let el = target; el && el !== main; el = el.parentElement) {
      if (el.scrollHeight > el.clientHeight && /auto|scroll/.test(getComputedStyle(el).overflowY)) return true;
    }
    return false;
  }
  main.addEventListener("touchstart", (e) => {
    if (busy) return;
    hide();
    if (e.touches.length !== 1 || blocked(e.target)) return;
    const { clientX: x, clientY: y } = e.touches[0];
    if (x >= 28 && x < innerWidth - 18) start = { x, y };
  }, { passive: true });
  main.addEventListener("touchmove", (e) => {
    if (!start) return;
    if (e.touches.length !== 1 || !e.cancelable || scrollY > 0) return hide();
    const { clientX: x, clientY: y } = e.touches[0];
    const dy = y - start.y;
    if (dy <= 0 || !start.drag && Math.abs(x - start.x) > dy) return hide();
    e.preventDefault();
    start.drag = true;
    const fraction = Math.min(1, dy / threshold);
    start.ready = fraction === 1;
    badge.style.setProperty("--pull-y", fraction * 66 + Math.min(20, Math.max(0, dy - threshold) * 0.18) + "px");
    badge.style.setProperty("--turn", fraction * 300 - 300 + "deg");
    badge.dataset.state = start.ready ? "ready" : "drag";
  }, { passive: false });
  main.addEventListener("touchend", async (e) => {
    if (!start) return;
    if (!start.ready || e.touches.length) return hide();
    start = null;
    const route = location.hash;
    busy = true;
    badge.dataset.state = "loading";
    status.textContent = "Обновляю";
    const minTime = new Promise((resolve) => setTimeout(resolve, 480));
    let result;
    try {
      result = await refresh();
    } catch {
      result = "error";
    }
    await minTime;
    busy = false;
    if (!result || location.hash !== route) return hide();
    badge.dataset.state = result;
    status.textContent = { ok: "Обновлено", error: "Не удалось обновить", editing: "Сначала заверши ввод" }[result];
    timer = setTimeout(hide, result === "ok" ? 550 : 2e3);
  }, { passive: true });
  main.addEventListener("touchcancel", () => {
    if (start) hide();
  }, { passive: true });
  window.addEventListener("hashchange", hide);
  return () => busy;
}
