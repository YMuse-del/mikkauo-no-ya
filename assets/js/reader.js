/* Shared, keyboard-accessible reading room. The novel data loads on demand. */
(() => {
  const assets = new URL("../", document.currentScript.src);
  const memoryKey = "mikkauo.reader.v1";
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const books = {
    novel: { title: "女仆咖啡厅事件", credit: "伏虞 著" },
    notes: { title: "天长地久有时尽", credit: "窗边随笔" },
    map: { title: "风雨路散步图", credit: "街区手绘本" },
  };
  // These indices point at the original blocks; annotation copy lives outside the manuscript.
  const annotations = {
    188: ["商户地图", "把地图旋转半周，两条路线从哪一端数起？"],
    208: ["两扇校门", "从操场与教学楼各自出发，谁会先到街口？"],
    237: ["拍立得的背面", "两个人的名字，藏在靠窗桌边那一道窄缝里。"],
  };
  const imageSizes = {
    "story-2-0.webp": [867, 1159, "原稿扉页"],
    "story-8-0.webp": [510, 453, "原稿插图一"],
    "story-10-0.webp": [603, 603, "原稿插图二"],
    "story-22-0.webp": [610, 610, "原稿插图三"],
  };
  const paperNames = { washi: "和纸白", oat: "燕麦", dark: "夜读" };
  const typeSizes = [17, 19, 22];
  const remembered = Object.create(null);
  function savedBooks() {
    const result = Object.create(null);
    try {
      const saved = JSON.parse(localStorage.getItem(memoryKey));
      for (const id of Object.keys(books)) {
        if (saved?.[id] && typeof saved[id] === "object" && !Array.isArray(saved[id])) {
          result[id] = saved[id];
        }
      }
    } catch {}
    return result;
  }
  let dialog,
    viewport,
    content,
    list,
    menu,
    openFrom,
    active,
    storyPromise,
    visibleChapter,
    chapterHeadings = [];
  let lastScroll = 0,
    scrollFrame = 0,
    closeAnimation,
    idleSave;
  let blocks = [],
    resume = null;

  function store() {
    if (!active) return;
    try {
      localStorage.setItem(memoryKey, JSON.stringify({ ...savedBooks(), [active.id]: active.prefs }));
    } catch {}
  }
  function story() {
    if (window.STORY) return Promise.resolve(window.STORY);
    return (storyPromise ??= new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = new URL("story.js", assets);
      script.onload = () => (window.STORY ? resolve(window.STORY) : reject(new Error("缺少小说数据")));
      script.onerror = () => reject(new Error("小说加载失败"));
      document.head.append(script);
    }).catch((error) => {
      storyPromise = null;
      throw error;
    }));
  }
  const read = (selector) => dialog.querySelector(selector);
  const say = (action) => window.MikkauoSound?.play(action);
  function make(tag, text, className) {
    const element = document.createElement(tag);
    if (text) element.textContent = text;
    if (className) element.className = className;
    return element;
  }
  function image(file, width, height, alt) {
    const img = make("img");
    img.src = new URL(file, assets);
    img.width = width;
    img.height = height;
    img.alt = alt;
    img.loading = "lazy";
    img.decoding = "async";
    if (!file.endsWith(".webp")) return img;
    const source = make("source");
    source.type = "image/avif";
    source.srcset = new URL(file.replace(/\.webp$/, ".avif"), assets);
    const picture = make("picture");
    picture.append(source, img);
    return picture;
  }
  function pdf() {
    const link = make("a", "翻阅原版 PDF ↗", "reader-original");
    link.href = new URL("../女仆咖啡厅事件--终.pdf", assets);
    link.target = "_blank";
    link.rel = "noopener";
    return link;
  }
  function makeDialog() {
    dialog = make("dialog", "", "reading-room");
    dialog.id = "reading-room";
    dialog.setAttribute("aria-labelledby", "reader-title");
    dialog.innerHTML = `<div class="reader-sheet">
      <header class="reader-header">
        <div class="reader-running">
          <span id="reader-title"></span><span data-reader-chapter></span>
          <button type="button" data-reader-action="close" aria-label="合上书" title="合上书" autofocus>×</button>
        </div>
        <div class="reader-tools">
          <button type="button" data-reader-action="contents" aria-expanded="false" aria-controls="reader-contents">目录</button>
          <button type="button" data-reader-action="font" aria-label="切换字号">Aa <span>17</span></button>
          <label>纸色 <select data-reader-paper><option value="washi">和纸白</option><option value="oat">燕麦</option><option value="dark">夜读</option></select></label>
          <button type="button" data-reader-action="annotations" aria-pressed="true" hidden>尤里批注</button>
        </div>
      </header>
      <nav id="reader-contents" aria-label="章节目录" hidden><ol></ol></nav>
      <div class="reader-scroll" tabindex="0" aria-label="阅读正文"><div data-reader-resume hidden></div><article class="reader-text"></article></div>
      <footer class="reader-footer"><progress value="0" max="100" aria-label="阅读进度"></progress><span aria-hidden="true">0%</span></footer>
    </div>`;
    document.body.append(dialog);
    viewport = read(".reader-scroll");
    content = read(".reader-text");
    menu = read("#reader-contents");
    list = menu.querySelector("ol");
    if (typeof ResizeObserver === "function") {
      const header = read(".reader-header");
      const tools = read(".reader-tools");
      const resize = new ResizeObserver(() => {
        if (!dialog.open) return;
        dialog.style.setProperty("--reader-header-height", header.offsetHeight + "px");
        dialog.style.setProperty("--reader-tools-height", tools.offsetHeight + "px");
      });
      resize.observe(header);
      resize.observe(tools);
    }
    dialog.addEventListener("click", onClick);
    dialog.addEventListener("keydown", onKey);
    dialog.addEventListener("cancel", (event) => {
      event.preventDefault();
      if (!menu.hidden) showMenu(false);
      else close();
    });
    dialog.addEventListener("close", () => {
      dialog.classList.remove("reader-opening", "reader-closing", "reader-toolbar-hidden");
      clearTimeout(idleSave);
      active = null;
      if (openFrom?.isConnected) openFrom.focus({ preventScroll: true });
    });
    viewport.addEventListener(
      "scroll",
      () => {
        const next = viewport.scrollTop;
        if (Math.abs(next - lastScroll) > 3) {
          dialog.classList.toggle("reader-toolbar-hidden", next > 180 && next > lastScroll);
          lastScroll = next;
        }
        if (!scrollFrame) scrollFrame = requestAnimationFrame(refreshProgress);
        clearTimeout(idleSave);
        idleSave = setTimeout(store, 300);
      },
      { passive: true },
    );
    read("[data-reader-paper]").addEventListener("change", (event) => {
      active.prefs.paper = event.target.value;
      applyPrefs();
      store();
    });
  }
  function applyPrefs() {
    const { paper, font } = active.prefs;
    dialog.dataset.paper = paper;
    dialog.style.setProperty("--reader-type-size", typeSizes[font] + "px");
    read("[data-reader-paper]").value = paper;
    read('[data-reader-action="font"] span').textContent = typeSizes[font];
  }
  function annotationsMode() {
    if (!active) return;
    const available = active.id === "novel" && window.MikkauoWorld?.get().world === "night";
    const button = read('[data-reader-action="annotations"]');
    const show = available && active.prefs.annotations !== false;
    button.hidden = !available;
    button.setAttribute("aria-pressed", String(show));
    dialog.dataset.annotations = show ? "yes" : "no";
  }
  function titlePage(book, novel = false) {
    const title = make("section", "", "reader-titlepage");
    if (novel) title.append(image("cover.webp", 900, 1277, "原书彩色封面"));
    title.append(make("h1", book.title), make("p", book.credit, "reader-credit"));
    return title;
  }
  function illustration(block, index) {
    const [width, height, caption] = imageSizes[block.img] || [600, 600, "原稿插图"];
    const figure = make("figure", "", "reader-illustration");
    const button = make("button");
    button.type = "button";
    button.dataset.readerZoom = "";
    button.setAttribute("aria-label", "放大" + caption);
    button.setAttribute("aria-pressed", "false");
    button.append(image(block.img, width, height, caption));
    figure.dataset.block = index;
    figure.append(button, make("figcaption", caption));
    return figure;
  }
  function annotation(index, [title, note]) {
    const aside = make("aside", "", "reader-annotation");
    const card = make("div", "", "reader-annotation-card");
    card.id = "reading-note-" + index;
    card.append(make("strong", title), make("p", note));
    const button = make("button", "", "reader-annotation-toggle");
    button.type = "button";
    button.dataset.readerNote = "";
    button.setAttribute("aria-label", "查看尤里批注：" + title);
    button.setAttribute("aria-expanded", "false");
    button.setAttribute("aria-controls", card.id);
    aside.append(button, card);
    return aside;
  }
  function renderNovel(data) {
    const manuscript = document.createDocumentFragment();
    const chapters = new Map(data.chapters.map(([index, name], ordinal) => [index, { name, ordinal }]));
    for (const [index, block] of data.blocks.entries()) {
      const chapter = chapters.get(index);
      if (chapter) {
        const leaf = make("section", "", "reader-leaf");
        leaf.dataset.readerLeaf = index;
        leaf.tabIndex = -1;
        const number = make("span", "壹贰叁肆伍陆柒捌"[chapter.ordinal] || String(chapter.ordinal + 1));
        number.setAttribute("aria-hidden", "true");
        leaf.append(number, make("h2", chapter.name));
        chapterHeadings.push({ index, name: chapter.name, leaf });
        manuscript.append(leaf);
      }
      const node = block.img ? illustration(block, index) : make("p", block.p, "reader-paragraph");
      node.dataset.block = index;
      if (block.p?.startsWith("【")) node.classList.add("reader-dialogue");
      blocks.push(node);
      if (annotations[index]) {
        const anchor = make("div", "", "reader-note-anchor");
        anchor.append(node, annotation(index, annotations[index]));
        manuscript.append(anchor);
      } else manuscript.append(node);
    }
    const end = make("div", "", "reader-endpage");
    end.append(image("back.webp", 900, 1200, "原书封底"), pdf());
    content.append(manuscript, end);
    for (const [index, name] of data.chapters) {
      const row = make("li");
      const jump = make("button", name);
      jump.type = "button";
      jump.dataset.readerJump = index;
      row.append(jump);
      list.append(row);
    }
  }
  function renderShort(id) {
    if (id === "notes") {
      const text =
        "雨滴顺着遮雨篷的布纹往下走。尤里把最后一只杯子倒扣在布巾上，等了片刻，又把窗推开了一指宽。巷口的自行车铃已经能听清了。";
      const paragraph = make("p", text, "reader-paragraph");
      paragraph.dataset.block = 0;
      content.append(paragraph);
      blocks.push(paragraph);
    } else {
      const map = make("figure", "", "reader-map");
      map.append(
        image(
          "walk-map.svg",
          480,
          370,
          "风雨路手绘地图，从美食街入口向东，在第三个路口左转，沿小巷走到三日鱼の屋",
        ),
        make("figcaption", "从美食街入口走到第三个路口，左转进巷。走到尽头就能看见木招牌。"),
      );
      content.append(map);
    }
  }
  // DOM positions stay valid after changing type or loading an illustration.
  function passed(items, element, cutoff) {
    let start = 0,
      end = items.length;
    while (start < end) {
      const mid = Math.floor((start + end) / 2);
      if (element(items[mid]).getBoundingClientRect().top <= cutoff) start = mid + 1;
      else end = mid;
    }
    return items[start - 1];
  }
  function refreshProgress() {
    scrollFrame = 0;
    if (!active) return;
    const cutoff = viewport.getBoundingClientRect().top + Math.min(100, viewport.clientHeight / 4);
    const chapter = passed(chapterHeadings, (item) => item.leaf, cutoff);
    visibleChapter = chapter?.index;
    read("[data-reader-chapter]").textContent = chapter?.name || books[active.id].credit;
    for (const item of list.querySelectorAll("button")) {
      if (Number(item.dataset.readerJump) === chapter?.index)
        item.setAttribute("aria-current", "location");
      else item.removeAttribute("aria-current");
    }
    const total = viewport.scrollHeight - viewport.clientHeight;
    const progress = Math.round(
      total > 0 ? Math.min(1, Math.max(0, viewport.scrollTop / total)) * 100 : 0,
    );
    read("progress").value = progress;
    read(".reader-footer span").textContent = progress + "%";
    if (active.ready && resume === null) {
      const block = passed(blocks, (item) => item, cutoff);
      active.prefs.chapter = chapter?.index ?? null;
      active.prefs.block = block ? Number(block.dataset.block) : null;
    }
  }
  function offerResume(bookState) {
    const prompt = read("[data-reader-resume]");
    const saved = bookState.prefs;
    if (!Number.isInteger(saved.block) && !Number.isInteger(saved.chapter)) return;
    const chapter = chapterHeadings.find((item) => item.index === saved.chapter);
    resume = { block: saved.block, chapter };
    const label = chapter ? "从「" + chapter.name + "」继续读？" : "继续上次的阅读？";
    const continued = make("button", "继续");
    const restart = make("button", "从头");
    continued.type = restart.type = "button";
    continued.dataset.readerAction = "continue";
    restart.dataset.readerAction = "restart";
    prompt.replaceChildren(make("p", label), continued, restart);
    prompt.hidden = false;
  }
  function dismissResume() {
    resume = null;
    read("[data-reader-resume]").hidden = true;
  }
  function jump(index) {
    const head = chapterHeadings.find((item) => item.index === index);
    if (!head) return;
    dismissResume();
    showMenu(false, false);
    active.prefs.chapter = head.index;
    active.prefs.block = head.index;
    head.leaf.focus({ preventScroll: true });
    head.leaf.scrollIntoView({ block: "start", behavior: reduced.matches ? "instant" : "smooth" });
    say("page");
    store();
  }
  function showMenu(show, restoreFocus = true) {
    const button = read('[data-reader-action="contents"]');
    if (button.hidden) return;
    menu.hidden = !show;
    dialog.classList.toggle("reader-menu-open", show);
    button.setAttribute("aria-expanded", String(show));
    if (show) (menu.querySelector('[aria-current="location"]') || menu.querySelector("button"))?.focus();
    else if (restoreFocus) button.focus();
  }
  function onClick(event) {
    const action = event.target.closest("[data-reader-action]")?.dataset.readerAction;
    const chapter = event.target.closest("[data-reader-jump]");
    if (chapter) {
      jump(Number(chapter.dataset.readerJump));
      return;
    }
    const zoom = event.target.closest("[data-reader-zoom]");
    if (zoom) {
      const expanded = zoom.closest("figure").classList.toggle("reader-expanded");
      zoom.setAttribute("aria-pressed", String(expanded));
      zoom.setAttribute("aria-label", (expanded ? "缩小" : "放大") + zoom.querySelector("img").alt);
      return;
    }
    const note = event.target.closest("[data-reader-note]");
    if (note) {
      note.setAttribute("aria-expanded", String(note.getAttribute("aria-expanded") !== "true"));
      return;
    }
    switch (action) {
      case "close":
        close();
        break;
      case "contents":
        showMenu(menu.hidden);
        break;
      case "font":
        active.prefs.font = (active.prefs.font + 1) % typeSizes.length;
        applyPrefs();
        store();
        break;
      case "annotations":
        active.prefs.annotations = active.prefs.annotations === false;
        annotationsMode();
        store();
        break;
      case "continue": {
        const target =
          resume?.chapter?.leaf && resume.block === resume.chapter.index
            ? resume.chapter.leaf
            : blocks[resume?.block] || resume?.chapter?.leaf;
        dismissResume();
        viewport.focus({ preventScroll: true });
        target?.scrollIntoView({ block: "start" });
        break;
      }
      case "restart":
        dismissResume();
        viewport.scrollTop = 0;
        viewport.focus({ preventScroll: true });
        refreshProgress();
        store();
        break;
    }
  }
  function onKey(event) {
    // Native dialog handles Esc. Stop the underlying tour's window-level key handlers.
    event.stopPropagation();
    if (
      event.ctrlKey ||
      event.altKey ||
      event.metaKey ||
      event.target.matches("select, input, textarea")
    )
      return;
    const key = event.key.toLowerCase();
    if (key === "t") {
      event.preventDefault();
      showMenu(menu.hidden);
    } else if ((key === "[" || key === "]") && chapterHeadings.length) {
      event.preventDefault();
      const current = chapterHeadings.findIndex((item) => item.index === visibleChapter);
      const next = current + (key === "[" ? -1 : 1);
      jump(chapterHeadings[Math.max(0, Math.min(chapterHeadings.length - 1, next))].index);
    } else if (["arrowdown", "arrowup", "pagedown", "pageup"].includes(key) && menu.hidden) {
      event.preventDefault();
      const amount = key.startsWith("page") ? viewport.clientHeight * 0.9 : 56;
      viewport.scrollBy({
        top: amount * (key.endsWith("up") ? -1 : 1),
        behavior: reduced.matches ? "instant" : "smooth",
      });
    }
  }
  function close() {
    if (!dialog?.open || closeAnimation) return;
    refreshProgress();
    store();
    if (reduced.matches) {
      dialog.close();
      return;
    }
    dialog.classList.add("reader-closing");
    closeAnimation = setTimeout(() => {
      closeAnimation = null;
      dialog.close();
    }, 180);
  }
  async function open(id, trigger = document.activeElement) {
    if (!books[id] || active || dialog?.open) return;
    if (!dialog) makeDialog();
    openFrom = trigger;
    const prefs = (remembered[id] = savedBooks()[id] ?? remembered[id] ?? {});
    if (!Object.hasOwn(paperNames, prefs.paper)) prefs.paper = "washi";
    if (!Number.isInteger(prefs.font) || !typeSizes[prefs.font]) prefs.font = 0;
    const session = (active = { id, prefs, ready: false });
    chapterHeadings = [];
    visibleChapter = undefined;
    blocks = [];
    dismissResume();
    list.replaceChildren();
    menu.hidden = true;
    dialog.classList.remove("reader-menu-open");
    const toc = read('[data-reader-action="contents"]');
    toc.hidden = true;
    toc.setAttribute("aria-expanded", "false");
    const book = books[id];
    content.replaceChildren();
    content.append(titlePage(book, id === "novel"));
    read("#reader-title").textContent = book.title;
    applyPrefs();
    annotationsMode();
    const edge = trigger?.getBoundingClientRect();
    dialog.style.setProperty(
      "--reader-origin",
      edge
        ? (100 * (edge.left + edge.width / 2)) / innerWidth +
            "% " +
            (100 * (edge.top + edge.height / 2)) / innerHeight +
            "%"
        : "center center",
    );
    dialog.classList.add("reader-opening");
    dialog.showModal();
    viewport.scrollTop = lastScroll = 0;
    say("page");
    if (id !== "novel") {
      renderShort(id);
      offerResume(session);
      session.ready = true;
      refreshProgress();
      return;
    }
    const loading = make("p", "正在翻开原稿…", "reader-load-error");
    loading.setAttribute("role", "status");
    content.append(loading);
    try {
      const data = await story();
      if (active !== session || !dialog.open) return;
      loading.remove();
      renderNovel(data);
      toc.hidden = false;
      window.MikkauoWorld?.markRead();
      offerResume(session);
      session.ready = true;
    } catch {
      if (active !== session || !dialog.open) return;
      loading.remove();
      content.append(make("p", "小说暂时无法载入。你可以翻阅原版。", "reader-load-error"), pdf());
    }
    refreshProgress();
  }
  document.addEventListener("click", (event) => {
    const button = event.target.closest("[data-read]");
    if (!button || !books[button.dataset.read]) return;
    event.preventDefault();
    open(button.dataset.read, button);
  });
  window.MikkauoReader = {
    open,
    close,
    get isOpen() {
      return Boolean(dialog?.open);
    },
  };
  window.MikkauoWorld?.subscribe(annotationsMode);
})();
