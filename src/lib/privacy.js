const FAKE = "528 417";
const KEY = "dc-hide-sums";
export function maskValue(text) {
  return text.replace(/\d[\d\s.,  ]*\d|\d/g, FAKE);
}
export function hideSums(on, root = document) {
  document.documentElement.classList.toggle("hide-sums", on);
  for (const el of root.querySelectorAll("[data-money]")) {
    if (on) {
      if (el.dataset.moneyReal === void 0) el.dataset.moneyReal = el.innerHTML;
      el.textContent = maskValue(el.textContent);
    } else if (el.dataset.moneyReal !== void 0) {
      el.innerHTML = el.dataset.moneyReal;
      delete el.dataset.moneyReal;
    }
  }
  try {
    localStorage.setItem(KEY, on ? "1" : "0");
  } catch {
  }
}
export function initPrivacy() {
  let on = false;
  try {
    on = localStorage.getItem(KEY) === "1";
  } catch {
  }
  if (on) hideSums(true);
  document.addEventListener("click", (e) => {
    if (e.target.closest("[data-hide-sums]")) hideSums(!document.documentElement.classList.contains("hide-sums"));
  });
  document.addEventListener("keydown", (e) => {
    if (e.shiftKey && e.code === "KeyH" && !/input|textarea/i.test(e.target.tagName)) hideSums(!document.documentElement.classList.contains("hide-sums"));
  });
}
