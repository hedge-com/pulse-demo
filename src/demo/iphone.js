const число = (s) => s.split("-").reverse().join(".");
export const командаЗадачи = () => "#/tasks";
export const передать = () => "#/tasks";
export function экранТелефона({ esc }) {
  const когда = (ms) => new Date(ms).toLocaleString("ru-RU", { timeZone: "Europe/Moscow", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  const запись = (x) => {
    const детали = [
      x.calendar || x.list,
      x.date && число(x.date),
      x.allDay ? "Весь день" : x.time,
      x.end && !x.allDay && "до " + x.end.slice(11)
    ].filter(Boolean).join(" · ");
    return `<div class="quest task-row"><span>${esc(x.title)}<small class="sub">${esc(детали)}</small></span></div>`;
  };
  return { когда, запись };
}
