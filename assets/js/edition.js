/* Shared edition state, clock and world transition. Loaded before either page app. */
(() => {
  const key = "mikkauo.world.v1";
  const triggers = ["clock", "cat", "photo"];
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  function readStoredWorld() {
    try {
      const saved = JSON.parse(localStorage.getItem(key));
      const world = saved?.world === "night" ? "night" : "day";
      const discovered = Array.isArray(saved?.discovered)
        ? triggers.filter((id) => saved.discovered.includes(id))
        : [];
      return {
        world,
        unlocked: world === "night" || saved?.unlocked === true || discovered.length > 0,
        discovered: new Set(discovered),
      };
    } catch {
      return null;
    }
  }
  let state = readStoredWorld() ?? { world: "day", unlocked: false, discovered: new Set() };
  let minute = state.world === "night" ? 39 : 36,
    taps = 0,
    busy = false,
    pendingSync = false,
    timer;
  const get = () => ({ ...state, discovered: new Set(state.discovered), minute });
  function save() {
    try {
      localStorage.setItem(key, JSON.stringify({ ...state, discovered: [...state.discovered] }));
    } catch {}
  }
  function signal(detail = {}) {
    document.documentElement.dataset.world = state.world;
    if (document.body) document.body.dataset.world = state.world;
    dispatchEvent(new CustomEvent("mikkauo:world", { detail: { ...get(), ...detail } }));
  }
  function syncWorld() {
    if (busy) {
      pendingSync = true;
      return;
    }
    const saved = readStoredWorld();
    if (!saved) return;
    const changedWorld = saved.world !== state.world;
    const changedAccess = saved.unlocked !== state.unlocked;
    const changedDiscoveries =
      saved.discovered.size !== state.discovered.size ||
      [...saved.discovered].some((id) => !state.discovered.has(id));
    if (!changedWorld && !changedAccess && !changedDiscoveries) return;
    state = saved;
    if (changedWorld || changedAccess) {
      minute = state.world === "night" ? 39 : 36;
      taps = 0;
    }
    signal(changedWorld ? { via: "sync" } : undefined);
  }
  function note(message) {
    const label = document.querySelector("#notice");
    if (!label) return;
    label.textContent = message;
    label.classList.add("show");
    clearTimeout(timer);
    timer = setTimeout(() => label.classList.remove("show"), 2400);
  }
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  function loadCover(art) {
    for (const source of art.parentElement.querySelectorAll("source[data-srcset]")) {
      source.srcset = source.dataset.srcset;
    }
    if (art.dataset.src && !art.hasAttribute("src")) art.src = art.dataset.src;
  }
  function unlock(via) {
    if (!triggers.includes(via)) return;
    state.unlocked = true;
    state.discovered.add(via);
  }
  async function set(world, { origin, via } = {}) {
    if (busy || world === state.world || !["day", "night"].includes(world)) return;
    if (world === "night" && !state.unlocked && !triggers.includes(via)) return;
    busy = true;
    const first = !state.unlocked;
    unlock(via);
    const x = origin?.clientX || innerWidth / 2,
      y = origin?.clientY || innerHeight / 2;
    const overlay = document.createElement("div");
    overlay.className = "edition-transition";
    overlay.style.setProperty("--origin-x", x + "px");
    overlay.style.setProperty("--origin-y", y + "px");
    overlay.setAttribute("aria-hidden", "true");
    document.body.append(overlay);
    if (!reduced.matches) {
      overlay.append(document.createElement("b"), document.createElement("b"));
      window.MikkauoSound?.play("flip");
    }
    let applied = false;
    const update = () => {
      if (applied) return;
      applied = true;
      state.world = world;
      minute = world === "night" ? 39 : 36;
      taps = 0;
      save();
      signal({ via, phase: performance.now() });
    };
    try {
      const art = document.querySelector(world === "night" ? "[data-cover-night]" : "[data-cover-day]");
      if (art) {
        loadCover(art);
        if (art.decode) await Promise.race([art.decode().catch(() => {}), wait(440)]);
      }
      if (!reduced.matches && document.startViewTransition) {
        await wait(125);
        const tiles = [];
        for (let i = 0; i < 64; i++) {
          const col = i % 8,
            row = Math.floor(i / 8);
          const tile = document.createElement("i");
          tile.style.setProperty(
            "--delay",
            Math.round(
              Math.hypot((col + 0.5) / 8 - x / innerWidth, (row + 0.5) / 8 - y / innerHeight) * 105,
            ) + "ms",
          );
          tile.style.setProperty("--tile", (row + col) % 2 ? "var(--moss)" : "var(--pine)");
          tiles.push(tile);
        }
        overlay.classList.add("board");
        overlay.append(...tiles);
        await wait(265);
        const transition = document.startViewTransition(() => {
          overlay.remove();
          update();
        });
        transition.ready.catch(() => {});
        await transition.finished;
      } else {
        overlay.classList.add(reduced.matches ? "quiet" : "iris");
        await wait(reduced.matches ? 95 : 205);
        update();
        overlay.classList.add("revealed");
        await wait(reduced.matches ? 120 : 400);
      }
    } catch {
      update();
    } finally {
      overlay.remove();
      busy = false;
      if (pendingSync) {
        pendingSync = false;
        syncWorld();
      }
    }
    if (state.world === world) {
      note(first ? "夜班开始。看来你找到了后门。" : world === "night" ? "夜班开始。" : "天亮开店。");
    }
  }
  const toggle = (options) => set(state.world === "day" ? "night" : "day", options);
  function trigger(via, origin) {
    if (busy) return;
    if (via === "clock") {
      window.MikkauoSound?.play("clock");
      if (state.world === "night") return toggle({ via, origin });
      minute++;
      signal({ clockOnly: true });
      if (minute === 39) return toggle({ via, origin });
    }
    if (via === "cat" && ++taps < 3) {
      window.MikkauoSound?.play("clock");
      note(taps === 1 ? "玻璃上传来一声轻响。" : "猫的影子轻轻晃了晃。");
      return;
    }
    if (via === "photo" || via === "cat") return toggle({ via, origin });
  }
  function markRead() {
    try {
      localStorage.setItem("mikkauo.read-intro", "1");
    } catch {}
    for (const hint of document.querySelectorAll("[data-clock-hint]")) {
      hint.textContent = "午后四点三十九分，约好见面的朋友还没有来。";
    }
  }
  function refresh(detail = get()) {
    const night = detail.world === "night";
    for (const clock of document.querySelectorAll("[data-clock]")) {
      clock.querySelector("b").textContent = "16:" + detail.minute;
      clock.setAttribute("aria-label", "拨动挂钟，16:" + detail.minute);
    }
    for (const button of document.querySelectorAll("[data-world-toggle]")) {
      button.hidden = !detail.unlocked;
      button.setAttribute("aria-label", night ? "切回日间咖啡馆" : "进入夜间事务所");
    }
    const status = document.querySelector("[data-world-status]");
    if (status && detail.via) status.textContent = night ? "已切换到夜间事务所" : "已切换到日间咖啡馆";
  }
  window.MikkauoWorld = {
    get,
    set,
    toggle,
    trigger,
    note,
    markRead,
    loadCover,
    unlock(via) {
      unlock(via);
      save();
      signal();
    },
    subscribe(fn) {
      const listener = (event) => fn(event.detail);
      addEventListener("mikkauo:world", listener);
      return () => removeEventListener("mikkauo:world", listener);
    },
  };
  document.addEventListener("click", (event) => {
    const item = event.target.closest("[data-clock], [data-world-toggle], [data-secret]");
    if (!item) return;
    if (item.hasAttribute("data-clock")) trigger("clock", event);
    else if (item.hasAttribute("data-world-toggle")) toggle({ origin: event, via: "seal" });
    else trigger(item.dataset.secret, event);
  });
  addEventListener("mikkauo:world", (event) => refresh(event.detail));
  addEventListener("pageshow", syncWorld);
  addEventListener("storage", (event) => {
    if (!event.key || event.key === key) syncWorld();
  });
  document.addEventListener("DOMContentLoaded", () => {
    signal();
    try {
      if (localStorage.getItem("mikkauo.read-intro")) markRead();
    } catch {}
    setTimeout(() => {
      if (state.unlocked) return;
      try {
        if (localStorage.getItem("mikkauo.clock-hint")) return;
        localStorage.setItem("mikkauo.clock-hint", "1");
      } catch {}
      document.querySelector("[data-clock]")?.classList.add("clock-reminder");
    }, 90000);
  });
})();
