/* Keeps the magazine in sync with the shared edition and mounts the tasting turntable on demand. */
"use strict";
const $ = (id) => document.getElementById(id);
const world = window.MikkauoWorld;
const caseMenu = window.CAFE_CASES;
const tastes = ["全部", "招牌经典", "茶香微苦", "果味清爽", "时令限定"];
const copyNodes = [...document.querySelectorAll("[data-copy]")];
const stageHost = $("cake-stage");
const filters = $("cake-filters");
const list = $("cake-list");
const backToSelection = $("back-to-selection");
const narrow = matchMedia("(max-width: 700px)");
function setPicture(image, path) {
  image.parentElement.querySelector("source").srcset = path.replace(/\.webp$/, ".avif");
  image.src = path;
}
let dark;
let filter = 0;
let sample = 0;
let stage;
let albumRequest = 0;
let view = "room";

function sampleCake(i) {
  sample = i;
  const dish = CAFE_MENU[i];
  const special = i === CAFE_MENU.length;
  const name = special ? "安乐椅逻辑推演 · 特别委托" : dish[dark ? 5 : 0];
  $("sample-number").textContent = dark
    ? "CASE " + String(i + 1).padStart(2, "0")
    : String(i + 1).padStart(2, "0") + " / 08";
  $("sample-name").textContent = name;
  $("sample-note").textContent = special
    ? "把最难解释的那一件事写在纸上，放到绿罩台灯旁。"
    : dark
      ? dish[6] + " 暗码：" + caseMenu.codes[i] + "。"
      : dish[3];
  const image = $("cake-preview");
  setPicture(image, dark ? "assets/night.webp" : "assets/menu-cake-" + (i + 1) + ".webp");
  image.alt = dark ? "夜班用的推理物件" : name;
  stage?.select(i % 8, dark);
  for (const button of list.querySelectorAll("button"))
    button.setAttribute("aria-pressed", Number(button.dataset.sample) === i);
  if (dark) $("special").setAttribute("aria-pressed", special);
}

function menu() {
  const labels = dark ? caseMenu.filters : tastes;
  filters.innerHTML = labels
    .map(
      (label, i) =>
        '<button type="button" data-filter="' +
        i +
        '" aria-pressed="' +
        (i === filter) +
        '">' +
        label +
        "</button>",
    )
    .join("");
  const items = [];
  for (const [i, dish] of CAFE_MENU.entries()) {
    if (filter && (dark ? caseMenu.group[i] !== filter : dish[1] !== labels[filter])) continue;
    items.push(
      '<li><button type="button" data-sample="' +
        i +
        '" aria-pressed="' +
        (sample === i) +
        '">' +
        (dark ? "<i>CASE " + String(i + 1).padStart(2, "0") + "</i>" : "") +
        (dark
          ? ""
          : '<picture><source type="image/avif" srcset="assets/menu-cake-' +
            (i + 1) +
            '.avif"><img src="assets/menu-cake-' +
            (i + 1) +
            '.webp" width="320" height="240" alt="" loading="lazy" /></picture>') +
        '<span><span class="cake-line"><b>' +
        dish[dark ? 5 : 0] +
        "</b><i></i><strong>" +
        (dark ? "" : "¥" + dish[4]) +
        "</strong></span><small>" +
        (dark ? caseMenu.codes[i] : dish[1]) +
        "</small></span></button></li>",
    );
  }
  list.innerHTML = items.join("");
  filters.hidden = false;
  $("special").hidden = !dark;
}
function visitSample(i) {
  sampleCake(i);
  if (!narrow.matches) return;
  backToSelection.hidden = false;
  $("sample-name").focus({ preventScroll: true });
  $("tasting-space").scrollIntoView({ block: "start" });
}
backToSelection.addEventListener("click", () => {
  const item = sample === CAFE_MENU.length ? $("special") : list.querySelector("[aria-pressed='true']");
  const destination = item || filters.querySelector("[aria-pressed='true']");
  destination?.focus({ preventScroll: true });
  destination?.scrollIntoView({ block: "center" });
});
filters.addEventListener("click", (event) => {
  const button = event.target.closest("[data-filter]");
  if (!button) return;
  filter = Number(button.dataset.filter);
  menu();
  filters.querySelector('[data-filter="' + filter + '"]').focus({ preventScroll: true });
  const selected = list.querySelector('[aria-pressed="true"]') || list.querySelector("button");
  if (selected) sampleCake(Number(selected.dataset.sample));
});
list.addEventListener("click", (event) => {
  const button = event.target.closest("[data-sample]");
  if (button) visitSample(Number(button.dataset.sample));
});
$("special").addEventListener("click", () => visitSample(CAFE_MENU.length));

const views = {
  room: ["一楼大厅", "从门口看向吧台和书架", "窗边座席、木楼梯和右侧手冲吧台"],
  bay: ["庭院飘窗", "三面玻璃围着一张小圆桌", "三面木格窗围起长椅与圆桌，窗外是庭院"],
  loft: ["二楼阁楼", "在阅读座旁俯看大厅", "二楼阅读桌、木栏杆与楼下的窗边座位"],
};
const film = document.querySelector(".film");
function imagePath(id) {
  return "assets/tour-" + (dark ? (id === "room" ? "night" : id + "-night") : id) + ".webp";
}
async function showView(id) {
  view = id;
  const request = ++albumRequest;
  const photo = $("album-photo");
  const src = imagePath(id);
  const [title, description, alt] = views[id];
  if (photo.getAttribute("src") !== src) {
    const nextPicture = photo.parentElement.cloneNode(true);
    const next = nextPicture.querySelector("img");
    setPicture(next, src);
    next.alt = alt;
    next.loading = "eager";
    try {
      await next.decode();
    } catch {
      if (request !== albumRequest) return;
      // Browsers do not try the fallback automatically when a selected source fails.
      nextPicture.querySelector("source").removeAttribute("srcset");
      try {
        await next.decode();
      } catch {
        if (request === albumRequest) $("album-caption").textContent = "相片暂时无法载入，请再试一次。";
        return;
      }
    }
    if (request !== albumRequest) return;
    next.classList.add("album-new");
    photo.parentElement.replaceWith(nextPicture);
  }
  $("album-caption").textContent = title + " · " + (dark ? "夜景" : description);
  for (const btn of film.querySelectorAll("button"))
    btn.setAttribute("aria-pressed", btn.dataset.view === id);
}
film.hidden = false;
film.addEventListener("click", (event) => {
  const button = event.target.closest("[data-view]");
  if (button) showView(button.dataset.view);
});
function edition(detail) {
  const next = detail.world === "night";
  if (dark === next) return;
  dark = next;
  filter = 0;
  for (const node of copyNodes) node.textContent = CAFE_COPY[node.dataset.copy][+dark];
  const artwork = document.querySelector("[data-cover-night]");
  if (dark) world.loadCover(artwork);
  $("cat-tip")?.replaceChildren(dark ? "它在听雨" : "它在晒太阳");
  for (const button of film.querySelectorAll("button"))
    setPicture(button.querySelector("img"), imagePath(button.dataset.view));
  for (const item of document.querySelectorAll(".contents details")) item.open = false;
  menu();
  sampleCake(Math.min(sample, 7));
  showView(view);
}
edition(world.get());
world.subscribe(edition);

if ("IntersectionObserver" in window) {
  const lazyStage = new IntersectionObserver(async ([visible]) => {
    if (!visible.isIntersecting) return;
    lazyStage.disconnect();
    try {
      const module = await import("./assets/js/cake-stage.js");
      stage = await module.mount(stageHost);
      if (stage) {
        stage.select(sample % 8, dark);
        document.querySelector(".stage-help").hidden = false;
      }
    } catch {}
  });
  lazyStage.observe(stageHost);
}

const mobile = $("mobile-nav");
const opener = document.querySelector(".mobile-menu");
const compactNavigation = matchMedia("(max-width: 930px)");
let menuDestination;
opener.addEventListener("click", () => mobile.showModal());
mobile.addEventListener("click", (event) => {
  const control = event.target.closest("a,.close-mobile");
  if (!control) return;
  const hash = control.getAttribute("href");
  if (hash?.startsWith("#")) {
    const section = $(hash.slice(1));
    menuDestination = section?.querySelector("h2") || section;
  }
  mobile.close();
});
mobile.addEventListener("close", () => {
  if (menuDestination) {
    menuDestination.tabIndex = -1;
    menuDestination.focus({ preventScroll: true });
    menuDestination = undefined;
  } else if (compactNavigation.matches) opener.focus({ preventScroll: true });
});
compactNavigation.addEventListener("change", ({ matches }) => {
  if (!matches && mobile.open) mobile.close();
});
const masthead = document.querySelector(".masthead");
const rail = document.querySelector(".folio-rail");
const spreads = [...document.querySelectorAll("[data-folio]")];
let scrollPending;
function bookmark() {
  scrollPending = false;
  masthead.classList.toggle("condensed", scrollY > 52);
  const section =
    spreads.findLast((el) => el.getBoundingClientRect().top <= innerHeight * 0.44) || spreads[0];
  rail.querySelector("span").textContent = section.dataset.folio;
  rail.querySelector("small").textContent =
    section.id === "cover" ? "封面" : section.querySelector("h2").textContent;
  for (const link of document.querySelectorAll(".desktop-nav a,#mobile-nav a")) {
    if (link.hash === "#" + section.id) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  }
}
addEventListener(
  "scroll",
  () => {
    if (!scrollPending) {
      scrollPending = true;
      requestAnimationFrame(bookmark);
    }
  },
  { passive: true },
);
world.subscribe(bookmark);
bookmark();
let tourWarmed = false;
function warmTour(event) {
  if (tourWarmed || navigator.connection?.saveData) return;
  const link = event.target.closest?.('a[href="tour.html"]');
  if (!link) return;
  tourWarmed = true;
  for (const href of ["assets/vendor/three/three.fast.js", "assets/js/tour-scene.js"]) {
    const hint = document.createElement("link");
    hint.rel = "modulepreload";
    hint.href = href;
    document.head.append(hint);
  }
}
document.addEventListener("pointerover", warmTour, { passive: true });
document.addEventListener("focusin", warmTour);
document.addEventListener("pointerdown", warmTour, { passive: true });
$("attendance-stamps").innerHTML = '<i aria-hidden="true"></i>'.repeat(365);
window.mountCafeWeather($("cover-air"));
if (location.protocol === "https:" && "serviceWorker" in navigator) {
  addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {}), {
    once: true,
  });
}
