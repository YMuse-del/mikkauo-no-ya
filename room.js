"use strict";
window.createRoom = async function (events) {
  const host = document.querySelector("#room"),
    still = document.querySelector("#still"),
    spots = document.querySelector("#spots");
  const stations = ["alley", "hall", "cakes", "staff", "journal", "table", "bay", "loft"];
  const names = {
    cakes: "蛋糕柜",
    staff: "手冲吧台",
    journal: "店内书架",
    table: "靠窗木桌",
    clock: "老式挂钟",
    photo: "桌缝里的照片",
    cat: "三花猫贴纸",
    bay: "庭院飘窗",
    loft: "登上二楼",
  };
  const caption = {
    cakes: "PATISSERIE",
    staff: "COUNTER",
    journal: "BOOKSHELF",
    table: "WINDOW TABLE",
    clock: "CLOCK",
    photo: "PHOTO",
    cat: "CALICO",
    bay: "BAY WINDOW",
    loft: "LOFT",
  };
  let place = "alley",
    inside = false,
    night = window.MikkauoWorld?.get().world === "night",
    minute = window.MikkauoWorld?.get().minute ?? 36,
    selected = null,
    pending = null,
    returnPose = null,
    flat = true;
  let go3d = null,
    reset3d = null,
    setItem3d = null,
    setNight3d = null,
    setClock3d = null,
    turn3d = null,
    peep3d = null;
  const spotsById = {};
  const svg = "http://www.w3.org/2000/svg";
  const threads = document.createElementNS(svg, "svg");
  threads.classList.add("spot-threads");
  threads.setAttribute("viewBox", "0 0 100 100");
  threads.setAttribute("preserveAspectRatio", "none");
  threads.setAttribute("aria-hidden", "true");
  const wires = Array.from({ length: 4 }, () => {
    const line = document.createElementNS(svg, "line");
    line.setAttribute("vector-effect", "non-scaling-stroke");
    threads.append(line);
    return line;
  });
  threads.setAttribute("hidden", "");
  spots.append(threads);
  function visitSpot(id) {
    if (spotsById[id]) spotsById[id].dataset.visited = "true";
  }
  for (const [id, name] of Object.entries(names)) {
    const b = document.createElement("button");
    b.className = "spot";
    b.hidden = true;
    b.dataset.id = id;
    b.setAttribute("aria-label", name);
    b.innerHTML = "<i></i><span>" + name + "<small>" + caption[id] + "</small></span>";
    b.onclick = (event) => {
      visitSpot(id);
      events.activate(id, event);
    };
    spots.append(b);
    spotsById[id] = b;
  }
  function syncFlat() {
    if (!flat) return;
    host.dataset.view = "text";
    delete host.dataset.quality;
    const interiors = {
      bay: night
        ? ["tour-bay-night", "夜色中的庭院飘窗与纸灯照亮的小圆桌"]
        : ["tour-bay", "三面玻璃飘窗、长椅与小圆桌"],
      loft: night
        ? ["tour-loft-night", "从夜间阁楼的阅读座俯看窗边吊灯与大厅"]
        : ["tour-loft", "二楼阁楼的阅读座位与俯瞰大厅的木栏"],
    };
    const [image, description] =
      interiors[place] ||
      (night ? ["tour-night", "夜间侦探事务所"] : ["tour-room", "三日鱼の屋一楼大厅与木楼梯"]);
    const src = "assets/" + image + ".webp";
    if (still.getAttribute("src") !== src) still.src = src;
    still.alt = description;
    still.hidden = false;
    const notice = document.getElementById("flatNotice");
    notice.hidden = inside && !["hall", "bay", "loft"].includes(place);
    notice.textContent =
      place === "bay"
        ? "庭院飘窗 · 三面玻璃，窗边有带坐垫的长椅。"
        : place === "loft"
          ? "二楼小阁楼 · 两处阅读坐席，栏杆边能俯看一楼。"
          : inside
            ? "图文浏览 · 点击相片标记，或用楼层地图选择位置。"
            : "图文浏览 · 进入后可从地图选择书架、吧台或蛋糕柜。";
    document.getElementById("enter").lastChild.textContent = "进入咖啡馆";
    const coords = {
      cakes: [62.8, 50.7],
      staff: [82.1, 55],
      journal: [47.2, 52.6],
      table: [8.5, 62],
      clock: [53.2, 44.2],
      bay: [27.8, 50.3],
      loft: [31.3, 57.1],
      photo: [7, 67.5],
    };
    const aspect = host.clientWidth / Math.max(1, host.clientHeight);
    const sx = Math.min(1, 1.6 / aspect);
    const sy = Math.min(1, aspect / 1.6);
    for (const [id, b] of Object.entries(spotsById)) {
      b.hidden =
        !inside || !coords[id] || Boolean(interiors[place]) || (id === "photo" && place !== "table");
      if (!coords[id]) continue;
      const x = 50 + (coords[id][0] - 50) * sx,
        y = 50 + (coords[id][1] - 50) * sy;
      b.hidden ||= x < 2 || x > 98 || y < 3 || y > 97;
      b.style.left = x + "%";
      b.style.top = y + "%";
      b.dataset.labelSide = x > 70 ? "left" : "right";
    }
  }
  window.addEventListener("resize", () => {
    if (flat) syncFlat();
  });
  function flatGo(id) {
    inside = id !== "alley";
    place = id;
    visitSpot(id);
    events.location(id);
    syncFlat();
  }
  const api = {
    go(id) {
      if (!stations.includes(id)) return;
      selected = null;
      if (flat) flatGo(id);
      else go3d(id);
    },
    close() {
      if (flat) {
        flatGo(inside ? "hall" : "alley");
        return;
      }
      reset3d(false);
    },
    reset() {
      if (flat) {
        flatGo(inside ? "hall" : "alley");
        return;
      }
      reset3d(true);
    },
    clock(m) {
      minute = m;
      setClock3d?.(m);
    },
    theme(n) {
      night = n;
      setNight3d?.(n);
      syncFlat();
    },
    select(i) {
      if (i !== null && (!Number.isInteger(i) || i < 0 || i >= window.CAFE_MENU.length)) return;
      selected = i;
      setItem3d?.(i);
    },
    turn() {
      turn3d?.();
    },
    lean() {
      peep3d?.();
    },
    fallbackView: syncFlat,
    get isFlat() {
      return flat;
    },
    get current() {
      return place;
    },
    get inside() {
      return inside;
    },
  };
  window.roomAPI = api;
  const options = new URLSearchParams(globalThis.location?.search);
  if (!window.Miniature || options.get("view") === "text") {
    syncFlat();
    return api;
  }
  let r;
  try {
    r = Miniature.renderer();
  } catch {
    r = null;
  }
  if (!r) {
    syncFlat();
    return api;
  }
  r.shadowMap.autoUpdate = false;
  r.shadowMap.needsUpdate = true;
  const T = THREE,
    scene = new T.Scene(),
    cam = new T.PerspectiveCamera(48, 1, 0.085, 48);
  let s;
  try {
    s = buildShop(scene);
  } catch (error) {
    console.info("图文模式：场景资源暂时无法绘制。", error);
    r.dispose?.();
    syncFlat();
    return api;
  }
  const qualityParam = options.get("quality");
  const lockedQuality = ["high", "mid", "low"].includes(qualityParam);
  const maxPixelRatio = { high: 2, mid: 1.5, low: 1 };
  const shadowPixels = { high: 2048, mid: 1024, low: 512 };
  let quality = lockedQuality ? qualityParam : host.clientWidth <= 740 ? "low" : "mid";
  let effects = null;
  try {
    effects = window.createTourEffects?.(r, scene, cam);
  } catch {}
  // Bake the window grid and warm ceiling diffusers once. Their rectangular
  // reflections follow the viewer around the brass and glazed ceramics.
  if (r.isWebGLRenderer) {
    const studio = new T.Scene();
    const shell = new T.Mesh(
      new T.BoxGeometry(9, 6, 10),
      new T.MeshBasicMaterial({
        color: new T.Color().setRGB(0.32, 0.27, 0.21),
        side: T.BackSide,
      }),
    );
    studio.add(shell);
    function card(x, y, z, w, h, yaw, color, pitch = 0) {
      const pane = new T.Mesh(
        new T.PlaneGeometry(w, h),
        new T.MeshBasicMaterial({ color: new T.Color().setRGB(...color), side: T.DoubleSide }),
      );
      pane.position.set(x, y, z);
      pane.rotation.set(pitch, yaw, 0);
      studio.add(pane);
    }
    for (const x of [-2.15, -0.99, 0.17])
      for (const y of [-0.12, 1.08]) card(x, y, 4.84, 1.06, 1.1, 0, [3.7, 3.0, 2.25]);
    for (const z of [-0.78, 0.6, 1.98])
      card(-4.35, 0.75, z, 1.21, 2.03, Math.PI / 2, [1.95, 2.23, 2.15]);
    card(1.7, 2.86, -2.1, 2.25, 0.68, 0, [3.7, 2.55, 1.49], Math.PI / 2);
    const baker = new T.PMREMGenerator(r);
    try {
      const reflections = baker.fromScene(studio, 0.02, 0.05, 18, { size: 128 });
      scene.environment = reflections.texture;
      scene.addEventListener("dispose", () => reflections.dispose());
    } catch {
      // The room still has direct lighting if the renderer cannot bake the reflection map.
    } finally {
      baker.dispose();
      studio.traverse((o) => {
        if (o.isMesh) {
          o.geometry.dispose();
          o.material.dispose();
        }
      });
    }
  }
  const environmentMaterials = new Set(),
    textureLimit = Math.min(8, r.capabilities?.getMaxAnisotropy() || 4);
  s.root.traverse((o) => {
    if (!o.isMesh) return;
    for (const material of [o.material].flat()) {
      if (!material.isMeshStandardMaterial) continue;
      environmentMaterials.add(material);
      for (const map of [material.map, material.bumpMap, material.roughnessMap]) {
        if (map) map.anisotropy = textureLimit;
      }
    }
  });
  let previousEnv = -1;
  const skyDay = new T.Color("#dce4d9"),
    skyNight = new T.Color("#182731");
  const gardenDay = new T.Color("#e8e9d7"),
    gardenNight = new T.Color("#3a5365");
  const sunDay = new T.Color("#ffdfad"),
    moon = new T.Color("#a8c5ed");
  scene.background = skyDay.clone();
  scene.fog = new T.FogExp2(skyDay.clone(), 0.019);
  const hemi = new T.HemisphereLight("#f2e7cf", "#948774", 0.35);
  scene.add(hemi);
  const sun = new T.DirectionalLight("#ffe1ab", 3.15);
  sun.position.set(-11, 7.2, 7.8);
  sun.target.position.set(-1.4, 0.25, -1.6);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(shadowPixels[quality]);
  sun.shadow.radius = 2.3;
  Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 9, bottom: -9, near: 0.1, far: 43 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.00025;
  sun.shadow.normalBias = 0.009;
  scene.add(sun, sun.target);
  function localLight(position, color, intensity, range) {
    const light = new T.PointLight(color, intensity, range, 2);
    light.position.set(...position);
    scene.add(light);
    return light;
  }
  const lights = s.tour.lights;
  const barLight = localLight(lights.bar, "#ffdc9c", 4.7, 6.4);
  const tableLight = localLight(lights.table, "#ffdea7", 3.2, 5.7);
  const caseLight = localLight(lights.cake, "#fff0cf", 4.2, 5.7);
  const shelfLight = localLight(lights.shelf, "#fff0d5", 0.85, 2.05);
  const bayLight = localLight(lights.bay, "#ffc98f", 3.6, 5.4);
  const loftLight = localLight(lights.loft, "#ffda9f", 3.9, 6);
  const desk = new T.SpotLight("#ffca71", 0, 8, 0.85, 0.61, 1.55);
  desk.position.set(...lights.desk);
  desk.target.position.set(...lights.deskTarget);
  desk.castShadow = true;
  desk.shadow.mapSize.set(512, 512);
  desk.shadow.bias = -0.001;
  scene.add(desk, desk.target);
  const street = new T.PointLight("#ffc57e", 0.6, 7);
  street.position.set(2.35, 2.64, 3.77);
  scene.add(street);
  const headlight = localLight([-8.2, 0.66, 0], "#d6e4e6", 0, 7);
  const particles = new Float32Array(82 * 3);
  for (let i = 0; i < 82; i++) {
    const x = (i * 0.319) % 1;
    particles.set(
      [
        -6.2 + 4.4 * x,
        0.6 + 2.2 * (1 - x) + ((i * 0.718) % 1) * 0.48,
        -6.1 + ((i * 0.734) % 1) * 8.3 - 2.2 * x,
      ],
      3 * i,
    );
  }
  const dustGeo = new T.BufferGeometry();
  dustGeo.setAttribute("position", new T.BufferAttribute(particles, 3));
  const dust = new T.Points(
    dustGeo,
    new T.PointsMaterial({
      color: "#ffe8b8",
      map: s.haloMap,
      size: 0.011,
      transparent: true,
      opacity: 0.47,
      depthWrite: false,
    }),
  );
  scene.add(dust);
  function useQuality(level) {
    quality = level;
    host.dataset.quality = level;
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxPixelRatio[level]));
    if (sun.shadow.mapSize.x !== shadowPixels[level]) {
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
      sun.shadow.mapSize.setScalar(shadowPixels[level]);
    }
    const high = level === "high";
    s.shade.transmission = high ? 0.19 : 0;
    s.shade.needsUpdate = true;
    for (const pane of s.rainPanes) pane.visible = high;
    s.windowRays.visible = level !== "low";
    dustGeo.setDrawRange(0, level === "low" ? 41 : 82);
    r.shadowMap.needsUpdate = true;
  }
  useQuality(quality);
  // Batch repeated leaves, spindles and cases without merging movable doors or exhibits.
  function instanceRepeated(parent) {
    parent.updateWorldMatrix(true, true);
    const batches = new Map(),
      inverse = parent.matrixWorld.clone().invert();
    parent.traverse((n) => {
      if (!n.isMesh || n.isInstancedMesh || Array.isArray(n.material) || n.material.transparent) return;
      // Preserve the nearest actionable ancestor when combining repeated shelf details.
      let owner = n.parent;
      while (owner && owner !== parent) {
        if (owner.userData.place) return;
        owner = owner.parent;
      }
      const key = n.geometry.uuid + n.material.uuid + n.castShadow + n.receiveShadow;
      const batch = batches.get(key) || [];
      batch.push(n);
      batches.set(key, batch);
    });
    for (const list of batches.values()) {
      if (list.length < 3) continue;
      const inst = new T.InstancedMesh(list[0].geometry, list[0].material, list.length);
      inst.castShadow = list[0].castShadow;
      inst.receiveShadow = list[0].receiveShadow;
      list.forEach((o, i) => {
        inst.setMatrixAt(i, new T.Matrix4().multiplyMatrices(inverse, o.matrixWorld));
        o.removeFromParent();
      });
      parent.add(inst);
    }
  }
  [
    s.fixed,
    s.meal,
    s.evidence,
    s.hot.journal,
    s.hot.bay,
    s.hot.loft,
    ...s.fittings,
    ...s.pastries,
  ].forEach(instanceRepeated);
  // Fit imported geometry to the original local footprint while keeping the station interactive.
  s.pastries.forEach((object, i) => (s.slots["dessert-" + i] = object));
  const animated = new Set([s.dayCase, s.nightCase, s.letter, s.meal, s.evidence]);
  function slotBounds(target) {
    target.updateWorldMatrix(true, true);
    const bounds = new T.Box3(),
      basis = target.matrixWorld.clone().invert();
    for (const child of target.children) {
      if (animated.has(child)) continue;
      child.traverse((mesh) => {
        if (!mesh.isMesh || !mesh.geometry) return;
        if (mesh.isInstancedMesh) mesh.computeBoundingBox();
        else mesh.geometry.computeBoundingBox();
        const box = mesh.boundingBox || mesh.geometry.boundingBox;
        if (box && !box.isEmpty())
          bounds.union(box.clone().applyMatrix4(basis.clone().multiply(mesh.matrixWorld)));
      });
    }
    return bounds;
  }
  const registeredSlots = new Map();
  function meta(slot) {
    if (!registeredSlots.has(slot) && s.slots[slot]) {
      const target = s.slots[slot],
        bounds = slotBounds(target);
      if (!bounds.isEmpty()) registeredSlots.set(slot, { target, bounds });
    }
    return registeredSlots.get(slot);
  }
  api.installAsset = (slot, object) => {
    const options = meta(slot);
    if (!options || !object?.isObject3D || object.parent) return false;
    const { target, bounds } = options;
    const asset = new T.Group();
    asset.add(object);
    const source = slotBounds(asset),
      a = source.getSize(new T.Vector3()),
      b = bounds.getSize(new T.Vector3());
    const fit = Math.min(
      ...[0, 1, 2].map((i) =>
        a.getComponent(i) > 0.0001 ? b.getComponent(i) / a.getComponent(i) : Infinity,
      ),
    );
    if (source.isEmpty() || !Number.isFinite(fit) || fit <= 0) {
      asset.remove(object);
      return false;
    }
    asset.scale.setScalar(fit);
    asset.position
      .copy(bounds.getCenter(new T.Vector3()))
      .sub(source.getCenter(new T.Vector3()).multiplyScalar(fit));
    asset.position.y = bounds.min.y - source.min.y * fit;
    asset.traverse((mesh) => {
      if (!mesh.isMesh) return;
      mesh.castShadow = !mesh.material.transparent;
      mesh.receiveShadow = true;
    });
    for (const child of [...target.children]) if (!animated.has(child)) target.remove(child);
    target.add(asset);
    r.shadowMap.needsUpdate = true;
    return true;
  };
  const v = (x, y, z) => new T.Vector3(x, y, z);
  const poses = {
    alley: [[0.32, 1.69, 8.4], [0.04, 1.71, 3.23], 49],
    ...s.tour.poses,
  };
  const aisle = v(...s.tour.aisle);
  const stairs = s.tour.stairs.map((point) => v(...point));
  const routes = Object.fromEntries(
    Object.entries(s.tour.routes || {}).map(([id, points]) => [id, points.map((point) => v(...point))]),
  );
  const pose = ([p, t, f]) => ({ p: v(...p), t: v(...t), f });
  const getPose = (id) => {
    const dest = pose(poses[id]);
    const narrow = host.clientWidth / host.clientHeight < 0.85;
    if (id === "alley" && narrow) {
      dest.p.set(1.12, 1.62, 8.46);
      dest.t.set(1.03, 1.66, 3.26);
      dest.f = 51;
    }
    if (id === "journal" && narrow) dest.f = Math.min(81, dest.f + 23);
    if ((id === "hall" || id === "loft") && narrow) dest.f = Math.min(81, dest.f + 7);
    if (id === "hall" && narrow) {
      dest.p.set(-3.08, 1.59, 2.57);
      dest.t.set(1.29, 1.45, -1.39);
    }
    return dest;
  };
  let base = getPose("alley"),
    flight = null,
    walking = false,
    doorMotion = null,
    doorAmount = 0,
    nightMix = +night,
    shadeNight = false,
    time = 0,
    last = 0,
    raf = 0;
  let yaw = 0,
    pitch = 0,
    yawGoal = 0,
    pitchGoal = 0,
    fovDelta = 0,
    fovGoal = 0,
    parallaxX = 0,
    parallaxY = 0,
    parallaxXGoal = 0,
    parallaxYGoal = 0,
    offsetX = 0,
    offsetY = 0,
    rotationGoal = 0,
    drag = null;
  const reduced = matchMedia("(prefers-reduced-motion:reduce)").matches;
  const smooth = (t) => t * t * (3 - 2 * t);
  function cleanLook() {
    yaw = pitch = yawGoal = pitchGoal = fovDelta = fovGoal = 0;
    parallaxX = parallaxY = parallaxXGoal = parallaxYGoal = 0;
  }
  function snapshot() {
    const d = new T.Vector3();
    cam.getWorldDirection(d);
    return { p: cam.position.clone(), t: cam.position.clone().addScaledVector(d, 2.8), f: cam.fov };
  }
  function travel(to, duration = 0.82, curve = null, done = null, followPath = false) {
    const from = snapshot();
    cleanLook();
    flight = { from, to, elapsed: 0, duration: reduced ? 0.045 : duration, curve, done, followPath };
    base = from;
  }
  function routeTo(id, dest) {
    const from = cam.position.clone();
    const path = new T.CurvePath();
    const points = [from];
    if (place !== id) {
      points.push(...(routes[place] || []).slice().reverse());
      if (place === "loft") points.push(...stairs.slice().reverse());
      points.push(aisle);
      if (id === "loft") points.push(...stairs);
      points.push(...(routes[id] || []));
    }
    points.push(dest.p);

    // Round interior corners within a short portion of each clear passage.
    // On the stairs the path hugs the surveyed centreline and landing.
    const waypoints = points.filter((point, i) => i === 0 || point.distanceTo(points[i - 1]) > 0.025);
    let start = from;
    for (let i = 1; i < waypoints.length - 1; i++) {
      const corner = waypoints[i],
        next = waypoints[i + 1],
        lead = corner.clone().lerp(start, Math.min(0.34, 0.16 / corner.distanceTo(start))),
        exit = corner.clone().lerp(next, Math.min(0.34, 0.16 / corner.distanceTo(next)));
      path.add(new T.LineCurve3(start, lead));
      path.add(new T.QuadraticBezierCurve3(lead, corner, exit));
      start = exit;
    }
    if (start.distanceTo(dest.p) > 0.001) path.add(new T.LineCurve3(start, dest.p));
    return path.curves.length ? path : null;
  }
  function resumePending() {
    const id = pending;
    pending = null;
    if (id && id !== place) issue(id);
  }
  function walk(id, dest = getPose(id), after = null) {
    const followsStairs = (place === "loft") !== (id === "loft");
    const path = routeTo(id, dest);
    const length = path?.getLength() || 0;
    walking = true;
    events.walking?.();
    travel(
      dest,
      Math.max(0.64, Math.min(followsStairs ? 3.2 : 1.4, length / (followsStairs ? 2.9 : 3.0))),
      path,
      () => {
        walking = false;
        place = id;
        visitSpot(id);
        events.location(id);
        if (after && !pending) after();
        else resumePending();
      },
      followsStairs,
    );
  }
  function crossing(enter) {
    const target = enter ? "hall" : "alley",
      from = cam.position.clone(),
      to = getPose(target);
    // Pass the end of the open door before turning into the public aisle.
    const passage = [
      v(1.12, 1.62, 3.78),
      v(1.06, 1.59, 2.12),
      v(0.93, 1.59, 1.28),
      v(0.47, 1.59, 1.14),
      v(-0.35, 1.59, 1.59),
    ];
    doorMotion = {
      t: 0,
      duration: reduced ? 0.18 : 2.7,
      started: false,
      enter,
      from,
      to,
      curve: new T.CatmullRomCurve3([from, ...(enter ? passage : passage.reverse()), to.p]),
    };
    events.entering();
    events.chime();
    flight = null;
    cleanLook();
  }
  function issue(id) {
    if (doorMotion || walking) {
      pending = id;
      return;
    }
    if (!inside && id !== "alley") {
      pending = id;
      crossing(true);
      return;
    }
    if (inside && id === "alley") {
      pending = null;
      returnPose = null;
      if (place !== "hall") walk("hall", getPose("hall"), () => crossing(false));
      else crossing(false);
      return;
    }
    if (["alley", "hall", "bay", "loft"].includes(id)) returnPose = null;
    else if (!returnPose) returnPose = { id: place, pose: snapshot() };
    walk(id);
  }
  go3d = issue;
  reset3d = (full) => {
    if (doorMotion || walking) {
      pending = "hall";
      return;
    }
    const resume = !full && returnPose;
    returnPose = null;
    selected = null;
    if (resume) walk(resume.id, resume.pose);
    else walk(inside ? "hall" : "alley");
  };
  setItem3d = (i) => {
    if (place !== "cakes") return;
    if (i == null || night) {
      travel(getPose("cakes"), 0.5);
      return;
    }
    const g = s.pastries[i],
      p = g.getWorldPosition(new T.Vector3());
    p.y += 0.105;
    const offset = v(0.055, 0.13, 0.68).applyQuaternion(
      s.hot.cakes.getWorldQuaternion(new T.Quaternion()),
    );
    const to = { p: p.clone().add(offset), t: p, f: 40 };
    rotationGoal = g.rotation.y;
    travel(to, 0.68);
  };
  turn3d = () => {
    rotationGoal += Math.PI / 2;
  };
  peep3d = () => {
    if (place === "table") travel(pose(s.tour.peep), 0.8);
  };
  setNight3d = () => {
    if (selected !== null) {
      selected = null;
      if (place === "cakes") travel(getPose("cakes"), 0.5);
    }
  };
  let targetHr = 0,
    targetMn = 0;
  setClock3d = (m) => {
    targetHr = (-(4 + m / 60) * Math.PI) / 6;
    targetMn = (-m * Math.PI) / 30;
  };
  setClock3d(minute);
  s.hr.rotation.z = targetHr;
  s.mn.rotation.z = targetMn;
  const ray = new T.Raycaster(),
    mouse = new T.Vector2();
  const occlusion = new T.Raycaster(),
    toSpot = new T.Vector3();
  const blockers = [];
  s.fixed.traverse((o) => {
    if (
      o.isMesh &&
      !o.material.transparent &&
      !o.material.alphaTest &&
      (o.isInstancedMesh || o.geometry.type === "BoxGeometry")
    )
      blockers.push(o);
  });
  const blocked = {};
  function isBlocked(id, point) {
    if (!inside || id === "bay" || id === "loft") return false;
    toSpot.subVectors(point, cam.position);
    occlusion.far = toSpot.length() - 0.3;
    if (occlusion.far < 0.16) return false;
    occlusion.set(cam.position, toSpot.normalize());
    return occlusion.intersectObjects(blockers, false).length !== 0;
  }
  const groundObjects = Object.values(s.hot);
  function pick(e) {
    if (flight || doorMotion) return null;
    const rect = r.domElement.getBoundingClientRect();
    mouse.set(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      1 - ((e.clientY - rect.top) / rect.height) * 2,
    );
    ray.setFromCamera(mouse, cam);
    const candidates = !inside ? [s.door] : place === "loft" ? [] : groundObjects;
    if (!candidates.length) return null;
    const obstruction = inside ? ray.intersectObjects(blockers, false)[0]?.distance : Infinity;
    for (const hit of ray.intersectObjects(candidates, true)) {
      if (hit.distance > (obstruction ?? Infinity) + 0.035) return null;
      let o = hit.object,
        id = null,
        visible = true;
      while (o) {
        if (!o.visible) visible = false;
        if (!id && o.userData.place) id = o.userData.place;
        o = o.parent;
      }
      if (visible && id) return id;
    }
    return null;
  }
  function rotate(dx, dy) {
    if (flight || doorMotion) return;
    if (selected !== null && !night && place === "cakes") {
      rotationGoal += dx * 0.014;
      return;
    }
    const bound = place === "alley" ? 0.55 : ["hall", "bay", "loft"].includes(place) ? Math.PI : 0.86;
    yawGoal = T.MathUtils.clamp(yawGoal - dx * 0.004, -bound, bound);
    pitchGoal = T.MathUtils.clamp(pitchGoal + dy * 0.0032, -0.58, 0.53);
  }
  const canvas = r.domElement;
  host.insertBefore(canvas, spots);
  flat = false;
  still.hidden = true;
  canvas.addEventListener("pointerdown", (e) => {
    if (drag || e.button !== 0 || flight || doorMotion) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, moved: false };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!drag) {
      if (!reduced && e.pointerType === "mouse" && !walking && !doorMotion && selected === null) {
        parallaxXGoal = (0.5 - e.offsetX / Math.max(1, host.clientWidth)) * 0.05;
        parallaxYGoal = (0.5 - e.offsetY / Math.max(1, host.clientHeight)) * 0.04;
      }
      canvas.style.cursor = pick(e) ? "pointer" : "grab";
      return;
    }
    if (e.pointerId !== drag.id) return;
    drag.moved ||= Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 4;
    if (drag.moved) rotate(e.clientX - drag.lx, e.clientY - drag.ly);
    drag.lx = e.clientX;
    drag.ly = e.clientY;
  });
  function releaseDrag(e) {
    if (e.pointerId === drag?.id) drag = null;
  }
  canvas.addEventListener("pointercancel", releaseDrag);
  canvas.addEventListener("lostpointercapture", releaseDrag);
  canvas.addEventListener("pointerleave", () => {
    parallaxXGoal = parallaxYGoal = 0;
  });
  canvas.addEventListener("pointerup", (e) => {
    if (e.pointerId !== drag?.id) return;
    const click = !drag.moved;
    drag = null;
    if (click) {
      const id = pick(e);
      if (id) {
        visitSpot(id);
        events.activate(id, e);
      }
    }
  });
  canvas.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      if (flight || doorMotion) return;
      if (!inside && e.deltaY > 0) {
        api.go("hall");
        return;
      }
      fovGoal = T.MathUtils.clamp(fovGoal + e.deltaY * 0.019, -16, 12);
    },
    { passive: false },
  );
  window.addEventListener("keydown", (e) => {
    if (e.defaultPrevented || e.target?.closest?.("input,textarea,select,button,summary,dialog,#drawer"))
      return;
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      rotate(e.key === "ArrowLeft" ? -28 : 28, 0);
    }
  });
  const dims = { w: 1, h: 1 };
  const drawer = document.getElementById("drawer");
  function resize() {
    if (flat) return;
    dims.w = Math.max(1, host.clientWidth);
    dims.h = Math.max(1, host.clientHeight);
    r.setSize(dims.w, dims.h, false);
    effects?.resize(dims.w, dims.h, r.getPixelRatio());
    cam.aspect = dims.w / dims.h;
    cam.updateProjectionMatrix();
  }
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(host);
  api.installEffects = (factory) => {
    if (flat || effects || quality === "low" || typeof factory !== "function") return;
    try {
      effects = factory(r, scene, cam);
      effects?.resize(dims.w, dims.h, r.getPixelRatio());
    } catch {
      effects = null;
    }
  };
  resize();
  const routeLook = new T.Matrix4();
  const routeUp = v(0, 1, 0);
  const routeOrigin = v(0, 0, 0);
  const viewRotation = new T.Quaternion();
  const keyRotation = new T.Quaternion();
  function alongPath(f, t, eye) {
    const ahead = f.curve.getPoint(Math.min(1, t + 0.028)).sub(f.curve.getPoint(Math.max(0, t - 0.028)));
    // Keep the stair rise in view without pitching as steeply as each flight of steps.
    ahead.y *= 0.46;
    viewRotation.setFromRotationMatrix(routeLook.lookAt(routeOrigin, ahead, routeUp));
    const edge = t < 0.28 ? f.from : t > 0.72 ? f.to : null;
    if (edge) {
      keyRotation.setFromRotationMatrix(routeLook.lookAt(edge.p, edge.t, routeUp));
      const remaining = t < 0.28 ? 0.28 - t : t - 0.72;
      viewRotation.slerp(keyRotation, smooth(remaining / 0.28));
    }
    return v(0, 0, -2.8).applyQuaternion(viewRotation).add(eye);
  }
  function updateTravel(dt) {
    if (doorMotion) {
      const d = doorMotion;
      d.t += dt;
      const t = Math.min(1, d.t / d.duration);
      doorAmount =
        smooth(Math.min(1, t / 0.25)) * (1 - smooth(T.MathUtils.clamp((t - 0.78) / 0.22, 0, 1)));
      if (t >= 0.22 && !d.started) {
        d.started = true;
        travel(d.to, d.duration * 0.58, d.curve);
      }
      if (t >= 1) {
        doorMotion = null;
        doorAmount = 0;
        r.shadowMap.needsUpdate = true;
        inside = d.enter;
        place = inside ? "hall" : "alley";
        returnPose = null;
        base = d.to;
        flight = null;
        events.location(place);
        resumePending();
      }
    }
    if (flight) {
      const f = flight;
      f.elapsed += dt;
      const t = smooth(Math.min(1, f.elapsed / f.duration));
      const position = f.curve ? f.curve.getPoint(t) : f.from.p.clone().lerp(f.to.p, t);
      if (f.followPath && !reduced)
        position.y += Math.sin(f.elapsed * 12) * 0.013 * Math.sin(t * Math.PI);
      base = {
        p: position,
        t: f.followPath && f.curve ? alongPath(f, t, position) : f.from.t.clone().lerp(f.to.t, t),
        f: T.MathUtils.lerp(f.from.f, f.to.f, t),
      };
      if (f.elapsed >= f.duration) {
        base = f.to;
        flight = null;
        f.done?.();
      }
    }
  }
  const clockPos = new T.Vector3(),
    proj = new T.Vector3(),
    aimDirection = new T.Vector3(),
    qEuler = new T.Euler(0, 0, 0, "YXZ");
  let frames = 0,
    sample = 0,
    frameMs = 0,
    slowSeconds = 0,
    lastDraw = 0,
    measured = false;
  const screenSpots = [];
  function fallback() {
    if (flat) return;
    cancelAnimationFrame(raf);
    flat = true;
    resizeObserver.disconnect?.();
    effects?.dispose();
    effects = null;
    scene.dispatchEvent({ type: "dispose" });
    r.dispose?.();
    canvas.hidden = true;
    threads.setAttribute("hidden", "");
    doorMotion = null;
    flight = null;
    walking = false;
    pending = null;
    inside = place !== "alley";
    events.location(place);
    syncFlat();
  }

  function frame(ms) {
    if (flat || document.hidden) return;
    raf = requestAnimationFrame(frame);
    const raw = last ? ms - last : 16;
    const dt = Math.min(0.5, raw / 1000);
    last = ms;
    time += dt;
    const k = 1 - Math.exp(-9 * dt);
    updateTravel(dt);
    yaw += (yawGoal - yaw) * k;
    pitch += (pitchGoal - pitch) * k;
    parallaxX += (parallaxXGoal - parallaxX) * k * 0.54;
    parallaxY += (parallaxYGoal - parallaxY) * k * 0.54;
    fovDelta += (fovGoal - fovDelta) * k;
    cam.position.copy(base.p);
    cam.lookAt(base.t);
    qEuler.setFromQuaternion(cam.quaternion, "YXZ");
    qEuler.y += yaw + parallaxX;
    qEuler.x += pitch + parallaxY;
    cam.quaternion.setFromEuler(qEuler);
    cam.fov = T.MathUtils.clamp(
      base.f + fovDelta + (dims.w / dims.h < 0.85 && place === "alley" ? 6 : 0),
      26,
      81,
    );
    const open = drawer.classList.contains("open");
    const bottomSheet = open && drawer.offsetWidth > dims.w / 2;
    const coveredX = open && !bottomSheet ? dims.w - drawer.offsetLeft : 0;
    const coveredY = bottomSheet ? dims.h - drawer.offsetTop : 0;
    offsetX += (coveredX * 0.5 - offsetX) * k;
    offsetY += (coveredY * 0.5 - offsetY) * k;
    cam.setViewOffset(dims.w, dims.h, offsetX, offsetY, dims.w, dims.h);
    cam.updateMatrixWorld();
    if (window.MikkauoSound?.spatial && frames % 8 === 0) {
      window.MikkauoSound.listen(
        inside,
        cam.position.toArray(),
        cam.getWorldDirection(aimDirection).toArray(),
      );
    }
    s.door.rotation.y = (doorAmount * Math.PI * 75) / 180;
    s.chime.rotation.z =
      doorMotion && !reduced
        ? Math.sin(time * 12) *
          0.16 *
          Math.sin(Math.PI * Math.min(1, doorMotion.t / doorMotion.duration))
        : 0;
    s.pend.rotation.z = reduced ? 0 : Math.sin(time * 2.2) * 0.077;
    s.hr.rotation.z += (targetHr - s.hr.rotation.z) * k;
    s.mn.rotation.z += (targetMn - s.mn.rotation.z) * k;
    nightMix += ((night ? 1 : 0) - nightMix) * (reduced ? 1 : 1 - Math.exp(-6.1 * dt));
    const m = nightMix;
    scene.background.copy(skyDay).lerp(skyNight, m);
    scene.fog.color.copy(scene.background);
    hemi.intensity = 0.52 - 0.465 * m;
    hemi.color.setRGB(0.91 - 0.29 * m, 0.96 - 0.24 * m, 1);
    sun.color.copy(sunDay).lerp(moon, m);
    sun.intensity = 2.96 - 2.81 * m;
    s.craft.distantGarden.color.copy(gardenDay).lerp(gardenNight, m);
    s.craft.opal.emissiveIntensity = 0.3 - 0.275 * m;
    s.craft.washi.emissiveIntensity = 0.33 - 0.24 * m;
    barLight.intensity = 4.7 - 3.89 * m;
    tableLight.intensity = 3.2 - 2.32 * m;
    caseLight.intensity = 4.2 - 3.19 * m;
    shelfLight.intensity = 0.85 - 0.52 * m;
    bayLight.intensity = 3.6 - 2.55 * m;
    loftLight.intensity = 3.9 - 3.07 * m;
    desk.intensity = 31 * m;
    street.intensity = 0.75 * (1 - m);
    const sweep = (time % 34) / 3.8;
    headlight.position.z = 4.3 - sweep * 13;
    headlight.intensity =
      quality === "high" && !reduced && sweep < 1 ? Math.pow(Math.sin(sweep * Math.PI), 4) * 3.2 * m : 0;
    r.toneMappingExposure = 0.97 - 0.205 * m;
    s.craft.atmosphere.time.value = reduced ? 0 : time;
    s.craft.atmosphere.daylight.value = 1 - m;
    s.craft.atmosphere.rain.value = quality === "high" ? m : 0;
    s.windowRays.visible = quality !== "low" && m < 0.94;
    for (const pane of s.rainPanes) pane.visible = quality === "high" && m > 0.08;
    if (Math.abs(previousEnv - m) > 0.012 || frames === 0) {
      for (const mat of environmentMaterials) {
        const polished = mat.metalness > 0.45 || mat.isMeshPhysicalMaterial;
        mat.envMapIntensity = (polished ? 0.98 : 0.66) * (1 - 0.89 * m);
      }
      previousEnv = m;
    }
    dust.rotation.y = reduced ? 0 : Math.sin(time * 0.07) * 0.069;
    dust.position.y = reduced ? 0 : Math.sin(time * 0.3) * 0.048;
    dust.material.opacity = 0.44 - 0.24 * m;
    if (shadeNight !== m > 0.5 || frames === 0) {
      shadeNight = m > 0.5;
      s.dayCase.visible = s.meal.visible = !shadeNight;
      s.nightCase.visible = s.evidence.visible = s.letter.visible = shadeNight;
      s.shade.emissive.setHex(shadeNight ? 0x438249 : 0);
      s.shade.emissiveIntensity = 0.8;
      s.bulb.material.emissive.setHex(shadeNight ? 0xffc986 : 0);
      s.bulb.material.emissiveIntensity = 2.45;
    }
    s.priceTags.forEach((tag, i) => {
      tag.visible = selected !== i;
    });
    if (selected !== null && !night) {
      const obj = s.pastries[selected];
      obj.rotation.y += (rotationGoal - obj.rotation.y) * k;
    }
    screenSpots.length = 0;
    for (const [id, b] of Object.entries(spotsById)) {
      const allowed = inside
        ? place !== "loft" && id !== "cat" && (id !== "photo" || place === "table") && id !== place
        : id === "cat";
      if (!allowed || doorMotion || flight || selected !== null) {
        b.hidden = true;
        continue;
      }
      if (id === "cat") s.cat.getWorldPosition(clockPos);
      else clockPos.copy(s.anchors[id]);
      proj.copy(clockPos).project(cam);
      const inView = proj.z >= 0 && proj.z <= 1 && Math.abs(proj.x) <= 0.97 && Math.abs(proj.y) <= 0.93;
      if (inView && (blocked[id] === undefined || frames % 8 === 0))
        blocked[id] = isBlocked(id, clockPos);
      b.hidden = !inView || blocked[id];
      const x = (proj.x + 1) * 50,
        y = (1 - proj.y) * 50;
      b.style.left = x + "%";
      b.style.top = y + "%";
      b.dataset.labelSide = x > 70 ? "left" : "right";
      if (!b.hidden) screenSpots.push([x, y]);
    }
    const showThreads = night && screenSpots.length >= 2;
    threads.toggleAttribute("hidden", !showThreads);
    if (showThreads) {
      screenSpots.sort((a, b) => a[0] - b[0]);
      wires.forEach((wire, i) => {
        const from = screenSpots[i],
          to = screenSpots[i + 1];
        if (!to) {
          wire.setAttribute("visibility", "hidden");
          return;
        }
        wire.removeAttribute("visibility");
        wire.setAttribute("x1", from[0]);
        wire.setAttribute("y1", from[1]);
        wire.setAttribute("x2", to[0]);
        wire.setAttribute("y2", to[1]);
      });
    }
    const reveal = T.MathUtils.smoothstep(m, 0.2, 0.79);
    s.meal.scale.y = 1 - 0.92 * reveal;
    s.meal.rotation.x = -0.6 * reveal;
    s.evidence.scale.y = 0.08 + 0.92 * reveal;
    s.evidence.rotation.x = 0.65 * (1 - reveal);
    sun.position.y = 7.2 - 1.1 * m;
    const rotatingCake =
      selected !== null && Math.abs(s.pastries[selected].rotation.y - rotationGoal) > 0.001;
    if (
      frames === 0 ||
      ((doorMotion || rotatingCake || Math.abs(m - (night ? 1 : 0)) > 0.01) && frames % 4 === 0)
    )
      r.shadowMap.needsUpdate = true;
    const moving =
      flight ||
      doorMotion ||
      drag ||
      rotatingCake ||
      Math.abs(m - (night ? 1 : 0)) > 0.012 ||
      Math.abs(yawGoal - yaw) + Math.abs(pitchGoal - pitch) + Math.abs(fovGoal - fovDelta) > 0.006;
    if (!open || moving || ms - lastDraw >= 32) {
      const focus =
        open && s.anchors[place]
          ? cam.position.distanceTo(
              selected !== null && !night
                ? s.pastries[selected].getWorldPosition(clockPos)
                : s.anchors[place],
            )
          : 0;
      try {
        if (effects && quality !== "low") {
          try {
            effects.render({ quality, interior: inside, focus, night: m });
          } catch {
            effects.dispose();
            effects = null;
            useQuality("low");
            resize();
            r.render(scene, cam);
          }
        } else r.render(scene, cam);
      } catch (error) {
        console.info("图文模式：3D 绘制暂时中断。", error);
        fallback();
        return;
      }
      lastDraw = ms;
    }
    frames++;
    if (!lockedQuality && !open && !drag && !flight && !doorMotion && quality === "low") {
      slowSeconds = raw > 165 ? slowSeconds + Math.min(raw / 1000, 0.6) : Math.max(0, slowSeconds - 0.5);
      if (slowSeconds > 22) {
        fallback();
        return;
      }
    }
    if (!lockedQuality && !open && frames > 15) {
      sample++;
      frameMs += Math.min(raw, 700);
      if (sample === 90) {
        const average = frameMs / sample;
        const next =
          average > 28
            ? { high: "mid", mid: "low", low: "low" }[quality]
            : !measured && inside && quality === "mid" && average < 18 && effects
              ? "high"
              : quality;
        if (quality !== next) {
          useQuality(next);
          resize();
        }
        measured ||= inside;
        sample = 0;
        frameMs = 0;
      }
    }
  }
  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    fallback();
  });
  document.addEventListener("visibilitychange", () => {
    cancelAnimationFrame(raf);
    if (!document.hidden && !flat) {
      last = 0;
      raf = requestAnimationFrame(frame);
    }
  });
  if (inside) {
    base = getPose(place);
    nightMix = +night;
  }
  cam.position.copy(base.p);
  cam.lookAt(base.t);
  last = 0;
  raf = requestAnimationFrame(frame);
  return api;
};
