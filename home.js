"use strict";

const dessertTemplate = document.getElementById("dessert-card");
const dessertList = document.getElementById("dessert-list");
const desserts = document.createDocumentFragment();
CAFE_MENU.forEach(([name, , , tastingNote, price], index) => {
  const card = dessertTemplate.content.cloneNode(true);
  card.querySelector("img").src = "assets/cake-" + (index + 1) + ".webp";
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
