"use strict";

const dessertTemplate = document.getElementById("dessert-card");
const dessertList = document.getElementById("dessert-list");
const desserts = document.createDocumentFragment();
CAFE_MENU.forEach(([name, , , tastingNote, price], index) => {
  const card = dessertTemplate.content.cloneNode(true);
  card.querySelector("img").src = "assets/menu-cake-" + (index + 1) + ".webp";
  card.querySelector("h3").textContent = name;
  card.querySelector(".price").textContent = "¥" + price;
  card.querySelector("p").textContent = tastingNote;
  desserts.append(card);
});
dessertList.append(desserts);

const categoryControls = document.querySelector(".menu-controls");
const categoryTabs = [...categoryControls.querySelectorAll('[role="tab"]')];

for (const tab of categoryTabs) {
  const panel = document.getElementById(tab.getAttribute("aria-controls"));
  panel.setAttribute("role", "tabpanel");
  panel.setAttribute("aria-labelledby", tab.id);
  panel.tabIndex = 0;
}

function showCategory(selectedTab) {
  for (const tab of categoryTabs) {
    const selected = tab === selectedTab;
    tab.setAttribute("aria-selected", selected);
    tab.tabIndex = selected ? 0 : -1;
    document.getElementById(tab.getAttribute("aria-controls")).hidden = !selected;
  }
}

categoryControls.addEventListener("click", (event) => {
  const tab = event.target.closest('[role="tab"]');
  if (tab) showCategory(tab);
});

categoryControls.addEventListener("keydown", (event) => {
  const current = categoryTabs.indexOf(document.activeElement);
  if (current < 0) return;
  const last = categoryTabs.length - 1;
  const destinations = {
    ArrowLeft: current === 0 ? last : current - 1,
    ArrowRight: current === last ? 0 : current + 1,
    Home: 0,
    End: last,
  };
  if (!Object.hasOwn(destinations, event.key)) return;
  event.preventDefault();
  const tab = categoryTabs[destinations[event.key]];
  showCategory(tab);
  tab.focus();
});

showCategory(categoryTabs[0]);
document.querySelector(".menu-section").classList.add("enhanced");
categoryControls.hidden = false;

const roomViews = {
  room: ["一楼大厅 · 从门口看向吧台和书架", "一楼大厅，左边是窗边座席和木楼梯，右边是手冲吧台"],
  bay: ["庭院飘窗 · 三面玻璃围着一张小圆桌", "三面木格窗围起的长椅与小圆桌，窗外是庭院"],
  loft: ["二楼阁楼 · 在阅读座旁俯看大厅", "二楼阅读桌、木栏杆和楼下的窗边座位"],
};
const albumTabs = document.querySelector(".album-tabs");
let albumPhoto = document.getElementById("album-photo");
let albumRequest = 0;
albumTabs.addEventListener("click", async (event) => {
  const selected = event.target.closest("button[data-view]");
  if (!selected) return;
  const request = ++albumRequest;
  const view = selected.dataset.view;
  const [caption, description] = roomViews[view];
  const label = document.getElementById("album-caption");
  if (selected.getAttribute("aria-pressed") === "true") {
    label.textContent = caption;
    return;
  }
  const nextPhoto = albumPhoto.cloneNode(false);
  nextPhoto.loading = "eager";
  nextPhoto.alt = description;
  nextPhoto.src = "assets/tour-" + view + ".webp";
  try {
    await nextPhoto.decode();
  } catch {
    if (request === albumRequest) label.textContent = "这张图暂时无法载入，请再试一次。";
    return;
  }
  if (request !== albumRequest) return;
  albumPhoto.replaceWith(nextPhoto);
  albumPhoto = nextPhoto;
  label.textContent = caption;
  for (const button of albumTabs.querySelectorAll("button")) {
    button.setAttribute("aria-pressed", button === selected);
  }
});
albumTabs.hidden = false;
