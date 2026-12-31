const NBSP = " ";
const group = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, NBSP);
export function money(v, { currency = "$", cents = true, sign = true } = {}) {
  const neg = v < 0;
  const abs = Math.abs(v);
  const whole = Math.floor(cents ? abs : Math.round(abs));
  const dec = cents ? "," + String(Math.round((abs - whole) * 100)).padStart(2, "0") : "";
  const s = sign ? neg ? "−" : "+" : neg ? "−" : "";
  return `<span class="dc-unit">${s}${currency}</span>${group(whole)}${dec ? `<span class="dc-dec">${dec}</span>` : ""}`;
}
export function percent(v, { digits = 1, sign = false } = {}) {
  const s = v < 0 ? "−" : sign && v > 0 ? "+" : "";
  return `${s}${Math.abs(v).toFixed(digits).replace(".", ",")}<span class="dc-unit">%</span>`;
}
