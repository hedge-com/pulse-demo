import { lineChart } from "./charts.js";
export function workoutStats(day, start, duration, pulse, limits, part = 0) {
  const from = Date.parse(day + "T" + start + ":00+03:00");
  if (!Number.isFinite(from) || !Number.isInteger(duration) || duration < 1 || duration > 1440) return null;
  const split = Math.ceil(duration / 2), offset = part === 2 ? split : 0;
  const labels = Array.from({ length: (part === 1 ? split : duration) - offset }, (_, i) => from + (i + offset) * 6e4);
  const minutes = /* @__PURE__ */ new Map();
  for (const { t, hr } of pulse || []) {
    if (Number.isFinite(t) && Number.isFinite(hr) && hr > 0) minutes.set(Math.floor(t / 6e4), hr);
  }
  const values = labels.map((t) => minutes.get(t / 6e4) ?? null), valid = values.filter(Number.isFinite);
  const zones = Array.isArray(limits) && limits.length === 5 && limits.every(Number.isFinite) ? Array(6).fill(0) : null;
  if (zones) for (const hr of valid) zones[limits.filter((l) => hr >= l).length]++;
  return {
    labels,
    values,
    zones,
    count: valid.length,
    max: valid.length ? Math.max(...valid) : null,
    avg: valid.length ? Math.round(valid.reduce((s, n) => s + n, 0) / valid.length) : null
  };
}
export function training(root, selected, band, model, esc) {
  if (!root) return;
  const list = root.nextElementSibling, archive = /* @__PURE__ */ new Map();
  function history() {
    const rows = model.training || [];
    list.hidden = !rows.length;
    list.innerHTML = `<summary>Мои тренировки · ${rows.length}</summary>` + rows.map((w) => `<button class="workout-day" data-edit-training="${w.id}"><small>${esc(w.day.split("-").reverse().join("."))} · ${esc(w.start)} · ${w.duration} мин · ${w.effort}/10</small>${esc(w.name)}</button>`).join("");
    for (const button of list.querySelectorAll("button")) button.onclick = () => {
      editor(rows.find((x) => x.id === +button.dataset.editTraining));
      root.open = true;
      root.scrollIntoView({ block: "start" });
    };
  }
  function editor(record) {
    const day = record?.day || selected;
    const limits = band.дни?.find((x) => x.день === day)?.band?.zones?.limits;
    const key = "pulse-workout-v1-" + day;
    let draft;
    if (!record) try {
      draft = JSON.parse(localStorage.getItem(key));
    } catch {
    }
    const refresh = formView(root, day, band, limits, esc, record || draft, async (action, data) => {
      if (action === "remove" && !record) {
        localStorage.removeItem(key);
        editor();
        return;
      }
      const result = await fetch("/api/workouts", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action, id: record?.id, revision: record?.revision, day, ...data })
      });
      const answer = await result.json();
      if (!result.ok || !Array.isArray(answer.rows)) throw Error(answer.ошибка || "Не удалось сохранить");
      model.training = answer.rows;
      if (draft) try {
        localStorage.removeItem(key);
      } catch {
      }
      history();
      editor(answer.rows.find((x) => x.id === answer.id));
      root.querySelector("[role=status]").textContent = action === "remove" ? "Тренировка удалена" : "Сохранено в Пульсе";
    }, () => editor());
    if (Date.parse(day + "T00:00:00+03:00") < Date.now() - 864e5) {
      if (!archive.has(day)) archive.set(day, fetch("/api/health/pulse?day=" + encodeURIComponent(day)).then((r) => r.json()).then((data) => data.minutes).catch(() => null));
      archive.get(day).then(refresh);
    }
  }
  history();
  editor();
}
function formView(root, day, band, limits, esc, saved, submit, create) {
  root.innerHTML = `<summary>${saved ? esc(saved.name) + " · " + esc(saved.start) + " · " + esc(saved.duration) + " мин · " + esc(saved.effort) + "/10" : "Записать тренировку"}</summary>
        <form><small>${esc(day.split("-").reverse().join("."))} · МСК · ${saved && !saved.id ? "Местный черновик" : "История Пульса"}</small>
        <label>Тренировка<input name="sport" maxlength="60" required pattern=".*\\S.*" placeholder="Например, баскетбол"></label>
        <div class="training-grid"><label>Начало<input name="start" type="time" required></label>
        <label>Минут<input name="duration" type="number" inputmode="numeric" min="1" max="1440" required></label></div>
        <label>Нагрузка по ощущениям <output></output><input name="effort" type="range" min="1" max="10"></label>
        <div class="pd-top"><small>Легко</small><small>На пределе</small></div>
        <label>Заметка<textarea name="memo" rows="2" maxlength="500"></textarea></label>
        <div class="pd-top"><button type="submit">Сохранить</button><button type="button" data-clear>Удалить</button></div>
        ${saved?.id ? '<button type="button" data-new>+ Новая тренировка</button>' : ""}<small role="status"></small></form><div class="training-chart"></div>`;
  const form = root.querySelector("form"), fields = form.elements, box = root.querySelector(".training-chart");
  const status = form.querySelector("[role=status]"), clear = form.querySelector("[data-clear]");
  const another = form.querySelector("[data-new]");
  if (another) another.onclick = create;
  async function save(action, data) {
    const buttons = form.querySelectorAll("button");
    buttons.forEach((b) => b.disabled = true);
    try {
      await submit(action, data);
    } catch (e) {
      status.textContent = e.message || "Нет подтверждения";
    } finally {
      buttons.forEach((b) => b.disabled = false);
    }
  }
  let part = 0, pulse = band.пульс;
  function draw() {
    form.querySelector("output").value = fields.effort.value + " / 10";
    clear.hidden = !saved;
    const duration = +fields.duration.value;
    const stats = workoutStats(day, fields.start.value, duration, pulse, limits, part);
    if (!stats) {
      box.innerHTML = "<small>Укажи начало и длительность для проверки пульса.</small>";
      return;
    }
    const { labels, values, count, avg, max, zones } = stats;
    const switches = duration > 1 ? `<div class="px-switch">${["Вся", "1-я часть", "2-я часть"].map((name, i) => `<button type="button" data-half="${i}" aria-pressed="${part === i}">${name}</button>`).join("")}</div>` : "";
    box.innerHTML = switches + (count ? `<div class="pd-top"><strong>${avg} уд/мин</strong><small>Пик ${max} · ${count} из ${labels.length} мин</small></div>
            ${count > 1 ? lineChart(labels, [{ name: "Пульс", unit: "уд/мин", values }], { fill: true }) : ""}
            ${zones ? zones.map((n, i) => `<div class="training-zone"><small>${i ? "Зона " + i : "Ниже"} · ${i ? limits[i - 1] + (i === 5 ? "+" : "–" + (limits[i] - 1)) : "до " + limits[0]}</small><div class="pd-bar"><i style="width:${100 * n / count}%"></i></div>${n} мин</div>`).reverse().join("") : ""}` : "<small>За это время нет доступных замеров пульса. Оценка нагрузки остаётся ручной.</small>");
    box.querySelectorAll("button").forEach((b) => b.onclick = () => {
      part = Number(b.dataset.half);
      draw();
    });
  }
  if (saved) {
    fields.sport.value = saved.name;
    for (const k of ["start", "duration", "effort", "memo"]) fields[k].value = saved[k];
  }
  form.oninput = (e) => {
    status.textContent = "Изменения не сохранены";
    clear.textContent = "Удалить";
    if (e.target === fields.start || e.target === fields.duration) {
      part = 0;
      draw();
    }
    if (e.target === fields.effort) form.querySelector("output").value = fields.effort.value + " / 10";
  };
  form.onsubmit = (e) => {
    e.preventDefault();
    const data = { name: fields.sport.value.trim(), start: fields.start.value, duration: +fields.duration.value, effort: +fields.effort.value, memo: fields.memo.value };
    save("save", data);
  };
  clear.onclick = () => {
    if (clear.textContent === "Удалить") {
      clear.textContent = "Точно удалить?";
      return;
    }
    save("remove");
  };
  draw();
  return (minutes) => {
    if (!form.isConnected) return;
    if (!Array.isArray(minutes)) {
      status.textContent = "Архив пульса недоступен";
      return;
    }
    pulse = minutes;
    draw();
  };
}
