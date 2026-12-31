export function changeLabel(n) {
  if (!Number.isFinite(n)) return "—";
  if (n !== 0 && Math.abs(n) < 0.01) return n < 0 ? "−<0,01%" : "+<0,01%";
  return (n > 0 ? "+" : "") + n.toLocaleString("ru-RU", { maximumFractionDigits: 2 }) + "%";
}
export function shareRows(stats, ids, absolute = false, masked = false) {
  return stats.filter((s) => ids.includes(s.id)).map((s) => {
    const v = s.periodTotal || s.income ? s.current : s.delta;
    const show = absolute && !(masked && s.деньги);
    return { name: s.имя, value: !show ? changeLabel(s.change) : v == null ? "—" : (!s.income && v > 0 ? "+" : "") + v.toLocaleString("ru-RU", { maximumFractionDigits: 2 }) + " " + s.ед };
  });
}
function paint(canvas, story, caption, rows, subtitle) {
  canvas.width = 1080;
  canvas.height = story ? 1920 : 1350;
  const c = canvas.getContext("2d"), style = getComputedStyle(document.documentElement);
  const font = document.documentElement.dataset.design === "graphite" ? style.getPropertyValue("--font-reel") : style.fontFamily;
  const color = (key) => style.getPropertyValue("--" + key).trim();
  const text = (x, y2, s, size, weight, ink = "fg", align = "left", width = 910) => {
    c.font = weight + " " + size + "px " + font;
    c.fillStyle = color(ink);
    c.textAlign = align;
    c.fillText(s, x, y2, width);
  };
  c.fillStyle = color("bg");
  c.fillRect(0, 0, 1080, canvas.height);
  const y = story ? 326 : 140;
  text(82, y, "Пульс", 54, 650, "accent");
  text(998, y, caption, 40, 450, "fg-muted", "right", 670);
  text(78, y + 138, "Мой прогресс", 102, 350);
  text(82, y + 211, subtitle, 38, 450, "fg-muted");
  const height = Math.min(story ? 170 : 138, Math.floor((canvas.height - y - 325) / Math.max(1, rows.length)));
  rows.forEach(({ name, value }, i) => {
    const top = y + 285 + i * height;
    c.fillStyle = color("surface");
    c.beginPath();
    c.roundRect(68, top, 944, height - 14, 32);
    c.fill();
    const mid = top + height / 2 + 11;
    text(105, mid, name, 48, 500, "fg", "left", 365);
    text(974, mid, value, 60, 450, "accent", "right", 485);
  });
}
export function shareDialog(dialog, stats, caption) {
  dialog.innerHTML = `<div class="pd-top"><h2>Поделиться</h2><button data-close>Закрыть</button></div>
        <div class="pd-preview"><canvas></canvas><div>
        <select aria-label="Формат"><option>Сторис 9 × 16</option><option>Пост 4 × 5</option></select>
        <label><input type="checkbox" checked id="percent-only"> Только %</label>
        <hr>${stats.map((s) => `<label><input type="checkbox" value="${s.id}" name="metric" ${s.change != null ? "checked" : ""}> ${s.имя}</label>`).join("")}</div></div>
        <small></small>
        <div class="pd-top"><a download="pulse.png">Скачать PNG</a><button class="pd-apply">Поделиться</button></div>`;
  const canvas = dialog.querySelector("canvas"), link = dialog.querySelector("a");
  const send = dialog.querySelector(".pd-apply"), info = dialog.querySelector("small");
  const only = dialog.querySelector("#percent-only");
  only.disabled = document.documentElement.matches(".hide-sums.only-percent");
  const hidden = () => document.documentElement.classList.contains("hide-sums");
  let file, masked;
  function draw() {
    const ids = Array.from(dialog.querySelectorAll("[name=metric]:checked"), (x) => x.value);
    masked = hidden();
    const rows = shareRows(stats, ids, !only.checked, masked);
    const income = ids.includes("доход");
    const projects = ids.includes("проекты");
    paint(
      canvas,
      !dialog.querySelector("select").selectedIndex,
      caption,
      rows,
      projects ? only.checked ? "Сравнение с предыдущим периодом" : "Баллы за период и изменения" : income ? only.checked ? "Изменения · доход к прошлому периоду" : "Изменения и доход за период" : "Изменения за период"
    );
    link.hidden = send.disabled = !rows.length;
    info.textContent = !rows.length ? "Выбери показатели" : (masked ? "Суммы скрыты. " : "") + (rows.some((x) => x.value === "—") ? "Прочерк означает, что нет данных для сравнения." : "На картинке только выбранные показатели.");
    link.href = canvas.toDataURL("image/png");
    const bytes = Uint8Array.from(atob(link.href.split(",")[1]), (x) => x.charCodeAt(0));
    file = new File([bytes], "pulse.png", { type: "image/png" });
    send.hidden = !navigator.canShare?.({ files: [file] });
  }
  const observer = new MutationObserver(() => {
    if (hidden() !== masked) draw();
  });
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  dialog.onchange = draw;
  dialog.querySelector("[data-close]").onclick = () => dialog.close();
  dialog.onclose = () => {
    observer.disconnect();
    dialog.replaceChildren();
    dialog.onchange = dialog.onclose = null;
  };
  send.onclick = async () => {
    try {
      await navigator.share({ files: [file] });
    } catch (e) {
      if (e.name !== "AbortError") info.textContent = "Не удалось отправить. Скачай PNG.";
    }
  };
  dialog.showModal();
  draw();
}
