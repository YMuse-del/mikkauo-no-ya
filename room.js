"use strict";
window.createRoom = async function (events) {
  const host = document.querySelector("#room"),
    still = document.querySelector("#still"),
    spots = document.querySelector("#spots");
  const names = {
    cakes: "蛋糕柜",
    staff: "手冲吧台",
    journal: "店内书架",
    table: "靠窗木桌",
    clock: "老式挂钟",
    photo: "桌缝里的照片",
    cat: "三花猫贴纸",
  };
  let place = "alley",
    inside = false,
    night = false,
    minute = 36,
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
  for (const [id, name] of Object.entries(names)) {
    const b = document.createElement("button");
    b.className = "spot";
    b.hidden = true;
    b.dataset.id = id;
    b.setAttribute("aria-label", name);
    b.innerHTML = "<i></i><span>" + name + "</span>";
    b.onclick = () => events.activate(id);
    spots.append(b);
    spotsById[id] = b;
  }
  function syncFlat() {
    if (!flat) return;
    // Only the illustrated interior is available as a no-WebGL reading mode.
    still.hidden = !inside;
    if (inside) still.src = "assets/" + (night ? "night" : "room-reference") + ".webp";
    else still.removeAttribute("src");
    document.getElementById("flatNotice").hidden = inside;
    document.getElementById("enter").lastChild.textContent = "进入咖啡馆";
    const coords = {
      cakes: [61, 61],
      staff: [51, 44],
      journal: [16, 48],
      table: [33, 72],
      clock: [64, 20],
      photo: [29, 73],
      cat: [68, 65],
    };
    for (const [id, b] of Object.entries(spotsById)) {
      b.hidden = inside ? id === "cat" || (id === "photo" && place !== "table") : id !== "cat";
      b.style.left = coords[id][0] + "%";
      b.style.top = coords[id][1] + "%";
    }
  }
  function flatGo(id) {
    inside = id !== "alley";
    place = id;
    events.location(id);
    syncFlat();
  }
  const api = {
    go(id) {
      if (!["alley", "hall", "cakes", "staff", "journal", "table"].includes(id)) return;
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
  if (!window.Miniature) {
    syncFlat();
    return api;
  }
  let r;
  try {
    r = Miniature.renderer();
  } catch {
    syncFlat();
    return api;
  }
  r.shadowMap.autoUpdate = false;
  r.shadowMap.needsUpdate = true;
  const T = THREE,
    scene = new T.Scene(),
    cam = new T.PerspectiveCamera(48, 1, 0.055, 70);
  const s = buildShop(scene);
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
    const reflections = baker.fromScene(studio, 0.02, 0.05, 18);
    scene.environment = reflections.texture;
    baker.dispose();
    studio.traverse((o) => {
      if (o.isMesh) {
        o.geometry.dispose();
        o.material.dispose();
      }
    });
    scene.addEventListener("dispose", () => reflections.dispose());
  }
  const environmentMaterials = new Set();
  s.root.traverse((o) => {
    if (o.isMesh && o.material.isMeshStandardMaterial) environmentMaterials.add(o.material);
  });
  let previousEnv = -1;
  const skyDay = new T.Color("#e7d7af"),
    skyNight = new T.Color("#18283b");
  scene.background = skyDay.clone();
  scene.fog = new T.FogExp2(skyDay.clone(), 0.019);
  const hemi = new T.HemisphereLight("#f2e7cf", "#948774", 0.35);
  scene.add(hemi);
  const sun = new T.DirectionalLight("#ffe1ab", 3.15);
  sun.position.set(-3.4, 4.2, 8.8);
  sun.target.position.set(-0.45, 0.22, -1.5);
  sun.castShadow = true;
  const shadowSize = host.clientWidth <= 680 ? 1024 : 2048;
  sun.shadow.mapSize.set(shadowSize, shadowSize);
  Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 0.1, far: 28 });
  sun.shadow.bias = -0.00025;
  sun.shadow.normalBias = 0.009;
  scene.add(sun, sun.target);
  function localLight(x, y, z, color, intensity, range) {
    const light = new T.PointLight(color, intensity, range, 2);
    light.position.set(x, y, z);
    scene.add(light);
    return light;
  }
  const barLight = localLight(0.92, 2.74, -2.15, "#ffdc9c", 4.7, 6.4);
  const tableLight = localLight(-2.6, 2.88, 1.6, "#ffdea7", 2.9, 4.9);
  const caseLight = localLight(-1.75, 2.81, -1.58, "#fff0cf", 4.2, 5.7);
  const shelfLight = localLight(-1.73, 1.65, -1.6, "#fff0d5", 0.85, 2.05);
  const desk = new T.SpotLight("#ffca71", 0, 8, 0.82, 0.64, 1.4);
  desk.position.set(2.09, 1.73, -2.52);
  desk.target.position.set(1.57, 1.04, -2.03);
  desk.castShadow = true;
  desk.shadow.mapSize.set(512, 512);
  desk.shadow.bias = -0.001;
  scene.add(desk, desk.target);
  const street = new T.PointLight("#ffc57e", 0.6, 7);
  street.position.set(2.35, 2.64, 3.77);
  scene.add(street);
  const particles = new Float32Array(82 * 3);
  for (let i = 0; i < 82; i++)
    particles.set([Math.sin(i * 51) * 3.5, 0.4 + ((i * 83) % 290) / 100, Math.sin(i * 28.1) * 3], 3 * i);
  const dustGeo = new T.BufferGeometry();
  dustGeo.setAttribute("position", new T.BufferAttribute(particles, 3));
  const dust = new T.Points(
    dustGeo,
    new T.PointsMaterial({
      color: "#ffe8b8",
      size: 0.011,
      transparent: true,
      opacity: 0.47,
      depthWrite: false,
    }),
  );
  scene.add(dust);
  // Batch repeated leaves, spindles and cases without merging movable doors or exhibits.
  function instanceRepeated(parent) {
    parent.updateWorldMatrix(true, true);
    const batches = new Map(),
      inverse = parent.matrixWorld.clone().invert();
    parent.traverse((n) => {
      if (!n.isMesh || n.isInstancedMesh || n.material.transparent) return;
      // Preserve the nearest actionable ancestor when combining repeated shelf details.
      let owner = n.parent;
      while (owner && owner !== parent) {
        if (owner.userData.place) return;
        owner = owner.parent;
      }
      const key = n.geometry.uuid + n.material.uuid;
      const batch = batches.get(key) || [];
      batch.push(n);
      batches.set(key, batch);
    });
    for (const list of batches.values()) {
      if (list.length < 3) continue;
      const inst = new T.InstancedMesh(list[0].geometry, list[0].material, list.length);
      inst.castShadow = list[0].castShadow;
      inst.receiveShadow = true;
      list.forEach((o, i) => {
        inst.setMatrixAt(i, new T.Matrix4().multiplyMatrices(inverse, o.matrixWorld));
        o.removeFromParent();
      });
      parent.add(inst);
    }
  }
  [s.fixed, s.meal, s.evidence, s.hot.journal, ...s.fittings, ...s.pastries].forEach(instanceRepeated);
  // Custom GLTF/GLB integration. Pass the loader's gltf.scene, in metres, at local origin.
  // Replace static geometry while retaining clickable roots and animated case/meal groups.
  s.pastries.forEach((object, i) => (s.slots["dessert-" + i] = object));
  api.installAsset = (slot, object) => {
    const target = s.slots[slot];
    if (!target || !object?.isObject3D) return false;
    const animated = new Set([s.dayCase, s.nightCase, s.letter, s.meal, s.evidence]);
    for (const child of [...target.children]) if (!animated.has(child)) target.remove(child);
    target.add(object);
    r.shadowMap.needsUpdate = true;
    return true;
  };
  const v = (x, y, z) => new T.Vector3(x, y, z);
  const poses = {
    alley: [[0.32, 1.69, 8.4], [0.04, 1.71, 3.23], 49],
    hall: [[0.83, 1.59, 1.79], [-0.08, 1.42, -1.76], 65],
    cakes: [[-1.48, 1.37, 0.5], [-1.68, 1.17, -1.32], 53],
    staff: [[1.02, 1.55, -0.52], [1.02, 1.5, -2.39], 57],
    journal: [[1.31, 1.63, -0.8], [3.01, 1.57, -0.81], 54],
    table: [[-1.32, 1.47, 2.05], [-2.68, 0.9, 1.68], 56],
  };
  const getPose = (id) => {
    const [p, t, f] = poses[id];
    if (id === "alley" && host.clientWidth / host.clientHeight < 0.85)
      return { p: v(1.12, 1.62, 8.46), t: v(1.03, 1.66, 3.26), f: 51 };
    if (id === "journal" && host.clientWidth / host.clientHeight < 0.86) {
      const distance = Math.max(2.65, (1.37 * host.clientHeight) / host.clientWidth);
      return { p: v(3.01 - distance, 1.68, -0.81), t: v(3.01, 1.67, -0.81), f: 73 };
    }
    return { p: v(...p), t: v(...t), f };
  };
  let base = getPose("alley"),
    flight = null,
    doorMotion = null,
    doorAmount = 0,
    nightMix = 0,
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
    offsetX = 0,
    offsetY = 0,
    rotationGoal = 0,
    drag = null;
  const reduced = matchMedia("(prefers-reduced-motion:reduce)").matches;
  const smooth = (t) => t * t * (3 - 2 * t);
  function cleanLook() {
    yaw = pitch = yawGoal = pitchGoal = fovDelta = fovGoal = 0;
  }
  function snapshot() {
    const d = new T.Vector3();
    cam.getWorldDirection(d);
    return { p: cam.position.clone(), t: cam.position.clone().addScaledVector(d, 2.8), f: cam.fov };
  }
  function travel(to, duration = 0.82, curve = null, done = null) {
    const from = snapshot();
    cleanLook();
    flight = { from, to, elapsed: 0, duration: reduced ? 0.045 : duration, curve, done };
    base = from;
  }
  function station(id) {
    if (!returnPose && id !== "hall") returnPose = snapshot();
    const prev = place;
    place = id;
    events.location(id);
    const dest = getPose(id);
    if (prev !== "hall" && prev !== id && prev !== "alley") {
      const a = cam.position.clone(),
        mid = v(0.59, 1.55, 0.76);
      travel(
        dest,
        1.03,
        new T.CubicBezierCurve3(a, a.clone().lerp(mid, 0.6), dest.p.clone().lerp(mid, 0.58), dest.p),
      );
    } else travel(dest);
  }
  function crossing(enter) {
    const target = enter ? "hall" : "alley",
      from = cam.position.clone(),
      to = getPose(target);
    const p1 = enter ? v(1.0, 1.62, 4.88) : v(1.09, 1.6, 2.47),
      p2 = enter ? v(1.19, 1.6, 2.65) : v(1.27, 1.63, 4.62);
    doorMotion = {
      t: 0,
      duration: reduced ? 0.18 : 2.7,
      started: false,
      enter,
      from,
      to,
      curve: new T.CubicBezierCurve3(from, p1, p2, to.p),
    };
    events.entering();
    events.chime();
    flight = null;
    cleanLook();
  }
  function issue(id) {
    if (doorMotion) {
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
      if (place !== "hall") {
        place = "hall";
        events.location("hall");
        travel(getPose("hall"), 0.64, null, () => crossing(false));
      } else crossing(false);
      return;
    }
    if (id === "alley" || id === "hall") {
      returnPose = null;
      place = id;
      events.location(id);
      travel(getPose(id));
      return;
    }
    station(id);
  }
  go3d = issue;
  reset3d = (full) => {
    if (doorMotion) {
      pending = "hall";
      return;
    }
    const dest = inside ? "hall" : "alley";
    const p = !full && returnPose ? returnPose : getPose(dest);
    returnPose = null;
    selected = null;
    place = dest;
    events.location(dest);
    travel(p);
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
    const to = { p: p.clone().add(v(0.055, 0.13, 0.68)), t: p, f: 40 };
    rotationGoal = g.rotation.y;
    travel(to, 0.68);
  };
  turn3d = () => {
    rotationGoal += Math.PI / 2;
  };
  peep3d = () => {
    if (place === "table") travel({ p: v(-2.56, 1.13, 2.3), t: v(-3.22, 0.8, 1.74), f: 39 }, 0.8);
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
  function pick(e) {
    if (flight || doorMotion) return null;
    const rect = r.domElement.getBoundingClientRect();
    mouse.set(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      1 - ((e.clientY - rect.top) / rect.height) * 2,
    );
    ray.setFromCamera(mouse, cam);
    const candidates = inside
      ? [s.hot.cakes, s.hot.staff, s.hot.journal, s.hot.clock, s.hot.table, s.hot.photo, s.door]
      : [s.door];
    for (const hit of ray.intersectObjects(candidates, true)) {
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
    const bound = place === "alley" ? 0.55 : place === "hall" ? Math.PI : 0.86;
    yawGoal = T.MathUtils.clamp(yawGoal - dx * 0.004, -bound, bound);
    pitchGoal = T.MathUtils.clamp(pitchGoal + dy * 0.0032, -0.58, 0.53);
  }
  const canvas = r.domElement;
  host.insertBefore(canvas, spots);
  flat = false;
  still.hidden = true;
  canvas.addEventListener("pointerdown", (e) => {
    drag = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, moved: false };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!drag) {
      canvas.style.cursor = pick(e) ? "pointer" : "grab";
      return;
    }
    drag.moved ||= Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 4;
    if (drag.moved) rotate(e.clientX - drag.lx, e.clientY - drag.ly);
    drag.lx = e.clientX;
    drag.ly = e.clientY;
  });
  canvas.addEventListener("pointercancel", () => (drag = null));
  canvas.addEventListener("pointerup", (e) => {
    if (!drag) return;
    const click = !drag.moved;
    drag = null;
    if (click) {
      const id = pick(e);
      if (id) events.activate(id);
    }
  });
  canvas.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      if (doorMotion) return;
      if (!inside && e.deltaY > 0) {
        api.go("hall");
        return;
      }
      fovGoal = T.MathUtils.clamp(fovGoal + e.deltaY * 0.019, -16, 12);
    },
    { passive: false },
  );
  window.addEventListener("keydown", (e) => {
    if (e.target.closest("input,textarea,select,button,summary") || e.target.closest("#drawer")) return;
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      rotate(e.key === "ArrowLeft" ? -28 : 28, 0);
    }
  });
  const dims = { w: 1, h: 1 };
  function resize() {
    dims.w = host.clientWidth;
    dims.h = host.clientHeight;
    r.setSize(dims.w, dims.h, false);
    cam.aspect = dims.w / dims.h;
    cam.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(host);
  resize();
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
        const id = pending;
        pending = null;
        if (id && id !== place) issue(id);
      }
    }
    if (flight) {
      const f = flight;
      f.elapsed += dt;
      const t = smooth(Math.min(1, f.elapsed / f.duration));
      base = {
        p: f.curve ? f.curve.getPoint(t) : f.from.p.clone().lerp(f.to.p, t),
        t: f.from.t.clone().lerp(f.to.t, t),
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
    qEuler = new T.Euler(0, 0, 0, "YXZ");
  let frames = 0,
    sample = 0,
    frameMs = 0,
    slowSeconds = 0;
  function fallback() {
    if (flat) return;
    cancelAnimationFrame(raf);
    flat = true;
    canvas.hidden = true;
    doorMotion = null;
    flight = null;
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
    fovDelta += (fovGoal - fovDelta) * k;
    cam.position.copy(base.p);
    cam.lookAt(base.t);
    qEuler.setFromQuaternion(cam.quaternion, "YXZ");
    qEuler.y += yaw;
    qEuler.x += pitch;
    cam.quaternion.setFromEuler(qEuler);
    cam.fov = T.MathUtils.clamp(
      base.f + fovDelta + (dims.w / dims.h < 0.85 && place === "alley" ? 6 : 0),
      26,
      81,
    );
    const drawer = document.getElementById("drawer"),
      open = drawer.classList.contains("open"),
      mobile = dims.w <= 680;
    offsetX += ((open && !mobile ? drawer.offsetWidth * 0.5 : 0) - offsetX) * k;
    offsetY += ((open && mobile ? drawer.offsetHeight * 0.5 : 0) - offsetY) * k;
    cam.setViewOffset(dims.w, dims.h, offsetX, offsetY, dims.w, dims.h);
    cam.updateMatrixWorld();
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
    nightMix += ((night ? 1 : 0) - nightMix) * (reduced ? 1 : 1 - Math.exp(-2.4 * dt));
    const m = nightMix;
    scene.background.copy(skyDay).lerp(skyNight, m);
    scene.fog.color.copy(scene.background);
    hemi.intensity = 0.35 - 0.16 * m;
    hemi.color.setRGB(1 - 0.63 * m, 0.88 - 0.46 * m, 0.68 - 0.1 * m);
    sun.intensity = 3.15 * (1 - m);
    barLight.intensity = 4.7 - 3.3 * m;
    tableLight.intensity = 2.9 - 1.7 * m;
    caseLight.intensity = 4.2 - 3.2 * m;
    shelfLight.intensity = 0.85 - 0.66 * m;
    desk.intensity = 28 * m;
    street.intensity = 0.75 + 4 * m;
    r.toneMappingExposure = 0.95 - 0.025 * m;
    if (Math.abs(previousEnv - m) > 0.012 || frames === 0) {
      for (const mat of environmentMaterials) {
        const polished = mat.metalness > 0.45 || mat.isMeshPhysicalMaterial;
        mat.envMapIntensity = (polished ? 0.98 : 0.66) * (1 - 0.9 * m);
      }
      previousEnv = m;
    }
    dust.rotation.y = Math.sin(time * 0.07) * 0.069;
    dust.position.y = Math.sin(time * 0.3) * 0.048;
    dust.material.opacity = 0.4 + 0.22 * m;
    if (shadeNight !== m > 0.5 || frames === 0) {
      shadeNight = m > 0.5;
      s.dayCase.visible = s.meal.visible = !shadeNight;
      s.nightCase.visible = s.evidence.visible = s.letter.visible = shadeNight;
      s.shade.emissive.setHex(shadeNight ? 0x344d27 : 0);
      s.bulb.material.emissive.setHex(shadeNight ? 0xffc986 : 0);
    }
    s.priceTags.forEach((tag, i) => {
      tag.visible = selected !== i;
    });
    if (selected !== null && !night) {
      const obj = s.pastries[selected];
      obj.rotation.y += (rotationGoal - obj.rotation.y) * k;
    }
    for (const [id, b] of Object.entries(spotsById)) {
      const allowed = inside ? id !== "cat" && (id !== "photo" || place === "table") : id === "cat";
      if (
        !allowed ||
        (id === "journal" && place === "journal") ||
        doorMotion ||
        flight ||
        selected !== null
      ) {
        b.hidden = true;
        continue;
      }
      if (id === "cat") s.cat.getWorldPosition(clockPos);
      else clockPos.copy(s.anchors[id]);
      proj.copy(clockPos).project(cam);
      b.hidden = proj.z > 1 || proj.z < 0 || Math.abs(proj.x) > 0.97 || Math.abs(proj.y) > 0.93;
      b.style.left = (proj.x + 1) * 50 + "%";
      b.style.top = (1 - proj.y) * 50 + "%";
    }
    const reveal = T.MathUtils.smoothstep(m, 0.2, 0.79);
    s.meal.scale.y = 1 - 0.92 * reveal;
    s.meal.rotation.x = -0.6 * reveal;
    s.evidence.scale.y = 0.08 + 0.92 * reveal;
    s.evidence.rotation.x = 0.65 * (1 - reveal);
    sun.position.y = 4.2 - 2.4 * m;
    const rotatingCake =
      selected !== null && Math.abs(s.pastries[selected].rotation.y - rotationGoal) > 0.001;
    if (
      frames === 0 ||
      ((doorMotion || rotatingCake || Math.abs(m - (night ? 1 : 0)) > 0.01) && frames % 4 === 0)
    )
      r.shadowMap.needsUpdate = true;
    r.render(scene, cam);
    frames++;
    if (!flight && !doorMotion && r.getPixelRatio() <= 0.85) {
      slowSeconds = raw > 165 ? slowSeconds + Math.min(raw / 1000, 0.6) : Math.max(0, slowSeconds - 0.5);
      if (slowSeconds > 22) {
        fallback();
        return;
      }
    }
    if (frames > 24 && raw < 1300) {
      sample++;
      frameMs += raw;
      if (sample === 70) {
        if (frameMs / sample > 32 && r.getPixelRatio() > 0.85) {
          r.setPixelRatio(Math.max(0.8, r.getPixelRatio() * 0.8));
          resize();
        }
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
