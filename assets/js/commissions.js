/* The shop and the 3D counter share the same locally sealed case files. */
(() => {
  const prefix = "mikkauo.case.";
  function refresh() {
    const cases = [];
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key?.startsWith(prefix)) continue;
        try {
          const item = JSON.parse(localStorage.getItem(key));
          if (typeof item?.code === "string") cases.push(item);
        } catch {}
      }
    } catch {}
    function timestamp(item) {
      const saved = item.date ?? item.created ?? item.at;
      const time = typeof saved === "number" ? new Date(saved).valueOf() : Date.parse(saved);
      return Number.isFinite(time) ? time : null;
    }
    cases.sort((a, b) => (timestamp(b) ?? -Infinity) - (timestamp(a) ?? -Infinity));
    for (const form of document.querySelectorAll("[data-commission]")) {
      const history = form.querySelector("details");
      history.querySelector("summary").textContent = "已封存的委托 " + cases.length + " 份";
      history.querySelector("ul").replaceChildren(
        ...cases.map((item) => {
          const row = document.createElement("li");
          const time = timestamp(item);
          row.textContent =
            item.code + (time === null ? "" : " · " + new Date(time).toLocaleDateString("zh-CN"));
          return row;
        }),
      );
    }
  }
  document.addEventListener("submit", (event) => {
    const form = event.target.closest("[data-commission]");
    if (!form) return;
    event.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    const status = form.querySelector("output");
    data.code = data.code.trim();
    data.summary = data.summary.trim();
    if (!data.code || !data.summary) {
      status.textContent = "请填写委托代号和事件简述。";
      return;
    }
    try {
      data.date = new Date().toISOString();
      localStorage.setItem(prefix + (crypto.randomUUID?.() || Date.now()), JSON.stringify(data));
    } catch {
      status.textContent = "此浏览器暂时无法保存委托。";
      return;
    }
    form.reset();
    status.classList.remove("sealed");
    status.textContent = "已封存火漆印章，尤里将于今夜审阅。";
    requestAnimationFrame(() => status.classList.add("sealed"));
    window.MikkauoSound?.play("seal");
    refresh();
  });
  document.addEventListener("DOMContentLoaded", refresh);
  addEventListener("pageshow", refresh);
  addEventListener("storage", (event) => {
    if (!event.key || event.key.startsWith(prefix)) refresh();
  });
})();
