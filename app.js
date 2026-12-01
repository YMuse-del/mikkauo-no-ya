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
  const codes = [
    "一枚旧邮票",
    "两枚棋子",
    "一张车票",
    "一封旧信",
    "一片封蜡",
    "两张相片",
    "一枚纽扣",
    "一则童话",
  ];
  let place = "alley",
    night = false,
    unlocked = false,
    minute = 36,
    taps = 0,
    enabled = true,
    ctx,
    choice = null,
    filter = 0,
    busy = false,
    readerTop = 0,
    size = 0,
    noticeTimer,
    focusBefore = null;
  function notify(text) {
    $("notice").textContent = text;
    $("notice").classList.add("show");
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(() => $("notice").classList.remove("show"), 1550);
  }
  function audio() {
    if (!enabled) return null;
    try {
      ctx ??= new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state === "suspended") ctx.resume().catch(() => {});
      return ctx;
    } catch {
      return null;
    }
  }
  function tones(notes) {
    const a = audio();
    if (!a) return;
    for (const [hz, delay, decay, vol] of notes) {
      const osc = a.createOscillator(),
        gain = a.createGain(),
        now = a.currentTime + delay;
      osc.type = "sine";
      osc.frequency.value = hz;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(vol, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + decay);
      osc.connect(gain);
      gain.connect(a.destination);
      osc.start(now);
      osc.stop(now + decay + 0.02);
      osc.onended = () => {
        osc.disconnect();
        gain.disconnect();
      };
    }
  }
  function chime() {
    tones([
      [1318.5, 0, 1.25, 0.075],
      [1977, 0.009, 0.8, 0.023],
      [1760, 0.13, 1.35, 0.054],
      [2349, 0.29, 0.94, 0.026],
    ]);
  }
  $("sound").onclick = () => {
    enabled = !enabled;
    $("sound").setAttribute("aria-pressed", String(enabled));
    $("sound").setAttribute("aria-label", (enabled ? "关闭" : "开启") + "风铃音效");
    if (enabled) chime();
  };
  let openBook = null,
    requestedBook = null;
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
  function rememberPage() {
    if (place === "journal" && openBook === "novel" && drawer.classList.contains("open"))
      readerTop = pane.scrollTop;
  }
  function displayBook(id, moveFocus = false) {
    openBook = id;
    drawer.dataset.bookView = id || "catalog";
    catalog.hidden = !!id;
    $("returnBooks").hidden = !id;
    $("novelPage").hidden = id !== "novel";
    $("notesPage").hidden = id !== "notes";
    $("mapPage").hidden = id !== "map";
    pane.scrollTop = id === "novel" ? readerTop : 0;
    if (id === "novel") {
      progress();
      document.querySelector(".clock-tool").classList.add("hint");
      setTimeout(() => document.querySelector(".clock-tool").classList.remove("hint"), 2200);
    }
    if (moveFocus)
      (id ? $("returnBooks") : catalog.querySelector("button")).focus({ preventScroll: true });
  }
  catalog.onclick = (e) => {
    const item = e.target.closest("[data-book]");
    if (item) displayBook(item.dataset.book, true);
  };
  $("returnBooks").onclick = () => {
    rememberPage();
    displayBook(null, true);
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
      displayBook(requestedBook);
      requestedBook = null;
    }
    if (!was) $("close").focus({ preventScroll: true });
  }
  function hideDrawer() {
    rememberPage();
    const hadFocus = drawer.contains(document.activeElement);
    drawer.classList.remove("open");
    drawer.setAttribute("aria-hidden", "true");
    drawer.inert = true;
    drawer.setAttribute("inert", "");
    if (hadFocus)
      (focusBefore?.isConnected && focusBefore !== document.body ? focusBefore : room).focus({
        preventScroll: true,
      });
  }
  function locationChanged(id) {
    rememberPage();
    if (id !== "journal") openBook = null;
    place = id;
    choice = null;
    filter = 0;
    for (const a of anchors) {
      if (a.dataset.go === id) a.setAttribute("aria-current", "location");
      else a.removeAttribute("aria-current");
    }
    anchors.find((a) => a.dataset.go === id)?.scrollIntoView({ block: "nearest", inline: "nearest" });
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
    audio();
    window.roomAPI?.go("hall");
  }
  function timeButton() {
    tones([
      [1115, 0, 0.048, 0.045],
      [845, 0.038, 0.033, 0.024],
    ]);
    if (minute >= 39) minute = 36;
    else minute++;
    $("time").textContent = "16:" + minute;
    $("clock").setAttribute("aria-label", "拨动挂钟，16:" + minute);
    window.roomAPI?.clock(minute);
    if (minute === 39) flip();
  }
  function activate(id) {
    if (id.startsWith("book-")) {
      const book = SHELF_BOOKS.find((b) => "book-" + b.id === id);
      if (!book) return;
      if (place === "journal") {
        rememberPage();
        displayBook(book.id, true);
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
    if (id === "clock") {
      timeButton();
      return;
    }
    if (id === "cat") {
      if (++taps === 3) {
        taps = 0;
        flip();
      } else notify(taps === 1 ? "玻璃上传来一声轻响。" : "猫的影子轻轻晃了晃。");
      return;
    }
    if (id === "photo") {
      flip();
      return;
    }
    window.roomAPI?.go(id);
  }
  $("clock").onclick = timeButton;
  $("enter").onclick = enter;
  $("descend").onclick = () => window.roomAPI?.go("hall");
  $("mode").onclick = () => flip();
  $("photo").onclick = () => activate("photo");
  $("lean").onclick = () => {
    $("lean").hidden = true;
    $("photoBack").hidden = false;
    window.roomAPI?.lean();
  };
  function renderTheme() {
    document.body.classList.toggle("night", night);
    $("brand").textContent = night ? "三日鱼侦探事务所" : "三日鱼の屋";
    $("mode").hidden = !unlocked;
    $("mode").textContent = night ? "夜 → 昼" : "昼 → 夜";
    $("mode").setAttribute("aria-label", night ? "切回日间咖啡馆" : "进入夜间事务所");
    $("bio").textContent = night
      ? "只凭客人的几句话，以及一张折旧的商户地图，尤里就能找出被忽略的那个路口。今夜的委托单放在绿罩台灯旁。"
      : "绿色长发垂在深墨绿的围裙上，尤里把白衬衫的袖口挽好。店里只有她一位店员，从第一壶手冲到最后一块蛋糕，都由她照看。";
    $("quote").textContent = night
      ? "“把棋盘翻过来，再从另一边看一次。”"
      : "“如果不急着走，要听一个有点奇怪的童话吗？”";
    $("commission").hidden = !night;
    $("clues").hidden = !night;
    $("tableName").textContent = night ? "棋盘、花瓶与一根红线" : "一份留给熟客的蛋包饭";
    $("tableText").textContent = night
      ? "餐盘原来的位置铺开了一副棋盘。白瓷花瓶压着暗红色的线，黄铜放大镜下，两格棋子之间留着一道空隙。"
      : "番茄酱勾出一个 L 形房间。尤里把抹茶杯放在桌角，桌边与墙壁的窄缝里露出一点相纸的白边。";
    if (places.includes(place)) {
      $("drawerTitle").textContent = titles[place][+night];
      if (place === "cakes") products();
    }
  }
  function flip() {
    if (busy) return;
    busy = true;
    night = !night;
    unlocked = true;
    taps = 0;
    choice = null;
    filter = 0;
    chime();
    $("lightwash").classList.add("play");
    renderTheme();
    window.roomAPI?.theme(night);
    notify(night ? "夜班开始。" : "天亮开店。");
    setTimeout(
      () => {
        $("lightwash").classList.remove("play");
        busy = false;
      },
      matchMedia("(prefers-reduced-motion:reduce)").matches ? 80 : 1200,
    );
  }
  function products() {
    const f = night ? ["全部", "追踪寻物", "逻辑核查", "旧案与书信"] : filters;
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
      if (filter && (night ? [1, 2, 3, 3, 3, 2, 1, 2][i] !== filter : c[1] !== f[filter])) return "";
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
    choice = i;
    products();
    window.roomAPI?.select(i);
    pane.scrollTop = 0;
    if (i !== null) $("allCakes").focus({ preventScroll: true });
  }
  $("filters").onclick = (e) => {
    const v = e.target.closest("[data-filter]");
    if (v) {
      filter = Number(v.dataset.filter);
      products();
    }
  };
  $("products").onclick = (e) => {
    const v = e.target.closest("[data-cake]");
    if (v) select(Number(v.dataset.cake));
  };
  $("allCakes").onclick = () => select(null);
  $("prev").onclick = () => select((choice + 7) % 8);
  $("next").onclick = () => select((choice + 1) % 8);
  $("spin").onclick = () => window.roomAPI?.turn();
  $("stamps").innerHTML = '<i aria-hidden="true"></i>'.repeat(365);
  const frag = document.createDocumentFragment();
  STORY.blocks.forEach((b, i) => {
    const n = document.createElement(b.img ? "img" : "p");
    n.id = "text-" + i;
    if (b.img) {
      n.src = "assets/" + b.img;
      n.loading = "lazy";
      n.alt = b.page === 2 ? "原稿扉页" : "原稿中的现场示意图";
    } else n.textContent = b.p;
    frag.append(n);
  });
  $("story").append(frag);
  for (const [i, t] of STORY.chapters) {
    const o = document.createElement("option");
    o.value = i;
    o.textContent = t;
    $("toc").append(o);
  }
  $("clues").innerHTML =
    "<h3>尤里的幕后批注</h3>" +
    [
      ["商户地图", "把地图旋转半周，两条路线从哪一端数起？"],
      ["两扇校门", "从操场与教学楼各自出发，谁会先到街口？"],
      ["拍立得的背面", "两个人的名字，藏在靠窗桌边那一道窄缝里。"],
    ]
      .map(([a, b]) => "<details><summary>" + a + "</summary><p>" + b + "</p></details>")
      .join("");
  function progress() {
    if (place !== "journal" || openBook !== "novel") return;
    const top = pane.getBoundingClientRect().top + 65;
    let val = STORY.chapters[0][0];
    for (const [idx] of STORY.chapters) {
      if ($("text-" + idx).getBoundingClientRect().top > top) break;
      val = idx;
    }
    $("toc").value = val;
    $("progress").value = pane.scrollTop / Math.max(1, pane.scrollHeight - pane.clientHeight);
  }
  pane.addEventListener("scroll", progress, { passive: true });
  $("toc").onchange = () =>
    $("text-" + $("toc").value).scrollIntoView({
      behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "instant" : "smooth",
      block: "start",
    });
  $("font").onclick = () => {
    size = (size + 1) % 3;
    const px = [17, 20, 23][size];
    drawer.style.setProperty("--reading-size", px + "px");
    $("font").textContent = "Aa " + px;
    progress();
  };
  $("commission").onsubmit = (e) => {
    e.preventDefault();
    const f = e.currentTarget,
      data = Object.fromEntries(new FormData(f));
    if (!data.code.trim() || !data.summary.trim()) {
      $("sent").textContent = "请填写委托代号和事件简述。";
      return;
    }
    try {
      localStorage.setItem(
        "mikkauo.case." + (crypto.randomUUID?.() || Date.now()),
        JSON.stringify({ ...data, created: new Date().toISOString() }),
      );
      f.reset();
      $("sent").classList.remove("sealed");
      void $("sent").offsetWidth;
      $("sent").textContent = "已封存火漆印章，尤里将于今夜审阅。";
      $("sent").classList.add("sealed");
    } catch {
      $("sent").textContent = "此浏览器暂时无法保存，内容已保留在表单中。";
    }
  };
  $("close").onclick = () => window.roomAPI?.close();
  $("reset").onclick = () => window.roomAPI?.reset();
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      e.preventDefault();
      window.roomAPI?.reset();
    }
  });
  for (const b of anchors)
    b.onclick = () => {
      audio();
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
  createRoom({
    activate,
    location: locationChanged,
    chime,
    walking() {
      hideDrawer();
      $("descend").hidden = true;
    },
    entering() {
      hideDrawer();
      $("enter").hidden = true;
    },
  }).catch((err) => {
    console.error("场景初始化失败", err);
    window.roomAPI?.fallbackView();
  });
})();
