import { taskReview } from "./overview-tools.js";
import { открытые, список, nextDate, timeTable, moveTask } from "./day.js";
import { командаЗадачи, передать } from "../demo/iphone.js";
export function задачиUI({ $, esc, карточка, api, отправить, показать }) {
  let selectedDay = "", all = false;
  const дата = (d) => d.split("-").reverse().join(".");
  const частота = { daily: "Каждый день", weekly: "Каждую неделю", monthly: "Каждый месяц" };
  const разделы = { late: "Просрочено", today: "Сегодня", later: "Дальше", undated: "Без срока", done: "Выполнено" };
  const строка = (x, ключ, кратко = false, телефон, unified) => {
    const связь = телефон?.get(x.id);
    const различия = связь && (связь.title !== x.title || связь.done !== (x.completed != null) || связь.date !== x.date || связь.time !== x.time && !(связь.time === "00:00" && !x.time));
    const адрес = телефон ? передать(x, связь) : командаЗадачи(x);
    const срок = [!кратко && "№" + x.id, частота[x.repeat], связь?.list, ...(связь?.tags || []).map((t) => "#" + t), связь && "", ключ === "late" && "Просрочено", x.date && ключ !== "today" && дата(x.date), x.time].filter(Boolean).join(" · ");
    const готово = ключ === "done";
    return `<div class="quest task-row${готово ? " done" : ""}">
            <button type="button" class="task-check" data-action="done" data-id="${x.id}" aria-pressed="${готово}" aria-label="${готово ? "Вернуть" : "Выполнить"} задачу «${esc(x.title)}»"><i>${готово ? "✓" : ""}</i></button>
            <span>${esc(x.title)}${срок ? `<small class="sub">${esc(срок)}</small>` : ""}</span>
            ${кратко ? "" : `<div class="task-commands">
                ${готово || !x.date || связь?.conflict ? "" : `<button class="link" data-action="move" data-id="${x.id}">${ключ === "late" ? "На сегодня" : ключ === "today" ? "На завтра" : "+1 день"}</button>`}
                <button class="link" data-action="edit" data-id="${x.id}">Изменить</button></div>`}
        </div>`;
  };
  function главная(д, снимок, телефон) {
    if (!д) return '<a href="#/tasks">Загрузить личные задачи</a>';
    selectedDay = д.date;
    all = false;
    const дела = открытые(д, снимок?.items);
    return карточка("Личные дела", дела.length + " открыто", `<div id="task-box">
            <form class="note-form task-quick"><input name="title" maxlength="240" required placeholder="Задача на сегодня" aria-label="Задача на сегодня"><button class="dc-btn small">Добавить</button></form>
            ${список(дела, ({ item, group }) => group === "phone" ? телефон.запись(item) : строка(item, group, true))}
            <a class="task-all" href="#/tasks">Все задачи →</a>
        </div>`);
  }
  function подключить(д, снимок, render) {
    const блок = $("task-box");
    if (!блок || !д) return;
    const форма = блок.querySelector("form");
    const поля = форма.elements;
    let выбран, suggested;
    const picker = блок.querySelector("[data-pick-day]");
    const update = (day, showAll) => {
      if (day) selectedDay = day;
      all = showAll;
      if (выбран === void 0) поля.date.value = поля.date.defaultValue = selectedDay;
      render();
    };
    if (picker) picker.onchange = () => {
      if (picker.value && picker.validity.valid) update(picker.value, false);
      else picker.value = selectedDay;
    };
    async function записать(данные, кнопка) {
      кнопка.disabled = true;
      try {
        if (suggested && данные.action === "save") {
          const [tasks, phone] = await Promise.all([api("/api/tasks"), api("/api/iphone")]);
          const current = [...tasks.today, ...tasks.late, ...tasks.undated].find((x) => x.id === данные.id);
          const slot = taskReview(tasks, phone).items.find((x) => x.id === данные.id)?.slot;
          if (!current || tasks.date !== д.date || JSON.stringify(current) !== suggested.before || данные.date === д.date && данные.time === suggested.time && slot !== suggested.time) {
            return alert("Задача или расписание изменились. Обнови страницу и проверь время.");
          }
        }
        if (кнопка.dataset.action === "move") {
          const fresh = await api("/api/tasks");
          const current = [...fresh.late, ...fresh.today, ...fresh.later].find((x) => x.id === данные.id);
          if (!current || fresh.date !== д.date || JSON.stringify(moveTask(current, fresh.date)) !== JSON.stringify(данные)) {
            await показать({ наМесте: true });
            return alert("Задача уже изменилась. Проверь новый срок.");
          }
        }
        const ответ = await отправить("/api/tasks", данные);
        if (ответ.ошибка) return alert(ответ.ошибка);
        напомнить();
        if (!блок.isConnected) return;
        if (кнопка.dataset.action !== "move" && данные.action === "save" && данные.date >= д.date && выбран === void 0 && render) selectedDay = данные.date;
        if (данные.action === "save" || данные.action === "delete") {
          suggested = void 0;
          форма.reset();
          if ($("task-edit")) $("task-edit").hidden = true;
          if (форма.contains(document.activeElement)) document.activeElement.blur();
        }
        await показать({ наМесте: true });
      } catch {
        alert("Не удалось сохранить задачу. Проверь соединение и список задач.");
      } finally {
        кнопка.disabled = false;
      }
    }
    форма.onsubmit = (e) => {
      e.preventDefault();
      const ввод = Object.fromEntries(new FormData(форма));
      if (!поля.date) ввод.date = new Date(Date.now() + 108e5).toISOString().slice(0, 10);
      записать({ action: "save", id: выбран, ...ввод }, форма.querySelector("[type=submit]") || форма.querySelector("button"));
    };
    блок.onclick = (e) => {
      const b = e.target.closest("[data-action]");
      if (!b) return;
      const id = Number(b.dataset.id);
      if ((b.dataset.slot || ["move", "done", "resolve"].includes(b.dataset.action)) && render && (выбран !== void 0 || поля.title.value || поля.date.value !== поля.date.defaultValue || поля.time.value || поля.repeat.value))
        return alert("Сначала сохрани или очисти форму задачи.");
      switch (b.dataset.action) {
        case "add": {
          const box = $("task-input");
          box.hidden = !box.hidden;
          b.setAttribute("aria-expanded", String(!box.hidden));
          if (!box.hidden) поля.title.focus();
          break;
        }
        case "day":
          return update(b.dataset.day, false);
        case "all":
          return update(selectedDay, !all);
        case "move": {
          const x = [...д.late, ...д.today, ...д.later].find((x2) => x2.id === id);
          if (!x?.date) return;
          return записать(moveTask(x, д.date), b);
        }
        case "resolve": {
          const x = Object.keys(разделы).flatMap((k) => д[k]).find((x2) => x2.id === id);
          return записать({
            action: "resolve",
            id,
            at: снимок.at,
            choice: b.dataset.choice,
            base: JSON.stringify([x.title, x.date, x.time, x.completed != null])
          }, b);
        }
        case "done":
          return записать({ action: "done", id, done: b.getAttribute("aria-pressed") !== "true" }, b);
        case "edit": {
          const x = Object.keys(разделы).flatMap((k) => д[k]).find((x2) => x2.id === id);
          $("task-input").hidden = false;
          блок.querySelector("[data-action=add]").setAttribute("aria-expanded", "true");
          выбран = id;
          for (const k of ["title", "date", "time", "repeat"]) поля[k].value = x[k];
          suggested = b.dataset.slot ? { before: JSON.stringify(x), time: b.dataset.slot } : null;
          if (b.dataset.slot) {
            поля.date.value = д.date;
            поля.time.value = b.dataset.slot;
          }
          $("task-save").textContent = "Сохранить";
          $("task-edit").hidden = false;
          поля.title.focus();
          форма.scrollIntoView({ block: "center" });
          break;
        }
        case "cancel":
          $("task-input").hidden = true;
          блок.querySelector("[data-action=add]").setAttribute("aria-expanded", "false");
          выбран = suggested = void 0;
          форма.reset();
          $("task-save").textContent = "Добавить";
          $("task-edit").hidden = true;
          break;
        case "delete":
          if (выбран && confirm("Удалить задачу?")) записать({ action: "delete", id: выбран }, b);
          break;
      }
    };
  }
  async function страница() {
    const [д, снимок] = await Promise.all([api("/api/tasks"), api("/api/iphone").catch(() => null)]);
    const записи = снимок?.reminders?.items || [];
    let установлен = снимок?.reminders?.exchange;
    try {
      if (установлен) localStorage.setItem("pulse-exchange", "1");
      else установлен = localStorage.getItem("pulse-exchange") === "1";
    } catch {
    }
    const телефон = установлен ? new Map(записи.filter((x) => x.taskId).map((x) => [x.taskId, x])) : null;
    const ids = new Set(Object.keys(разделы).flatMap((k) => д[k] || []).map((x) => x.id));
    const внешние = записи.filter((x) => !x.done && !ids.has(x.taskId));
    const входящие = внешние.length ? карточка("Другие дела", внешние.length, внешние.map((x) => `<div class="quest task-row"><span>${esc(x.title)}<small class="sub">${esc([x.list, x.date && дата(x.date), x.time === "00:00" ? "Время не уточнено" : x.time, ...x.tags.map((t) => "#" + t)].filter(Boolean).join(" · "))}</small></span></div>`).join("")) : "";
    if (!д.today) throw Error("Не удалось загрузить задачи");
    if (!selectedDay || selectedDay < д.date) selectedDay = д.date;
    const форма = `<form class="note-form task-form">
            <input name="title" maxlength="240" required placeholder="Что нужно сделать?" aria-label="Название задачи">
            <label>Срок<input type="date" name="date" value="${selectedDay}"></label>
            <label>Напомнить, МСК<input type="time" name="time"></label>
            <label>Повтор<select class="fin-select" name="repeat"><option value="">Не повторять</option>${Object.entries(частота).map(([v, n]) => `<option value="${v}">${n}</option>`).join("")}</select></label>
            <button class="dc-btn" type="submit" id="task-save">Добавить</button>
            <span id="task-edit" hidden><button type="button" class="dc-btn ghost small" data-action="cancel">Отмена</button>
            <button type="button" class="link" data-action="delete">Удалить</button></span>
        </form><p class="dc-muted note">После выполнения дела с повтором появится следующее. Очисти дату для задачи без срока. Если указать время, напоминание появится в открытом Пульсе.</p>`;
    const списки = Object.entries(разделы).map(([k, имя]) => {
      const список2 = д[k];
      if (!список2.length && k !== "today") return "";
      const тело = список2.map((x) => строка(x, k, false, телефон, снимок?.reminders?.unified)).join("") || '<div class="empty">На сегодня всё свободно.</div>';
      return k === "done" ? `<details class="dc-card"><summary>Выполнено · ${список2.length}</summary>${тело}</details>` : карточка(имя, список2.length, тело);
    }).join("");
    function render() {
      const bar = $("task-days"), body = $("task-schedule");
      const tomorrow = nextDate(д.date);
      bar.querySelectorAll("[data-day]").forEach((b) => b.setAttribute("aria-pressed", String(!all && selectedDay === b.dataset.day)));
      const input = bar.querySelector("[data-pick-day]");
      input.value = input.defaultValue = selectedDay;
      bar.querySelector("[data-action=all]").textContent = all ? "К расписанию" : "Все задачи";
      if (all) {
        body.innerHTML = списки + входящие;
        return;
      }
      const calendar = снимок?.events, range = calendar?.window;
      const available = calendar?.at && (!range || selectedDay >= range.from.slice(0, 10) && selectedDay < range.until.slice(0, 10));
      const rows = timeTable(д, записи, available ? calendar : null, selectedDay);
      const event = ({ item: x, group }) => {
        if (group !== "event" && group !== "phone") return строка(x, group, false, телефон, снимок?.reminders?.unified);
        const when = x.allDay ? "Весь день" : x.date < selectedDay ? "Продолжается" : x.time;
        const end = x.end?.startsWith(selectedDay + "T") ? " — " + x.end.slice(11, 16) : "";
        return `<div class="quest task-row"><span>${esc(x.title)}<small class="sub">${esc([when + end, "Календарь", x.calendar || x.list].filter(Boolean).join(" · "))}</small></span></div>`;
      };
      const late = selectedDay === д.date ? открытые(д, записи).filter((x) => x.item.date && x.item.date < д.date) : [];
      const done = д.done.filter((x) => new Date(x.completed + 108e5).toISOString().slice(0, 10) === selectedDay);
      const extra = д.undated.length + внешние.filter((x) => !x.date).length;
      const heading = selectedDay === д.date ? "Сегодня" : selectedDay === tomorrow ? "Завтра" : дата(selectedDay);
      const content = (available ? "" : '<p class="dc-muted">Нет данных календаря на этот день</p>') + (rows.map(event).join("") || '<p class="dc-muted">Нет запланированных дел</p>') + (done.length ? `<details><summary>Выполнено · ${done.length}</summary>${done.map((x) => строка(x, "done", false, телефон, снимок?.reminders?.unified)).join("")}</details>` : "") + (extra ? `<button class="link task-all" data-action="all">Без срока · ${extra} · Все задачи ›</button>` : "");
      const plan = taskReview(д, снимок);
      const top = plan.items.slice(0, 3).map((x) => {
        const why = x.sync === "Версии различаются" ? "Проверь версии" : x.clash ? "Совпадает со встречей" : x.overdue ? "Срок прошёл" : x.date ? x.time || "Сегодня" : "Без срока";
        const slot = x.slot ? `<button class="link" data-action="edit" data-id="${x.id}" data-slot="${x.slot}">На ${x.slot} ›</button>` : "";
        return `<div class="quest task-row"><span>${x.id ? "№" + x.id + " · " : ""}${esc(x.title)}<small class="sub">${esc(why)}</small></span>${slot}</div>`;
      }).join("");
      const focus = selectedDay === д.date && top ? карточка("С чего начать", "Выполнено · " + plan.done, top + '<small class="sub">' + (!plan.calendar ? "Нет календаря на этот день." : plan.items.some((x) => x.slot) ? "Свободные полчаса по календарю, МСК. Нажми время и проверь срок перед сохранением." : "Свободное время для переноса не предложено.") + "</small>") : "";
      body.innerHTML = focus + (late.length ? карточка("Просрочено", late.length, late.map(event).join("")) : "") + карточка(heading, selectedDay <= tomorrow ? дата(selectedDay) : "", content);
    }
    const days = `<div id="task-days">
            <button class="link" data-action="day" data-day="${д.date}">Сегодня</button>
            <button class="link" data-action="day" data-day="${nextDate(д.date)}">Завтра</button>
            <input type="date" data-pick-day aria-label="Дата расписания" min="${д.date}">
            <button class="link" data-action="all">Все задачи</button></div>`;
    return { заголовок: "Задачи. <span>Личные дела.</span>", панель: [д, снимок], html: `<div id="task-box" class="view">${карточка("Мой план", '<button class="link" data-action="add" aria-expanded="false" aria-controls="task-input">+ Добавить</button>', days + '<div id="task-input" hidden>' + форма + "</div>")}<div id="task-schedule" class="view"></div></div>`, после: () => {
      render();
      подключить(д, снимок?.reminders, render);
    } };
  }
  let номер = 0;
  async function напомнить() {
    if (document.hidden) return;
    const запрос = ++номер;
    const окно = $("task-alert");
    try {
      const список2 = await api("/api/tasks/reminders");
      if (запрос !== номер || !Array.isArray(список2)) return;
      const [x] = список2;
      окно.hidden = !x;
      if (!x) {
        окно.replaceChildren();
        return;
      }
      окно.innerHTML = `<a href="#/tasks"><strong>${дата(x.date)} · ${x.time} МСК</strong> ${esc(x.title)}${список2.length > 1 ? " · ещё " + (список2.length - 1) : ""}</a><button class="dc-btn small">Понятно</button>`;
      окно.querySelector("button").onclick = async () => {
        try {
          const ответ = await отправить("/api/tasks", { action: "dismiss", id: x.id });
          if (ответ.ошибка) alert(ответ.ошибка);
          await напомнить();
        } catch {
          alert("Не удалось скрыть напоминание");
        }
      };
    } catch {
    }
  }
  return { страница, главная, подключить, напомнить };
}
