/* Load the local Three.js modules before the legacy geometry factories and tour controller. */
const root = document.documentElement;
const progress = document.getElementById("tour-progress");
const status = document.getElementById("tour-load-status");
const textLink = document.getElementById("text-tour-link");
const base = new URL("../../", import.meta.url);
const loadScript = (name) =>
  new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = new URL(name, base);
    script.onload = resolve;
    script.onerror = reject;
    document.head.append(script);
  });
function report(value) {
  if (progress) progress.value = value;
}
// Give the entrance screen one paint before fetching the 3D runtime and artwork.
await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
report(0.08);
const query = new URL(location.href).searchParams;
const textOnly = query.get("view") === "text";
if (textOnly) {
  if (status) status.textContent = "正在准备店内图册。";
  if (textLink) textLink.hidden = true;
} else {
  try {
    const [three] = await Promise.all([
      import("three"),
      loadScript("assets/interior-art.js"),
      loadScript("assets/novel-jacket.js"),
    ]);
    window.THREE = three;
    report(0.46);
    const faces = [
      "400 20px 'Mikkauo Song'",
      "600 28px 'Mikkauo Song'",
      "500 20px 'Cormorant Garamond'",
    ];
    if (document.fonts) {
      const signs =
        (window.CAFE_MENU || []).map((row) => row[0] + row[5]).join("") +
        (window.SHELF_BOOKS || []).map((volume) => volume.title + volume.credit).join("") +
        "三日鱼の屋咖啡今日手冲预约营业营业时间年月夜班委托书架风雨路抹茶栗子风铃店藏全勤值班";
      await Promise.allSettled(faces.map((face) => document.fonts.load(face, signs)));
      await document.fonts.ready;
    }
    await loadScript("stage.js");
    await Promise.all([loadScript("surfaces.js"), loadScript("interior.js")]);
    await loadScript("shop.js");
    const wantsEffects =
      ["high", "mid"].includes(query.get("quality")) ||
      (query.get("quality") !== "low" && matchMedia("(min-width:741px)").matches);
    if (wantsEffects) {
      window.createTourEffects = (
        await import("./render-effects.js").catch(() => ({}))
      ).createTourEffects;
    }
    report(0.8);
  } catch (error) {
    console.info("图文模式：3D 资源暂时不可用。", error);
    window.Miniature = null;
  }
}
// The same controller and room API drive WebGL and the illustrated fallback.
try {
  await loadScript("room.js");
  await loadScript("app.js");
  if (!window.roomAPI) throw new Error("Tour controller did not initialize");
  report(1);
  root.dataset.tourReady = "true";
} catch (error) {
  root.dataset.tourFailed = "true";
  if (progress) progress.hidden = true;
  if (status) {
    status.setAttribute("role", "status");
    status.textContent = textOnly ? "图文参观暂时无法打开。" : "参观页暂时无法打开，请试试图文参观。";
  }
  if (textOnly && textLink) {
    textLink.href = new URL("index.html#inside", base);
    textLink.textContent = "打开店内图册";
    textLink.hidden = false;
  }
  console.info("参观页加载中断。", error);
}

// Optional local glTF:
// const { GLTFLoader } = await import("three/addons/loaders/GLTFLoader.js");
// const {scene} = await new GLTFLoader().loadAsync("./assets/models/cake.glb");
// window.roomAPI.installAsset("dessert-0", scene);
