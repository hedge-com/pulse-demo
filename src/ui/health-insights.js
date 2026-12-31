import { lineChart } from "./charts.js";
const iso = (ms) => new Date(ms).toISOString().slice(0, 10);
const before = (key, n) => iso(Date.parse(key) - 864e5 * n);
const finite = Number.isFinite;
export function reference(history, key, get) {
  const from = before(key, 30), prior = history.filter((d) => d.key < key && d.key >= from && !d.preliminary && finite(get(d)));
  const full = prior.length === 30 && new Set(prior.map((d) => d.key)).size === 30;
  const previous = prior.find((d) => d.key === before(key, 1));
  return {
    count: prior.length,
    normal: full ? prior.reduce((sum, d) => sum + get(d), 0) / 30 : null,
    previous: previous ? get(previous) : null
  };
}
export function pulseDay(samples, key) {
  const start = Date.parse(key + "T00:00:00+03:00");
  const slots = /* @__PURE__ */ new Map();
  for (const { t, hr } of samples || []) {
    if (t >= start && t < start + 864e5 && finite(hr) && hr > 0) slots.set(Math.floor((t - start) / 6e4), hr);
  }
  if (!slots.size) return null;
  const first = Math.min(...slots.keys()), last = Math.max(...slots.keys());
  const labels = Array.from({ length: last - first + 1 }, (_, i) => start + (first + i) * 6e4);
  const values = labels.map((_, i) => slots.get(first + i) ?? null);
  return { labels, values, min: Math.min(...slots.values()), max: Math.max(...slots.values()), count: slots.size };
}
function intensity(z) {
  if (z.start == null || !z.series.length) return "";
  const n = z.series.length;
  const marks = z.series.map((v, i) => v ? `<rect x="${i}" y="${5 - v}" width="1" height="${v}"/>` : "").join("");
  return `<div class="zone-graph"><svg viewBox="0 0 ${n} 5" preserveAspectRatio="none" aria-hidden="true">${marks}</svg>
        <input aria-label="Интенсивность по минутам" type="range" min="0" max="${n - 1}" value="0">
        <output></output></div>`;
}
export function bindZones(el, z, time) {
  const graph = el.querySelector?.(".zone-graph");
  if (!graph || !z) return;
  const input = graph.querySelector("input"), output = graph.querySelector("output");
  input.oninput = () => {
    const i = input.valueAsNumber, zone = z.series[i];
    graph.style.setProperty("--pos", 100 * (i + 0.5) / z.samples + "%");
    output.textContent = time(z.start + i * 6e4) + " · " + (zone ? "Зона " + zone : "Ниже первой зоны");
    input.setAttribute("aria-valuetext", output.textContent);
  };
  input.value = String(z.series.indexOf(Math.max(...z.series)));
  input.oninput();
}
export function insights({ history, day, band, raw, workouts, fmt, unit, title, row, bar, esc, time, trend, link, walk, nightSummary, trio }) {
  const progress = raw?.band?.progress;
  const entry = (d) => band.дни?.find((x) => x.день === d.key);
  const breathing = (d) => entry(d)?.дыхание;
  const hrv = (d) => entry(d)?.hrv ?? (d === day ? d.hrv : null);
  const rest = (d) => entry(d)?.покоя ?? (d === day ? d.rest : null);
  const delta = (x, suffix) => {
    const n = Math.round(x * 10) / 10;
    return n === 0 ? "Без изменений" : (n > 0 ? "+" : "−") + unit(Math.abs(n), suffix, 1);
  };
  function metric(label, suffix, get, approx = false) {
    const value = get(day);
    const base = reference(history, day.key, get);
    const ref = base.normal ?? base.previous;
    const hint = !finite(value) ? "Нет замера" : approx ? "Расчёт Пульса" : day.preliminary ? "Предварительно" : ref == null ? "" : delta(value - ref, suffix) + (base.normal != null ? " к норме" : " к прошлой ночи");
    return `<details class="health-metric"><summary>${row(label, unit(value, suffix, 1), hint)}</summary>
            ${row("Прошлая ночь", unit(base.previous, suffix, 1))}
            ${row("Личная норма", base.normal == null ? base.count + " из 30" : unit(base.normal, suffix, 1), "30 предыдущих ночей")}
            ${trend(label, suffix, (d) => d.preliminary || approx && d === day ? null : get(d))}</details>`;
  }
  function ready(key, label) {
    const r = progress?.[key];
    return r ? `<div class="band-ready"><div class="pd-top"><span>${label}</span><small>${r.have} из ${r.need}</small></div>${bar(r.have, r.need)}</div>` : "";
  }
  function recovery() {
    const missing = !finite(day.recovery);
    const wait = (missing ? ready("recovery", "Для восстановления") : "") + ready("hrv", "Для оценки HRV");
    const temp = missing && progress?.skin ? "<small>За эту ночь браслет не получил устойчивый замер температуры кожи.</small>" : "";
    const status = missing ? wait ? "Браслет собирает данные" : "Нет оценки" : unit(day.recovery, "%");
    return `<section class="health-focus">${title("Восстановление", status)}
            ${wait}${temp}
            ${metric("HRV", "мс", hrv, !finite(raw?.hrv) && finite(day.hrv))}
            ${metric("Пульс покоя", "уд/мин", rest, !finite(raw?.покоя) && finite(day.rest))}
            ${metric("Дыхание", "в мин", breathing)}
            </section>`;
  }
  function zones() {
    const z = raw?.band?.zones;
    if (!z) return "<small>За этот день нет разбивки по зонам.</small>";
    const active = z.minutes.reduce((s, n) => s + n, 0);
    const summary = z.minutes.map((n, i) => {
      const range = z.limits[i] + (i === 4 ? "+" : "–" + (z.limits[i + 1] - 1));
      return `<div class="zone-line"><span>З${i + 1}</span><small>${range}</small>${bar(n, z.samples)}<b>${n} мин</b></div>`;
    }).join("");
    const period = z.start != null ? time(z.start) + "–" + time(z.start + z.samples * 6e4) + " · " : "";
    return `<div class="health-zones">${title("Зоны пульса", active + " мин в зонах")}
            <small>${period}${z.samples} мин · уд/мин</small>
            ${intensity(z)}${summary}<small>Ниже первой зоны · ${z.samples - active} мин</small></div>`;
  }
  function strain() {
    const p = pulseDay(band.пульс, day.key);
    const source = !finite(day.strain) ? "Нет оценки" : day.estimate ? "Расчёт Пульса" : "Браслет";
    const plot = p?.count >= 2 ? lineChart(p.labels, [{ name: "Пульс", unit: "уд/мин", values: p.values }], { profile: true }) : "";
    return `<section class="health-focus">${title("Нагрузка", source)}
            ${day.estimate ? ready("strain", "Для оценки") : ""}
            <div class="health-stats">${row("Активность", unit(day.activeMin, "мин"))}${walk()}</div>
            ${p ? title("Пульс", p.min + "–" + p.max + " уд/мин") + plot + "<small>" + time(p.labels[0]) + "–" + time(p.labels.at(-1)) + " · " + p.count + " мин с замерами</small>" : ""}
            ${zones()}</section>
            ${title("Дневник тренировок", link("exercise", "Все дни"))}
            ${workouts.map((w) => '<p class="workout-note">' + esc(w.что) + "</p>").join("") || "<small>За день тренировок в дневнике нет.</small>"}`;
  }
  function morning() {
    const stats = [["HRV", raw?.hrv, "мс"], ["Пульс покоя", raw?.покоя, "уд/мин"]].filter(([, v]) => finite(v)).map(([label, v, u]) => `<span>${label} <b>${unit(v, u, 1)}</b></span>`).join("");
    const hint = !finite(day.recovery) && progress?.recovery ? "Браслет · " + progress.recovery.have + " из " + progress.recovery.need + " для оценки восстановления" : "";
    const waiting = !finite(day.sleep) && !stats && !finite(day.recovery) ? "Утренняя сводка появится после синхронизации браслета." : hint;
    return `<section class="health-morning">${title("Утро", link("band", "Браслет"))}
            ${trio()}
            ${finite(day.sleep) ? nightSummary(history, day) : ""}
            ${stats ? '<button class="morning-vitals" data-reading="recovery">' + stats + "</button>" : ""}
            ${waiting ? "<small>" + waiting + "</small>" : ""}</section>`;
  }
  return { recovery, strain, morning };
}
export function coverage(history, raw, key) {
  const from = before(key, 6);
  const entries = new Map((raw || []).map((d) => [d.день, d.сон]));
  const out = { nights: 0, matched: 0, mismatch: 0, recovery: 0, band: 0, estimate: 0 };
  for (const d of history) {
    if (d.key < from || d.key > key) continue;
    if (finite(d.recovery)) out.recovery++;
    if (finite(d.strain)) out[d.estimate ? "estimate" : "band"]++;
    if (d.preliminary || !finite(d.sleep) || d.sleep <= 0) continue;
    out.nights++;
    const s = entries.get(d.key);
    const phases = [s?.глубокий, s?.лёгкий, s?.rem];
    if (phases.every((x) => finite(x) && x >= 0))
      out[phases.reduce((a, b) => a + b, 0) === d.sleep ? "matched" : "mismatch"]++;
  }
  return out;
}
