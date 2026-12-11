/* Start the compact scene first; decorative artwork and postprocessing do not gate entry. */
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
performance.mark("tour-load-start");
const query = new URL(location.href).searchParams;
const textOnly = query.get("view") === "text";
if (textOnly) {
  if (status) status.textContent = "正在准备店内图册。";
  if (textLink) textLink.hidden = true;
} else {
  try {
    const preload = document.createElement("link");
    preload.rel = "modulepreload";
    preload.href = new URL("assets/vendor/three/three.fast.js", base);
    document.head.append(preload);
    const scene = import("./tour-scene.js");
    const signs = "三日鱼の屋咖啡今日手冲营业时间夜班委托书架";
    const font = document.fonts?.load("600 20px 'Mikkauo Song'", signs).catch(() => {});
    await scene;
    report(0.46);
    // A late or blocked font server must not hold the 3D entrance indefinitely.
    if (font) await Promise.race([font, new Promise((resolve) => setTimeout(resolve, 700))]);
    report(0.8);
  } catch (error) {
    console.info("图文模式：3D 资源暂时不可用。", error);
    window.Miniature = null;
  }
}
// The same controller and room API drive WebGL and the illustrated fallback.
try {
  if (!window.createRoom) await loadScript("room.js");
  await loadScript("app.js");
  await window.MikkauoTourReady;
  if (!window.roomAPI) throw new Error("Tour controller did not initialize");
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  report(1);
  root.dataset.tourReady = "true";
  performance.mark("tour-interactive");
  performance.measure("tour-entry", "tour-load-start", "tour-interactive");
  const wantsEffects =
    !textOnly &&
    !window.roomAPI.isFlat &&
    query.get("quality") !== "low" &&
    (["high", "mid"].includes(query.get("quality")) || matchMedia("(min-width:741px)").matches);
  if (wantsEffects) {
    const enhance = () =>
      import("./render-effects.js")
        .then((module) => window.roomAPI.installEffects?.(module.createTourEffects))
        .catch(() => {});
    if ("requestIdleCallback" in window) requestIdleCallback(enhance, { timeout: 2500 });
    else setTimeout(enhance, 600);
  }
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
