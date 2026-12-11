"use strict";
(() => {
  const $ = (id) => document.getElementById(id),
    drawer = $("drawer"),
    pane = $("scrollpane"),
    room = $("room");
  const anchors = [...document.querySelectorAll("nav [data-go]")],
    places = ["cakes", "staff", "journal", "table"],
    filters = ["全部", "招牌经典", "茶香微苦", "果味清爽", "时令限定"];
  const titles = {
    cakes: ["今日蛋糕柜", "委托暗码价目表", "PATISSERIE"],
    staff: ["店员手记", "深夜值班手记", "BEHIND THE COUNTER"],
    journal: ["店内书架", "夜班藏书架", "BOOKSHELF"],
    table: ["靠窗木桌", "深夜棋桌", "WINDOW TABLE"],
  };
  const world = window.MikkauoWorld;
  const { codes, filters: caseFilters, group: caseGroups } = window.CAFE_CASES;
  const sound = window.MikkauoSound;
  let place = "alley";
  let night = world.get().world === "night";
  let choice = null,
    filter = 0,
    focusBefore = null,
    requestedBook = null;
  const floorToggle = $("floor-toggle");
  function setMap(open) {
    const floor = $("floorplan");
    if (
      !open &&
      floorToggle.getAttribute("aria-expanded") === "true" &&
      floor.contains(document.activeElement)
    )
      floorToggle.focus({ preventScroll: true });
    floorToggle.setAttribute("aria-expanded", String(open));
    floor.classList.toggle("expanded", open);
    if (open) floor.querySelector("[aria-current]")?.focus({ preventScroll: true });
  }
  floorToggle.onclick = () => setMap(floorToggle.getAttribute("aria-expanded") !== "true");
  const catalog = $("bookList");
  for (const book of SHELF_BOOKS) {
    const button = document.createElement("button");
    button.dataset.book = book.id;
    button.className = "shelf-choice";
    button.style.setProperty("--binding", book.cloth);
    button.innerHTML =
      '<span class="bound-spine" aria-hidden="true"></span><span><strong>' +
      book.title +
      "</strong><small>" +
      book.credit +
      '</small></span><span aria-hidden="true">↗</span>';
    catalog.append(button);
  }
  function displayBook(id) {
    const button = catalog.querySelector('[data-book="' + id + '"]');
    if (button) window.MikkauoReader.open(id, button);
  }
  catalog.onclick = (event) => {
    const button = event.target.closest("[data-book]");
    if (button) displayBook(button.dataset.book);
  };
  function openDrawer(id) {
    const was = drawer.classList.contains("open");
    if (!was) focusBefore = document.activeElement;
    drawer.dataset.place = id;
    drawer.classList.add("open");
    drawer.inert = false;
    drawer.removeAttribute("inert");
    drawer.setAttribute("aria-hidden", "false");
    $("drawerTitle").textContent = titles[id][+night];
    $("folio").textContent = titles[id][2];
    places.forEach((k) => ($(k).hidden = k !== id));
    pane.scrollTop = 0;
    if (id === "journal") {
      const book = requestedBook;
      requestedBook = null;
      if (book) queueMicrotask(() => displayBook(book));
    }
    if (!was) {
      $("close").focus({ preventScroll: true });
      sound.play("drawer");
    }
  }
  function hideDrawer() {
    const hadFocus = drawer.contains(document.activeElement);
    drawer.classList.remove("open");
    drawer.setAttribute("aria-hidden", "true");
    drawer.inert = true;
    drawer.setAttribute("inert", "");
    if (hadFocus)
      (focusBefore?.isConnected && focusBefore !== document.body && focusBefore.getClientRects().length
        ? focusBefore
        : room
      ).focus({
        preventScroll: true,
      });
  }
  function locationChanged(id) {
    place = id;
    choice = null;
    filter = 0;
    for (const a of anchors) {
      if (a.dataset.go === id) a.setAttribute("aria-current", "location");
      else a.removeAttribute("aria-current");
    }
    setMap(false);
    if (id !== "journal") requestedBook = null;
    $("enter").hidden = id !== "alley";
    $("descend").hidden = id !== "loft";
    if (places.includes(id)) {
      if (id === "cakes") products();
      if (id === "table") {
        $("lean").hidden = false;
        $("photoBack").hidden = true;
      }
      openDrawer(id);
    } else hideDrawer();
  }
  function enter() {
    window.roomAPI?.go("hall");
  }
  function activate(id, origin) {
    if (id.startsWith("book-")) {
      const book = SHELF_BOOKS.find((b) => "book-" + b.id === id);
      if (!book) return;
      if (place === "journal") {
        displayBook(book.id);
      } else {
        requestedBook = book.id;
        window.roomAPI?.go("journal");
      }
      return;
    }
    if (id === "door") {
      if (window.roomAPI?.inside) window.roomAPI.go("alley");
      else enter();
      return;
    }
    if (["clock", "cat", "photo"].includes(id)) {
      world.trigger(id, origin);
      return;
    }
    window.roomAPI?.go(id);
  }
  $("enter").onclick = enter;
  $("descend").onclick = () => window.roomAPI?.go("hall");
  $("lean").onclick = () => {
    $("lean").hidden = true;
    $("photoBack").hidden = false;
    window.roomAPI?.lean();
  };
  function renderTheme() {
    $("brand").textContent = CAFE_COPY.brand[+night];
    $("bio").textContent = night
      ? "只凭客人的几句话，以及一张折旧的商户地图，尤里就能找出被忽略的那个路口。今夜的委托单放在绿罩台灯旁。"
      : "绿色长发垂在深墨绿的围裙上，尤里把白衬衫的袖口挽好。店里只有她一位店员，从第一壶手冲到最后一块蛋糕，都由她照看。";
    $("quote").textContent = night
      ? "“把棋盘翻过来，再从另一边看一次。”"
      : "“如果不急着走，要听一个有点奇怪的童话吗？”";
    $("tableName").textContent = night ? "棋盘、花瓶与一根红线" : "一份留给熟客的蛋包饭";
    $("tableText").textContent = night
      ? "餐盘原来的位置铺开了一副棋盘。白瓷花瓶压着暗红色的线，黄铜放大镜下，两格棋子之间留着一道空隙。"
      : "番茄酱勾出一个 L 形房间。尤里把抹茶杯放在桌角，桌边与墙壁的窄缝里露出一点相纸的白边。";
    if (places.includes(place)) {
      $("drawerTitle").textContent = titles[place][+night];
      if (place === "cakes") products();
    }
  }
  world.subscribe((detail) => {
    window.roomAPI?.clock(detail.minute);
    const next = detail.world === "night";
    if (night === next) return;
    night = next;
    choice = null;
    filter = 0;
    renderTheme();
    window.roomAPI?.theme(night);
  });
  function products() {
    const f = night ? caseFilters : filters;
    $("filters").hidden = $("products").hidden = choice !== null;
    $("tasting").hidden = choice === null;
    if (choice !== null) {
      const c = CAFE_MENU[choice];
      $("cakeTitle").textContent = c[night ? 5 : 0];
      $("cakeDesc").textContent = night ? c[6] + " 暗码：" + codes[choice] + "。" : c[3] + "　¥" + c[4];
      $("cakeArt").src = "assets/" + (night ? "night" : "cake-" + (choice + 1)) + ".webp";
      $("cakeArt").hidden = !window.roomAPI?.isFlat;
      $("spin").hidden = night || window.roomAPI?.isFlat;
      return;
    }
    $("filters").innerHTML = f
      .map(
        (v, i) =>
          '<button data-filter="' + i + '" aria-pressed="' + (filter === i) + '">' + v + "</button>",
      )
      .join("");
    $("products").innerHTML = CAFE_MENU.map((c, i) => {
      if (filter && (night ? caseGroups[i] !== filter : c[1] !== f[filter])) return "";
      return (
        '<button class="product" data-cake="' +
        i +
        '">' +
        (night ? "" : '<img src="assets/menu-cake-' + (i + 1) + '.webp" alt="">') +
        "<span><strong>" +
        c[night ? 5 : 0] +
        "</strong><small>" +
        (night ? codes[i] : c[1]) +
        "</small></span><em>" +
        (night ? "0" + (i + 1) : "¥" + c[4]) +
        "</em></button>"
      );
    }).join("");
  }
  function select(i) {
    const previous = choice;
    choice = i;
    products();
    window.roomAPI?.select(i);
    pane.scrollTop = 0;
    if (previous === null && i !== null) $("allCakes").focus({ preventScroll: true });
    if (i === null) {
      const row = $("products").querySelector('[data-cake="' + previous + '"]');
      row?.focus({ preventScroll: true });
      row?.scrollIntoView({ block: "nearest" });
    }
  }
  function pageCake(step) {
    const allowed = CAFE_MENU.flatMap((item, index) =>
      !filter || (night ? caseGroups[index] === filter : item[1] === filters[filter]) ? [index] : [],
    );
    const position = allowed.indexOf(choice);
    select(allowed[(position + step + allowed.length) % allowed.length]);
  }
  $("filters").onclick = (e) => {
    const v = e.target.closest("[data-filter]");
    if (v) {
      filter = Number(v.dataset.filter);
      products();
      $("filters")
        .querySelector('[data-filter="' + filter + '"]')
        .focus({ preventScroll: true });
    }
  };
  $("products").onclick = (e) => {
    const v = e.target.closest("[data-cake]");
    if (v) select(Number(v.dataset.cake));
  };
  $("allCakes").onclick = () => select(null);
  $("prev").onclick = () => pageCake(-1);
  $("next").onclick = () => pageCake(1);
  $("spin").onclick = () => window.roomAPI?.turn();
  $("stamps").innerHTML = '<i aria-hidden="true"></i>'.repeat(365);
  $("close").onclick = () => window.roomAPI?.close();
  $("reset").onclick = () => window.roomAPI?.reset();
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !e.defaultPrevented && !window.MikkauoReader?.isOpen) {
      if (floorToggle.getAttribute("aria-expanded") === "true") {
        setMap(false);
        floorToggle.focus();
        return;
      }
      e.preventDefault();
      if (drawer.classList.contains("open")) window.roomAPI?.close();
      else window.roomAPI?.reset();
    }
  });
  for (const b of anchors)
    b.onclick = () => {
      setMap(false);
      window.roomAPI?.go(b.dataset.go);
    };
  $("still").onclick = () => {
    if (window.roomAPI?.isFlat && !window.roomAPI.inside) enter();
  };
  room.addEventListener(
    "wheel",
    (e) => {
      if (window.roomAPI?.isFlat && !window.roomAPI.inside && e.deltaY > 0) {
        e.preventDefault();
        enter();
      }
    },
    { passive: false },
  );
  renderTheme();
  window.MikkauoTourReady = createRoom({
    activate,
    location: locationChanged,
    chime() {
      sound.play("bell");
    },
    walking() {
      hideDrawer();
      $("descend").hidden = true;
    },
    entering() {
      hideDrawer();
      $("enter").hidden = true;
    },
  })
    .then((api) => {
      api.clock(world.get().minute);
      api.theme(night);
      return api;
    })
    .catch((err) => {
      console.error("场景初始化失败", err);
      window.roomAPI?.fallbackView();
    });
})();
