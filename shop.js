"use strict";
// A station's local origin and interaction ID remain stable when its mesh is replaced.
window.buildShop = function (scene) {
  const M = Miniature,
    { T, box, easedBox, cyl, ball, stick, group, ring, material, mesh } = M,
    S = createSurfaces(T);
  const root = group(scene),
    fixed = group(root),
    hot = {},
    anchors = {},
    slots = {};
  const wood = S.wood,
    dark = S.walnut,
    cream = "#f6e7c9",
    brass = material("#c49b54", { metalness: 0.86, roughness: 0.22, flatShading: false });
  const glass = new T.MeshPhysicalMaterial({
    color: "#f1faf7",
    ior: 1.5,
    specularIntensity: 1,
    roughness: 0.055,
    metalness: 0.03,
    clearcoat: 1,
    transparent: true,
    opacity: 0.095,
    depthWrite: false,
    side: T.DoubleSide,
  });
  scene.environment = S.sky;
  const glaze = new T.MeshPhysicalMaterial({
    color: "#f3eade",
    roughness: 0.23,
    clearcoat: 0.84,
    clearcoatRoughness: 0.12,
  });
  const contactMaps = new Map();
  function contact(p, x, y, z, w, d, opacity = 0.25, round = false) {
    const key = round ? "round" : "rect";
    if (!contactMaps.has(key)) {
      const mask = S.canvas(96, 96, (c, n, h) => {
        const pixels = c.getImageData(0, 0, n, h);
        for (let j = 0; j < h; j++)
          for (let i = 0; i < n; i++) {
            const u = Math.abs((2 * (i + 0.5)) / n - 1),
              v = Math.abs((2 * (j + 0.5)) / h - 1);
            const e = round
              ? Math.hypot(u, v)
              : Math.hypot(Math.max(0, u - 0.67), Math.max(0, v - 0.67)) / 0.33;
            const k = (j * n + i) * 4;
            pixels.data[k] = pixels.data[k + 1] = pixels.data[k + 2] = 255;
            pixels.data[k + 3] = Math.round(255 * (1 - T.MathUtils.smoothstep(e, round ? 0.34 : 0, 1)));
          }
        c.putImageData(pixels, 0, 0);
      });
      contactMaps.set(key, mask);
    }
    const mat = new T.MeshBasicMaterial({
      map: contactMaps.get(key),
      color: "#31281f",
      opacity,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const o = new T.Mesh(new T.PlaneGeometry(w, d), mat);
    o.rotation.x = -Math.PI / 2;
    o.position.set(x, y, z);
    p.add(o);
    return o;
  }
  function mark(id, x, y, z) {
    const g = group(root, x, y, z);
    g.name = id;
    g.userData.place = id;
    hot[id] = g;
    return g;
  }
  function point(id, x, y, z) {
    anchors[id] = new T.Vector3(x, y, z);
  }
  function panel(p, x, y, z, w, h, mat, angle = 0) {
    const o = mesh(p, new T.PlaneGeometry(w, h), mat, x, y, z);
    o.rotation.y = angle;
    o.castShadow = false;
    return o;
  }
  function pipe(p, points, radius, mat) {
    const path = new T.CatmullRomCurve3(points.map((v) => new T.Vector3(...v)));
    return mesh(p, new T.TubeGeometry(path, 20, radius, 8, false), mat, 0, 0, 0);
  }
  function label(p, x, y, z, w, h, lines, opts) {
    return panel(p, x, y, z, w, h, S.sign(lines, opts));
  }
  function vessel(p, x, y, z, profile, mat) {
    return mesh(
      p,
      new T.LatheGeometry(
        profile.map((v) => new T.Vector2(...v)),
        32,
      ),
      mat,
      x,
      y,
      z,
    );
  }
  const leafGeometry = new T.BufferGeometry();
  const leafVertices = [],
    leafFaces = [];
  for (let row = 0; row <= 8; row++) {
    const t = row / 8,
      half = 0.054 * Math.pow(Math.max(0.002, Math.sin(Math.PI * t)), 0.78) * (1.13 - 0.22 * t);
    const height = t * 0.218,
      curve = 0.021 * Math.sin(t * Math.PI) - 0.035 * t * t;
    leafVertices.push(
      -half,
      height,
      curve - 0.012,
      0.009 * t,
      height,
      curve + 0.016 * Math.sin(t * Math.PI),
      half,
      height,
      curve - 0.012,
    );
    if (row) {
      const i = row * 3;
      leafFaces.push(i - 3, i - 2, i + 1, i - 3, i + 1, i, i - 2, i - 1, i + 2, i - 2, i + 2, i + 1);
    }
  }
  leafGeometry.setAttribute("position", new T.Float32BufferAttribute(leafVertices, 3));
  leafGeometry.setIndex(leafFaces);
  leafGeometry.computeVertexNormals();
  function horizontalRing(p, x, y, z, radius, wire, mat) {
    const bead = ring(p, x, y, z, radius, wire, mat);
    bead.rotation.x = Math.PI / 2;
    return bead;
  }
  function framedPanel(p, x, y, z, w, h, field, trim) {
    box(p, x, y, z, w, h, 0.022, field);
    for (const side of [-1, 1]) {
      box(p, x + side * (w / 2 - 0.018), y, z + 0.014, 0.036, h, 0.018, trim);
      box(p, x, y + side * (h / 2 - 0.019), z + 0.014, w - 0.06, 0.038, 0.018, trim);
    }
  }
  function plant(p, x, y, z, scale, flowers = false) {
    const g = group(p, x, y, z);
    g.scale.setScalar(scale);
    vessel(
      g,
      0,
      0,
      0,
      [
        [0.16, 0],
        [0.22, 0.03],
        [0.31, 0.47],
        [0.32, 0.5],
        [0.3, 0.55],
        [0.26, 0.55],
      ],
      material("#aa7857"),
    );
    cyl(g, 0, 0.51, 0, 0.26, 0.26, 0.02, "#513f2e");
    if (flowers) {
      for (let i = 0; i < 5; i++) {
        const a = i * 2.4,
          mat = S.gardenCards[i % 2],
          branch = mesh(
            g,
            new T.PlaneGeometry(0.89 + 0.09 * (i % 3), 1.42),
            mat,
            0.14 * Math.cos(a),
            1.16 + 0.07 * Math.sin(a),
            0.14 * Math.sin(a),
          );
        branch.rotation.y = a + 0.21;
        branch.rotation.z = 0.13 * Math.sin(i * 2);
      }
      return;
    }
    const colors = ["#586946", "#748352", "#8c9a63", "#62794f"];
    for (let k = 0; k < 12; k++) {
      const a = k * 2.399,
        h = 0.95 + S.rand() * 0.68,
        dx = Math.cos(a) * (0.19 + S.rand() * 0.24),
        dz = Math.sin(a) * (0.14 + S.rand() * 0.22);
      stick(g, [0, 0.51, 0], [dx, h, dz], 0.012, "#746d47");
      for (let j = 0; j < 5; j++) {
        const t = 0.44 + j * 0.13;
        const leaf = mesh(
          g,
          leafGeometry,
          material(colors[(k + j) % 4], { side: T.DoubleSide }),
          dx * t,
          0.51 + (h - 0.51) * t,
          dz * t,
        );
        leaf.scale.setScalar(0.73 + S.rand() * 0.49);
        leaf.rotation.set(0.74 + 0.35 * Math.sin(a + j), a + 1.93 * j, 0.82 * Math.cos(a + j));
      }
    }
  }
  const unit = 0.0122,
    X = (u) => (u - 350) * unit,
    Y = (v) => (345 - v) * unit,
    F = 3.28;
  // The facade is built from wall segments, an open doorway and actual glazing.
  function wallSection(left, top, right, bottom) {
    box(
      fixed,
      X((left + right) / 2),
      Y((top + bottom) / 2),
      F - 0.07,
      (right - left) * unit,
      (bottom - top) * unit,
      0.14,
      S.plaster,
    );
  }
  wallSection(0, 0, 632, 79);
  wallSection(0, 79, 40, 345);
  wallSection(40, 79, 350, 120);
  wallSection(40, 273, 350, 345);
  wallSection(350, 79, 368, 345);
  wallSection(513, 79, 632, 345);
  for (const x of [X(8), X(354), X(517), X(625)]) box(fixed, x, 1.67, F + 0.025, 0.11, 3.34, 0.15, dark);
  for (const [y, h] of [
    [0.08, 0.14],
    [Y(78), 0.11],
    [Y(20), 0.14],
  ])
    box(fixed, X(316), y, F + 0.035, 632 * unit, h, 0.19, dark);
  for (const [left, right] of [
    [7, 349],
    [519, 627],
  ]) {
    const count = Math.floor((right - left) / 13);
    for (let i = 0; i < count; i++)
      box(
        fixed,
        X(left + ((i + 0.5) * (right - left)) / count),
        0.41,
        F + 0.026,
        ((right - left) * unit) / count - 0.009,
        0.65,
        0.055,
        dark,
      );
    box(fixed, X((left + right) / 2), 0.756, F + 0.06, (right - left) * unit, 0.048, 0.13, wood);
  }
  // Narrow clay roofing with overlapping rolled joints and exposed rafter tails.
  const tile = material("#545b54", { roughness: 0.83 });
  const roof = box(fixed, X(316), Y(18), F + 0.18, 8.05, 0.076, 0.66, tile);
  roof.rotation.x = 0.14;
  for (let i = 0; i < 41; i++) {
    const x = -4.28 + i * 0.194;
    stick(fixed, [x, Y(18) + 0.084, F - 0.12], [x, Y(18) - 0.006, F + 0.5], 0.035, tile);
    if (i % 2 === 0) box(fixed, x, Y(22) - 0.08, F + 0.15, 0.074, 0.094, 0.55, dark);
  }
  function climbingVine(x, y, z, height, spread, phase) {
    for (let j = 0; j < 5; j++) {
      const points = [];
      for (let k = 0; k < 7; k++) {
        const t = k / 6;
        points.push([
          x + spread * (Math.sin(k * 0.83 + j * 0.94 + phase) * 0.34 + t * (j - 2) * 0.25),
          y + t * height,
          z + 0.06 * Math.sin(k + j),
        ]);
      }
      pipe(fixed, points, 0.012 + (j % 2) * 0.004, dark);
      for (let n = 2; n < 31; n++) {
        const f = (n / 31) * 6,
          k = Math.floor(f),
          t = f - k,
          a = points[k],
          b = points[k + 1];
        const px = a[0] + (b[0] - a[0]) * t,
          py = a[1] + (b[1] - a[1]) * t,
          pz = a[2] + (b[2] - a[2]) * t;
        const leaf = mesh(
          fixed,
          leafGeometry,
          material(["#596e47", "#71854e", "#87975a", "#687b4d"][(j + n) % 4], { side: T.DoubleSide }),
          px,
          py,
          pz + 0.035,
        );
        leaf.rotation.set(
          0.12 * Math.sin(n),
          0.5 * Math.sin(n + j),
          (n % 2 ? 1 : -1) * (0.66 + (n % 5) * 0.18),
        );
        leaf.scale.setScalar(0.7 + (0.48 * (n % 7)) / 6);
      }
    }
  }
  climbingVine(2.95, 0.48, F + 0.18, 3.38, 0.74, 1.3);
  climbingVine(-4.14, 0.55, F + 0.17, 2.98, 0.58, 0.55);
  box(fixed, X(632) + 0.05, 2.05, -0.37, 0.15, 4.2, 7.25, S.plaster); // Tall side glazing opens onto a planted lane and admits patterned afternoon light.
  const sideX = X(0) - 0.05;
  box(fixed, sideX, 2.05, -2.91, 0.15, 4.2, 2.2, S.plaster);
  box(fixed, sideX, 2.05, 2.86, 0.15, 4.2, 0.86, S.plaster);
  box(fixed, sideX, 0.32, 0.31, 0.15, 0.64, 4.3, dark);
  box(fixed, sideX, 3.77, 0.31, 0.15, 0.89, 4.3, S.plaster);
  box(fixed, sideX, 1.99, 0.31, 0.031, 2.68, 4.3, glass);
  for (let j = 0; j <= 6; j++)
    box(fixed, sideX + 0.03, 1.99, -1.84 + j * 0.717, 0.13, 2.71, 0.047, dark);
  for (const y of [0.65, 1.98, 3.34]) box(fixed, sideX + 0.03, y, 0.3, 0.15, 0.067, 4.38, dark);
  // A miniature planted courtyard creates real parallax through the side window.
  box(fixed, -5.98, 1.85, 0.15, 0.12, 3.8, 7.1, S.plaster);
  for (let n = 0; n < 15; n++) box(fixed, -5.84, 0.84, -2.62 + n * 0.39, 0.09, 1.68, 0.34, dark);
  for (const [x, z, size] of [
    [-5.47, -1.63, 1.54],
    [-5.54, 0.09, 1.81],
    [-5.36, 1.45, 1.55],
  ])
    plant(fixed, x, 0, z, size, true);
  box(fixed, -0.41, 2.06, -4.06, 7.86, 4.2, 0.15, S.plaster);
  box(fixed, -0.41, 4.2, -0.39, 7.85, 0.15, 7.42, S.plaster);
  box(fixed, -0.41, -0.07, -0.37, 7.88, 0.14, 7.33, S.floor);
  box(fixed, 0, -0.15, 9.38, 22, 0.22, 12.22, S.stone);
  box(fixed, 5.9, -0.15, -0.4, 4.9, 0.22, 12.4, S.stone);
  for (const x of [-4.21, 3.38]) {
    box(fixed, x, 0.57, -0.39, 0.09, 1.15, 7.28, dark);
    box(fixed, x, 1.16, -0.39, 0.15, 0.08, 7.32, wood);
  }
  box(fixed, -0.4, 0.57, -3.94, 7.78, 1.16, 0.1, dark);
  box(fixed, -0.4, 1.16, -3.9, 7.8, 0.065, 0.14, wood);
  for (let j = 0; j < 7; j++)
    easedBox(fixed, -0.4, 3.99, -3.79 + j * 1.12, 7.82, 0.2, 0.15, 0.009, dark);
  for (let j = 0; j < 21; j++) box(fixed, -4.12 + j * 0.364, 0.57, -3.876, 0.023, 1.12, 0.025, wood);
  // Beyond the alley and shop windows there is always a modeled boundary at eye level.
  box(fixed, 7.9, 3.05, -0.2, 0.22, 6.2, 26, S.plaster);
  box(fixed, -6.25, 3, 5.5, 0.22, 6.1, 17, S.plaster);
  box(fixed, 4.76, 2.5, -8.2, 8, 5.1, 0.24, S.sage);
  for (const x of [-6.04, 7.72]) {
    box(fixed, x, 1.0, 3.7, 0.09, 2, 19, S.walnut);
    for (let j = 0; j < 9; j++) box(fixed, x, 2.24, -4 + j * 1.4, 0.16, 4.4, 0.13, dark);
  }
  // The view back through the glass door terminates at the garden wall across the lane.
  const lane = group(fixed, 0.3, 0, 13.5);
  const chalk = material("#cdc5ae", { roughness: 0.97 }),
    timber = material("#6d6553");
  box(lane, 0, 1.1, 0, 17, 2.2, 0.22, chalk);
  box(lane, 0, 0.23, -0.124, 17, 0.46, 0.055, "#938e7b");
  box(lane, 0, 2.23, -0.025, 17.16, 0.13, 0.38, tile);
  for (let i = 0; i < 46; i++)
    stick(lane, [-8.28 + i * 0.37, 2.32, 0.15], [-8.28 + i * 0.37, 2.28, -0.23], 0.035, tile);
  const gate = group(lane, 0.9, 0, -0.18);
  easedBox(gate, 0, 1.03, 0, 1.54, 2.06, 0.065, 0.008, timber);
  for (let i = 0; i < 14; i++)
    box(gate, -0.68 + i * 0.103, 1.02, -0.042, 0.081, 2, 0.028, i % 3 ? "#7d705b" : "#887c67");
  for (const x of [-0.83, 0.83]) easedBox(gate, x, 1.13, 0.014, 0.12, 2.26, 0.18, 0.007, timber);
  easedBox(gate, 0, 2.26, -0.012, 1.91, 0.11, 0.32, 0.008, timber);
  for (const x of [-3.6, -1.8, 2.8, 4.1]) {
    const branch = mesh(lane, new T.PlaneGeometry(2.65, 2.95), S.gardenCards[0], x, 2.08, 0.32);
    branch.rotation.z = 0.085 * Math.cos(x * 4.1);
    branch.castShadow = false;
  }
  const winL = X(40),
    winR = X(350),
    winY = (Y(120) + Y(265)) / 2,
    winH = Y(120) - Y(265);
  box(fixed, (winL + winR) / 2, winY, F, winR - winL, winH, 0.026, glass);
  // Join muntins between rails; no crossing, coincident faces on the interior side.
  const cx = (winL + winR) / 2,
    rails = [Y(265), Y(174), Y(120)];
  for (let k = 0; k < 5; k++)
    for (let j = 0; j < 2; j++) {
      const y0 = rails[j] + 0.0275,
        y1 = rails[j + 1] - 0.0275;
      easedBox(
        fixed,
        winL + (k * (winR - winL)) / 4,
        (y0 + y1) / 2,
        F + 0.02,
        0.045,
        y1 - y0,
        0.09,
        0.003,
        dark,
      );
    }
  for (const y of rails)
    easedBox(fixed, cx, y, F + 0.025, winR - winL + 0.045, 0.055, 0.12, 0.004, dark);
  // The wall ends below the cap; only this stone has a top face across the sill.
  easedBox(fixed, cx, Y(265) - 0.069, F - 0.015, winR - winL + 0.11, 0.081, 0.39, 0.011, S.marble);
  easedBox(fixed, cx, Y(265) - 0.138, F - 0.116, winR - winL + 0.06, 0.05, 0.14, 0.004, wood);
  // The striped canvas sags between its brackets and has a stitched leading edge.
  for (let i = 0; i < 9; i++) {
    const x = X(16) + i * 0.46;
    const geom = new T.PlaneGeometry(0.46, 1, 5, 10),
      pos = geom.attributes.position;
    for (let j = 0; j < pos.count; j++) {
      const t = 0.5 - pos.getY(j),
        u = pos.getX(j) / 0.46 + 0.5;
      pos.setXYZ(
        j,
        pos.getX(j),
        Y(78) - t * 0.485 - 0.065 * Math.sin(Math.PI * t),
        t * 0.665 - 0.013 * Math.sin(Math.PI * u) * Math.sin(Math.PI * t),
      );
    }
    geom.computeVertexNormals();
    const m = material(i % 2 ? "#899b7c" : "#e1cfab", { side: T.DoubleSide, roughness: 0.99 });
    mesh(fixed, geom, m, x + 0.23, 0, F + 0.012);
    if (i % 3 === 0) stick(fixed, [x, Y(118) - 0.09, F + 0.05], [x, Y(118), F + 0.65], 0.012, brass);
  }
  for (let k = 0; k < 9; k++) {
    const x = X(16) + 0.46 * k;
    const shape = new T.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(0.46, 0);
    shape.lineTo(0.46, -0.12);
    shape.quadraticCurveTo(0.23, -0.235, 0, -0.12);
    shape.closePath();
    mesh(
      fixed,
      new T.ShapeGeometry(shape),
      material(k % 2 ? "#88906b" : "#dfcca0", { side: T.DoubleSide }),
      x,
      Y(118),
      F + 0.66,
    );
  }
  box(fixed, X(421), Y(56), F + 0.07, 3.55, 0.57, 0.16, dark);
  label(fixed, X(421), Y(56), F + 0.157, 3.44, 0.48, ["三日鱼の屋", "MIKKAUO NO YA"], {
    bg: "#523e2c",
    ink: "#ecdbaf",
    width: 1024,
    height: 190,
  });
  const door = mark("door", X(368), 0, F);
  const dw = X(513) - X(368),
    dh = Y(79);
  box(door, dw / 2, dh / 2, 0, dw - 0.12, dh - 0.1, 0.035, glass);
  for (const x of [0.055, dw - 0.055]) box(door, x, dh / 2, 0, 0.11, dh, 0.145, dark);
  for (const [y, h] of [
    [0.2, 0.4],
    [dh - 0.08, 0.16],
  ])
    box(door, dw / 2, y, 0, dw, h, 0.145, dark);
  box(door, dw / 2, 0.23, 0.08, dw - 0.28, 0.24, 0.035, wood);
  box(door, dw / 2, dh - 0.23, 0.02, dw - 0.17, 0.085, 0.095, wood);
  for (const y of [1.13, 1.54]) {
    const o = cyl(door, dw - 0.19, y, 0.12, 0.035, 0.035, 0.12, brass);
    o.rotation.x = Math.PI / 2;
  }
  stick(door, [dw - 0.19, 1.13, 0.18], [dw - 0.19, 1.54, 0.18], 0.033, brass);
  const cat = group(door, 0.31, 0.73, 0.083);
  cat.userData.place = "cat";
  panel(cat, 0, 0, 0, 0.29, 0.35, S.catMap());
  slots.cat = cat;
  const chime = group(fixed, X(461), Y(79) - 0.02, F - 0.03);
  stick(chime, [0, 0, 0], [0, -0.21, 0], 0.005, brass);
  vessel(
    chime,
    0,
    -0.39,
    0,
    [
      [0.103, 0.015],
      [0.12, 0.05],
      [0.108, 0.14],
      [0.075, 0.19],
      [0.018, 0.205],
    ],
    new T.MeshPhysicalMaterial({
      color: "#cee0cf",
      roughness: 0.09,
      transparent: true,
      opacity: 0.52,
      metalness: 0.22,
      side: T.DoubleSide,
    }),
  );
  stick(chime, [0, -0.36, 0], [0, -0.58, 0], 0.004, "#886f53");
  box(chime, 0, -0.65, 0, 0.073, 0.16, 0.01, "#d8c79d");
  const board = group(fixed, -2.93, 0, 4.27);
  board.rotation.set(-0.09, 0.2, 0);
  box(board, 0, 0.7, 0, 0.83, 1.21, 0.065, wood);
  label(board, 0, 0.71, 0.04, 0.72, 1.08, ["本日手作", "抹茶生巧塔", "Coffee & Cake"], {
    bg: "#343e32",
    ink: "#eee3bb",
    chalk: true,
    width: 420,
    height: 620,
  });
  for (const x of [-0.37, 0.37]) {
    stick(board, [x, 0, 0.05], [x, 1.36, -0.04], 0.035, "#9e7750");
    stick(board, [x, 0, -0.45], [x, 1.34, -0.04], 0.033, "#957047");
  }
  plant(fixed, -3.92, 0, 3.89, 1.08, true);
  plant(fixed, 2.91, 0, 3.77, 1.2);
  plant(fixed, 2.5, 0, 4.0, 0.63);
  plant(fixed, -2.47, 0, 3.59, 0.48);
  const tubeMat = material("#594c3b");
  pipe(
    fixed,
    [
      [-4.14, 0.25, 3.36],
      [-4.12, 2.2, 3.39],
      [-4.04, 3.7, 3.47],
      [-3.96, 4.02, 3.55],
    ],
    0.045,
    tubeMat,
  );
  const lantern = group(fixed, 2.32, 2.62, 3.49);
  box(
    lantern,
    0,
    0,
    0,
    0.19,
    0.28,
    0.16,
    material("#f3d29b", { emissive: "#ffc270", emissiveIntensity: 0.45 }),
  );
  for (const x of [-0.105, 0.105])
    for (const z of [-0.09, 0.09]) box(lantern, x, 0, z, 0.018, 0.31, 0.018, dark);
  cyl(lantern, 0, 0.2, 0, 0.045, 0.19, 0.12, dark, 4);
  cyl(lantern, 0, -0.18, 0, 0.14, 0.06, 0.065, dark, 4);
  // Exterior hanging shop plaque is legible from the side-lane approach.
  const plaque = group(fixed, 2.85, 2.6, 3.37);
  box(plaque, 0, 0.4, 0.28, 0.055, 0.045, 0.64, brass);
  stick(plaque, [0, 0.37, 0.48], [0, 0.2, 0.48], 0.012, "#69553a");
  box(plaque, 0, 0, 0.48, 0.09, 0.43, 0.4, dark);
  const plaqueFace = S.sign(["咖啡", "自家焙煎"], {
    vertical: true,
    width: 240,
    height: 320,
    bg: "#d5c4a2",
    ink: "#4f604c",
  });
  for (const side of [-1, 1])
    panel(plaque, side * 0.049, 0.0, 0.48, 0.33, 0.37, plaqueFace, (side * Math.PI) / 2);
  // Mortised sign frame and darkened brass hardware on the exterior.
  for (const edge of [-1, 1]) {
    box(fixed, X(421), Y(56) + edge * 0.265, F + 0.163, 3.55, 0.023, 0.023, wood);
    for (const end of [-1, 1]) {
      const nail = cyl(
        fixed,
        X(421) + end * 1.72,
        Y(56) + edge * 0.217,
        F + 0.179,
        0.014,
        0.014,
        0.012,
        brass,
        12,
      );
      nail.rotation.x = Math.PI / 2;
    }
    for (const y of [0.42, 2.72]) {
      box(door, 0.054, y, edge * 0.081, 0.081, 0.136, 0.012, brass);
      cyl(door, 0.015, y, edge * 0.086, 0.015, 0.015, 0.145, brass);
    }
  }
  const cabinet = mark("cakes", -1.72, 0, -1.35);
  box(cabinet, 0, 0.38, 0, 2.72, 0.74, 0.99, dark);
  easedBox(cabinet, 0, 0.76, 0, 2.79, 0.09, 1.04, 0.012, S.marble);
  for (let i = 0; i < 8; i++) box(cabinet, -1.17 + i * 0.335, 0.39, 0.503, 0.31, 0.52, 0.031, wood);
  for (const x of [-1.32, 1.32])
    for (const z of [-0.47, 0.47]) easedBox(cabinet, x, 1.29, z, 0.045, 1.02, 0.045, 0.006, brass);
  const led = material("#f4e1ac", { emissive: "#ffdf96", emissiveIntensity: 0.68 });
  for (const y of [1.23, 1.78]) {
    box(cabinet, 0, y, 0, 2.68, 0.023, 0.96, glass);
    easedBox(cabinet, 0, y, 0.48, 2.73, 0.035, 0.04, 0.005, brass);
    box(cabinet, 0, y + 0.017, -0.47, 2.6, 0.018, 0.02, led);
  }
  box(cabinet, 0, 1.29, 0.49, 2.65, 1.0, 0.018, glass);
  const cabinetTrim = group(cabinet);
  for (const x of [-0.88, 0, 0.88]) framedPanel(cabinetTrim, x, 0.37, 0.532, 0.83, 0.45, dark, wood);
  box(cabinetTrim, 0, 0.09, 0.505, 2.77, 0.095, 0.065, dark);
  box(cabinetTrim, 0, 0.68, 0.506, 2.77, 0.035, 0.058, brass);
  for (const end of [-1, 1]) {
    box(cabinetTrim, end * 1.325, 1.285, 0, 0.014, 0.94, 0.92, glass);
    for (const y of [0.79, 1.77]) box(cabinetTrim, end * 1.326, y, 0, 0.048, 0.036, 1.02, brass);
    for (const y of [1.18, 1.74])
      for (const z of [-0.43, 0.43]) box(cabinetTrim, end * 1.3, y, z, 0.082, 0.025, 0.095, brass);
  }
  const dayCase = group(cabinet),
    nightCase = group(cabinet),
    pastries = [],
    priceTags = [];
  for (let i = 0; i < 8; i++) {
    const x = -1.01 + (i % 4) * 0.67,
      y = i < 4 ? 0.812 : 1.25;
    const g = M.cake(dayCase, i);
    g.position.set(x, y, -0.04);
    g.scale.setScalar(0.265);
    g.name = "dessert-" + i;
    pastries.push(g);
    priceTags.push(
      label(
        dayCase,
        x + 0.105,
        y + 0.048,
        0.264,
        0.174,
        0.067,
        [CAFE_MENU[i][0], "¥ " + CAFE_MENU[i][4]],
        {
          width: 420,
          height: 140,
        },
      ),
    );
    label(nightCase, x, y + 0.14, 0.1, 0.47, 0.25, [CAFE_MENU[i][5], "CASE FILE 0" + (i + 1)], {
      bg: "#baaa86",
      width: 470,
      height: 230,
    });
  }
  // Cocoa dust and sponge pores use a shared fine-grain height map, independent of viewing angle.
  const crumb = S.canvas(96, 96, (ctx, w, h) => {
    ctx.fillStyle = "#b5b5b5";
    ctx.fillRect(0, 0, w, h);
    for (let j = 0; j < 2100; j++) {
      const l = Math.floor(120 + S.rand() * 110);
      ctx.fillStyle = "rgb(" + l + "," + l + "," + l + ")";
      ctx.fillRect(S.rand() * w, S.rand() * h, 1 + S.rand(), 1 + S.rand());
    }
  });
  const dusting = S.canvas(256, 256, (ctx, w, h) => {
    ctx.fillStyle = "#f4efdb";
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 12400; i++) {
      const x = S.rand() * w,
        y = S.rand() * h;
      ctx.fillStyle = i % 4 ? "rgba(100,83,41,.22)" : "rgba(255,254,223,.8)";
      const size = 0.35 + S.rand() * 1.25;
      ctx.fillRect(x, y, size, size);
    }
    for (let j = 0; j < 16; j++) {
      const x = S.rand() * w,
        y = S.rand() * h,
        g = ctx.createRadialGradient(x, y, 0, x, y, 18);
      g.addColorStop(0, "rgba(122,107,49,.10)");
      g.addColorStop(1, "rgba(122,107,49,0)");
      ctx.fillStyle = g;
      ctx.fillRect(x - 18, y - 18, 36, 36);
    }
  });
  for (const pastry of pastries)
    pastry.traverse((o) => {
      if (o.isMesh && o.material.isMeshStandardMaterial) {
        if (o.userData.glazed) return;
        // Plates retain their glazed ceramic finish. Food surfaces carry grain and crumb.
        if (["e6d6ae", "f8edcf"].includes(o.material.color.getHexString())) {
          o.material = glaze;
          return;
        }
        o.material.map = dusting;
        o.material.bumpMap = crumb;
        o.material.bumpScale = 0.008;
        o.material.roughness = 0.89;
      }
    });
  const bar = mark("staff", 1.0, 0, -2.32);
  box(bar, 0, 0.52, 0, 2.68, 1.04, 0.89, dark);
  easedBox(bar, 0, 1.09, 0, 2.82, 0.115, 1.02, 0.018, S.marble);
  const barTrim = group(bar);
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * 0.87;
    framedPanel(barTrim, x, 0.47, 0.467, 0.81, 0.61, S.sage, dark);
    framedPanel(barTrim, x, 0.885, 0.473, 0.81, 0.155, wood, dark);
    pipe(
      barTrim,
      [
        [x - 0.074, 0.885, 0.49],
        [x - 0.066, 0.867, 0.53],
        [x + 0.065, 0.867, 0.53],
        [x + 0.074, 0.885, 0.49],
      ],
      0.009,
      brass,
    );
  }
  box(barTrim, 0, 0.085, 0.465, 2.7, 0.12, 0.067, dark);
  box(barTrim, 0, 1.015, 0.47, 2.71, 0.04, 0.07, wood);
  stick(barTrim, [-1.21, 0.2, 0.63], [1.21, 0.2, 0.63], 0.019, brass);
  for (const x of [-1.12, 0, 1.12]) stick(barTrim, [x, 0.14, 0.485], [x, 0.2, 0.63], 0.016, brass);
  function cup(p, x, y, z, s = 1) {
    const g = group(p, x, y, z);
    g.scale.setScalar(s);
    vessel(
      g,
      0,
      0,
      0,
      [
        [0.06, 0],
        [0.09, 0.025],
        [0.126, 0.19],
        [0.12, 0.2],
        [0.11, 0.19],
      ],
      glaze,
    );
    cyl(g, 0, 0.181, 0, 0.105, 0.105, 0.008, "#6a4936");
    ring(g, 0.124, 0.12, 0, 0.046, 0.012, "#e7d8b9");
    horizontalRing(g, 0, 0.198, 0, 0.119, 0.006, material("#d0bc98"));
    horizontalRing(g, 0, 0.026, 0, 0.083, 0.004, material("#7f927c"));
    cyl(g, 0, 0.008, 0, 0.161, 0.128, 0.012, "#e4d6ba");
    return g;
  }
  const kettle = group(bar, -0.82, 1.154, 0);
  vessel(
    kettle,
    0,
    0,
    0,
    [
      [0.11, 0],
      [0.15, 0.035],
      [0.168, 0.15],
      [0.11, 0.25],
      [0.07, 0.27],
    ],
    brass,
  );
  cyl(kettle, 0, 0.285, 0, 0.085, 0.095, 0.025, brass);
  ball(kettle, 0, 0.319, 0, 0.025, 0.025, 0.025, "#5a4a38");
  pipe(
    kettle,
    [
      [0.1, 0.06, 0],
      [0.21, 0.1, 0],
      [0.26, 0.25, 0],
      [0.34, 0.255, 0],
    ],
    0.018,
    brass,
  );
  pipe(
    kettle,
    [
      [-0.13, 0.09, 0],
      [-0.24, 0.13, 0],
      [-0.22, 0.28, 0],
      [-0.1, 0.24, 0],
    ],
    0.022,
    dark,
  );
  vessel(
    bar,
    -0.31,
    1.15,
    0,
    [
      [0.095, 0],
      [0.13, 0.03],
      [0.132, 0.12],
      [0.079, 0.18],
      [0.095, 0.22],
    ],
    new T.MeshPhysicalMaterial({
      color: "#edf7f2",
      roughness: 0.065,
      ior: 1.5,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      side: T.DoubleSide,
      clearcoat: 1,
    }),
  );
  vessel(
    bar,
    -0.31,
    1.37,
    0,
    [
      [0.045, 0],
      [0.15, 0.17],
      [0.146, 0.18],
      [0.036, 0.015],
    ],
    material(cream),
  );
  // A fluted stoneware dripper, a glass server with a coffee meniscus, and a removable drip tray.
  for (let j = 0; j < 18; j++) {
    const a = (j * Math.PI) / 9;
    stick(
      barTrim,
      [-0.31 + 0.052 * Math.cos(a - 0.35), 1.39, 0.052 * Math.sin(a - 0.35)],
      [-0.31 + 0.14 * Math.cos(a), 1.53, 0.14 * Math.sin(a)],
      0.005,
      "#d5bd93",
    );
  }
  horizontalRing(barTrim, -0.31, 1.54, 0, 0.148, 0.008, material("#ede0c5"));
  cyl(barTrim, -0.31, 1.192, 0, 0.115, 0.091, 0.068, material("#573723", { roughness: 0.19 }));
  pipe(
    barTrim,
    [
      [-0.197, 1.2, 0],
      [-0.124, 1.22, 0],
      [-0.123, 1.32, 0],
      [-0.219, 1.34, 0],
    ],
    0.013,
    wood,
  );
  box(barTrim, -0.57, 1.152, -0.005, 0.99, 0.012, 0.43, dark);
  for (let i = 0; i < 17; i++) box(barTrim, -1.018 + i * 0.056, 1.163, 0.005, 0.025, 0.01, 0.395, wood);
  for (const h of [0.055, 0.235]) horizontalRing(kettle, 0, h, 0, h < 0.1 ? 0.151 : 0.119, 0.005, brass);
  cup(bar, 0.02, 1.152, 0.16, 0.73);
  box(bar, 0.44, 1.21, -0.19, 0.29, 0.12, 0.25, dark);
  cyl(bar, 0.44, 1.4, -0.19, 0.094, 0.093, 0.29, brass);
  cyl(bar, 0.44, 1.64, -0.19, 0.15, 0.07, 0.19, "#584e3e");
  const mill = group(barTrim, 0.44, 1.72, -0.19);
  cyl(mill, 0, 0.038, 0, 0.04, 0.035, 0.073, brass);
  stick(mill, [0, 0.075, 0], [0.18, 0.09, 0.03], 0.014, brass);
  ball(mill, 0.183, 0.112, 0.03, 0.032, 0.05, 0.032, "#64452e");
  box(barTrim, 0.44, 1.217, -0.055, 0.215, 0.078, 0.027, wood);
  ball(barTrim, 0.44, 1.22, -0.03, 0.022, 0.016, 0.018, "#b69359");
  label(bar, 0.88, 1.34, 0.24, 0.53, 0.25, ["全年无休", "365 / 365"], { width: 480, height: 230 });
  box(bar, 0.82, 1.178, -0.18, 0.45, 0.053, 0.34, "#ebdebc");
  stick(bar, [0.66, 1.21, -0.2], [0.9, 1.21, -0.1], 0.012, "#43483e");
  // Paper prints, floating shelves and a ribbed linen curtain soften the joinery.
  const print = group(fixed, 3.37, 2.84, -0.16);
  print.rotation.y = -Math.PI / 2;
  box(print, 0, 0, 0, 1.02, 1.27, 0.05, dark);
  panel(
    print,
    0,
    0,
    0.032,
    0.94,
    1.19,
    S.sign(["咖啡", "風雨路 · 喫茶"], {
      vertical: true,
      bg: "#d7c6a1",
      ink: "#55634d",
      width: 370,
      height: 510,
    }),
  );
  const linen = S.canvas(128, 128, (c, w, h) => {
    c.fillStyle = "#e1d5bb";
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < w; i += 2) {
      c.fillStyle = i % 16 === 0 ? "#9c958160" : "#abb09d22";
      c.fillRect(i, 0, 1, h);
      c.fillStyle = "#fff9e13d";
      c.fillRect(0, i, w, 1);
    }
  });
  linen.wrapS = linen.wrapT = T.RepeatWrapping;
  linen.repeat.set(2, 6);
  const curtainMat = new T.MeshStandardMaterial({ map: linen, side: T.DoubleSide, roughness: 0.94 });
  const curtainY = 1.89,
    curtainZ = 3.0;
  const curtainRail = stick(fixed, [-3.92, 2.8, curtainZ], [0.07, 2.8, curtainZ], 0.01, brass);
  curtainRail.castShadow = false;
  for (const [x, side] of [
    [-3.64, -1],
    [-0.18, 1],
  ]) {
    const cg = new T.PlaneGeometry(0.49, 1.76, 64, 28),
      positions = cg.attributes.position;
    const tie = 0.44;
    const drift = (t) => side * 0.076 * Math.sin(t * Math.PI);
    for (let j = 0; j < positions.count; j++) {
      const u = positions.getX(j) / 0.49 + 0.5,
        t = positions.getY(j) / 1.76 + 0.5;
      const spread = 0.27 + 0.72 * (1 - Math.exp(-11 * (t - tie) ** 2));
      const wave = Math.sin((u * 4.1 + 0.055 * Math.sin(t * 7)) * 2 * Math.PI);
      positions.setXYZ(
        j,
        0.49 * (u - 0.5) * spread + drift(t),
        1.76 * (t - 0.5) + 0.011 * wave * (1 - t) ** 4,
        wave * (0.012 + 0.029 * spread),
      );
    }
    cg.computeVertexNormals();
    mesh(fixed, cg, curtainMat, x, curtainY, curtainZ);
    const band = group(fixed, x + drift(tie), curtainY + (tie - 0.5) * 1.76, curtainZ);
    const tieback = cyl(band, 0, 0, 0, 0.083, 0.082, 0.027, "#a29270", 28);
    tieback.scale.z = 0.44;
    for (const y of [-0.014, 0.014]) {
      const hem = horizontalRing(band, 0, y, 0, 0.082, 0.0025, brass);
      hem.scale.y = 0.44;
    }
    pipe(
      band,
      [
        [side * 0.053, 0.003, -0.023],
        [side * 0.08, -0.085, -0.012],
        [side * 0.07, -0.14, 0.009],
      ],
      0.0038,
      "#9f8a64",
    );
    for (let i = 0; i < 5; i++)
      ring(fixed, x + (i - 2) * 0.088, 2.783, curtainZ, 0.021, 0.0035, brass).rotation.y = Math.PI / 2;
  }
  const lamp = group(bar, 1.1, 1.16, -0.22);
  cyl(lamp, 0, 0.035, 0, 0.14, 0.15, 0.06, brass);
  stick(lamp, [0, 0.04, 0], [0, 0.6, 0], 0.021, brass);
  const shade = material("#4c6c4c", { metalness: 0.22, roughness: 0.35 });
  const hood = mesh(
    lamp,
    new T.SphereGeometry(1, 28, 12, 0, Math.PI * 2, 0, Math.PI * 0.53),
    shade,
    0,
    0.52,
    0,
  );
  hood.scale.set(0.25, 0.16, 0.15);
  const bulb = ball(lamp, 0, 0.49, 0, 0.115, 0.035, 0.06, "#eac996");
  const letter = group(bar, 0.32, 1.185, 0.23);
  box(letter, 0, 0, 0, 0.5, 0.022, 0.31, "#b89b70");
  const lf = label(letter, 0, 0.015, 0, 0.46, 0.27, ["匿名委托", "夜班专用"]);
  lf.rotation.x = -Math.PI / 2;
  letter.visible = false;
  const shelves = group(fixed, 0.35, 2.11, -3.86);
  box(shelves, 0, 0, 0, 3.67, 0.075, 0.35, dark);
  for (let k = 0; k < 6; k++) {
    const x = -1.48 + k * 0.33;
    vessel(
      shelves,
      x,
      0.04,
      0,
      [
        [0.085, 0],
        [0.099, 0.025],
        [0.099, 0.22],
        [0.086, 0.24],
      ],
      material(k % 2 ? "#917252" : "#766650"),
    );
    cyl(shelves, x, 0.3, 0, 0.095, 0.095, 0.035, brass);
  }
  cup(shelves, 0.98, 0.04, 0);
  cup(shelves, 1.3, 0.04, 0);
  // A fitted walnut dresser gives the rear wall a working coffee preparation area.
  const dresser = group(fixed, 0.35, 0, -3.8);
  box(dresser, 0, 0.66, 0, 3.55, 1.31, 0.37, dark);
  box(dresser, 0, 1.34, 0.015, 3.68, 0.068, 0.45, S.marble);
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 0.87;
    framedPanel(dresser, x, 0.64, 0.2, 0.81, 0.98, S.sage, wood);
    ball(dresser, x + (i % 2 ? -0.29 : 0.29), 0.91, 0.235, 0.021, 0.021, 0.017, "#bba06d");
  }
  box(dresser, 0, 2.67, -0.13, 3.64, 0.99, 0.065, S.sage);
  for (const x of [-1.82, -0.55, 0.55, 1.82]) box(dresser, x, 2.64, 0.002, 0.045, 1.08, 0.3, dark);
  for (const y of [2.13, 3.15]) box(dresser, 0, y, 0.01, 3.72, 0.074, 0.38, dark);
  box(dresser, 0, 3.205, 0.02, 3.78, 0.045, 0.42, wood);
  for (const x of [-1.18, 1.18]) {
    const front = group(dresser, x, 2.65, 0.21);
    for (const edge of [-1, 1]) {
      box(front, edge * 0.585, 0, 0, 0.043, 0.91, 0.035, wood);
      box(front, 0, edge * 0.445, 0, 1.17, 0.035, 0.033, wood);
    }
    box(front, 0, 0, 0, 1.13, 0.85, 0.009, glass);
    box(front, 0, 0.075, 0.014, 1.13, 0.021, 0.018, wood);
    ball(front, -Math.sign(x) * 0.51, -0.34, 0.034, 0.018, 0.018, 0.014, "#bd9c65");
  }
  for (let k = 0; k < 6; k++) {
    const x = -1.48 + k * 0.33;
    label(shelves, x, 0.17, 0.105, 0.132, 0.1, [["浅煎", "中煎", "深煎", "焙茶", "伯爵", "可可"][k]], {
      width: 144,
      height: 104,
      bg: "#d5c5a3",
    });
  }
  for (let column = 0; column < 2; column++) {
    const x = -0.24 + column * 0.4;
    for (let i = 0; i < 4 - column; i++)
      cyl(dresser, x, 2.188 + i * 0.035, 0.06, 0.152, 0.108, 0.032, "#e4d6b8", 32);
    cup(dresser, x, 2.19 + (4 - column) * 0.035, 0.045, 0.74);
  }
  for (const x of [-1.46, -0.7, 0.65, 1.42]) {
    pipe(
      dresser,
      [
        [x, 2.1, 0.12],
        [x, 2.0, 0.12],
        [x + 0.032, 1.968, 0.12],
        [x + 0.056, 2.013, 0.12],
      ],
      0.008,
      brass,
    );
    const g = cup(dresser, x + 0.093, 1.933, 0.12, 0.65);
    g.rotation.z = 1.72;
  }
  const portraitSlot = group(root, 0.97, 0, -3.15);
  portraitSlot.name = "yuri-portrait";
  slots.yuri = portraitSlot;
  const books = mark("journal", 3.02, 0, -0.81);
  books.rotation.y = -Math.PI / 2;
  box(books, 0, 1.0, -0.14, 1.95, 2.0, 0.12, dark);
  for (const x of [-0.97, 0.97]) easedBox(books, x, 1, 0, 0.085, 2.05, 0.52, 0.009, wood);
  for (const y of [0.11, 0.72, 1.37, 1.99]) easedBox(books, 0, y, 0.01, 2.03, 0.08, 0.55, 0.009, wood);
  const palette = ["#7c8872", "#b19c75", "#97775c", "#a59776", "#77796c"];
  for (let row = 0; row < 2; row++) {
    let x = -0.88;
    const end = row ? 0.12 : 0.52;
    for (let k = 0; x + 0.14 < end; k++) {
      const thick = 0.055 + S.rand() * 0.065,
        h = 0.28 + S.rand() * 0.2;
      const spine = group(books, x + thick / 2, row ? 0.761 : 0.152, 0.023 + S.rand() * 0.039);
      x += thick + 0.012 + (k === 3 ? 0.041 : 0);
      const cloth = palette[(2 * k + row) % 5];
      if (x + 0.14 >= end) {
        spine.rotation.z = -0.16;
        spine.position.y += thick * 0.06;
      }
      box(spine, 0, h / 2, 0, thick, h - 0.007, 0.33, "#d4c7a6");
      for (const side of [-1, 1]) box(spine, (side * thick) / 2, h / 2, 0, 0.006, h, 0.346, cloth);
      easedBox(spine, 0, h / 2, 0.176, thick + 0.007, h, 0.021, 0.004, cloth);
      for (const y of [0.04, h - 0.04]) box(spine, 0, y, 0.188, thick * 0.77, 0.004, 0.0015, "#c9b593");
    }
    for (let k = 0; k < (row ? 3 : 2); k++) {
      const b = group(books, row ? 0.47 : 0.73, (row ? 0.761 : 0.152) + k * 0.056, 0.035);
      b.rotation.y = 0.025 * (k - 1);
      box(b, 0, 0.029, 0, 0.37, 0.047, 0.31, "#d6c7a5");
      for (const y of [0.004, 0.055])
        easedBox(b, 0, y, 0, 0.38, 0.006, 0.33, 0.002, palette[(k + 2 * row) % 5]);
      box(b, 0, 0.027, 0.16, 0.38, 0.053, 0.014, palette[(k + 2 * row) % 5]);
    }
  }
  plant(books, 0.78, 0.762, 0.01, 0.25, false);
  // Each volume owns its cover, page block and ribbon. Its binding is a separate picking target.
  for (const [i, book] of SHELF_BOOKS.entries()) {
    const volume = group(books, -0.61 + i * 0.6, 1.412, 0.105);
    volume.userData.place = "book-" + book.id;
    volume.rotation.x = -0.09;
    volume.rotation.y = (i - 1) * 0.035;
    const h = [0.52, 0.49, 0.5][i],
      w = [0.37, 0.34, 0.38][i],
      depth = [0.078, 0.056, 0.048][i];
    box(volume, 0, h / 2, 0, w - 0.014, h - 0.016, depth, "#e3d4af");
    for (const z of [-depth / 2, depth / 2]) box(volume, 0, h / 2, z, w, h, 0.009, book.cloth);
    box(volume, -w / 2 + 0.016, h / 2, 0, 0.033, h, depth + 0.014, book.cloth);
    if (book.id === "novel") {
      const jacket = new T.MeshStandardMaterial({ color: "#fffaf3", roughness: 0.76 });
      const coverHeight = h - 0.008;
      panel(volume, 0, h / 2, depth / 2 + 0.009, (coverHeight * 1500) / 2128, coverHeight, jacket).name =
        "original-novel-jacket";
      const image = new Image();
      image.onload = () => {
        const tex = new T.Texture(image);
        tex.colorSpace = T.SRGBColorSpace;
        tex.anisotropy = 4;
        tex.needsUpdate = true;
        jacket.map = tex;
        jacket.color.set("#ffffff");
        jacket.needsUpdate = true;
      };
      image.src = window.NOVEL_JACKET;
    } else {
      label(volume, 0, h / 2, depth / 2 + 0.006, w - 0.014, h - 0.014, [book.title, book.credit], {
        vertical: true,
        width: 384,
        height: 560,
        bg: book.paper,
        ink: book.ink,
      });
      box(volume, -w * 0.38, h / 2, depth / 2 + 0.008, 0.017, h - 0.01, 0.003, book.cloth);
    }
    for (let k = 0; k < 6; k++)
      box(
        volume,
        w / 2 - 0.006,
        h / 2,
        -depth * 0.38 + k * depth * 0.14,
        0.002,
        h - 0.025,
        0.0015,
        "#beaf90",
      );
    if (book.id !== "novel")
      box(volume, w * 0.26, 0.031, depth / 2 + 0.011, 0.019, 0.062, 0.002, book.cloth);
  }
  const clock = mark("clock", -1.98, 2.72, -3.82);
  box(clock, 0, -0.19, 0, 0.54, 0.96, 0.12, dark);
  const face = cyl(clock, 0, 0.11, 0.08, 0.282, 0.282, 0.11, dark, 48);
  face.rotation.x = Math.PI / 2;
  const dial = cyl(clock, 0, 0.11, 0.146, 0.244, 0.244, 0.024, "#e4d1ac", 48);
  dial.rotation.x = Math.PI / 2;
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    box(
      clock,
      0.211 * Math.sin(a),
      0.11 + 0.211 * Math.cos(a),
      0.166,
      0.012,
      0.031,
      0.013,
      "#645442",
    ).rotation.z = -a;
  }
  const hr = group(clock, 0, 0.11, 0.184),
    mn = group(clock, 0, 0.11, 0.196);
  box(hr, 0, 0.059, 0, 0.018, 0.118, 0.013, "#4b4034");
  box(mn, 0, 0.084, 0, 0.012, 0.168, 0.011, "#514536");
  const pend = group(clock, 0, -0.15, 0.11);
  stick(pend, [0, 0, 0], [0, -0.31, 0], 0.009, brass);
  const bob = cyl(pend, 0, -0.32, 0, 0.065, 0.065, 0.029, brass);
  bob.rotation.x = Math.PI / 2;
  const table = mark("table", -2.68, 0, 1.72);
  const top = cyl(table, 0, 0.81, 0, 0.73, 0.7, 0.083, wood, 48);
  cyl(table, 0, 0.43, 0, 0.078, 0.102, 0.7, dark);
  cyl(table, 0, 0.09, 0, 0.26, 0.33, 0.09, dark);
  const tableTrim = group(table);
  for (const [x, z, r] of [
    [-0.87, 0.09, 1.4],
    [0.16, -0.89, 0.15],
  ]) {
    const chair = group(tableTrim, x, 0, z);
    chair.rotation.y = r;
    cyl(chair, 0, 0.44, 0, 0.25, 0.23, 0.061, "#bc9b68");
    for (let k = 0; k < 11; k++) {
      const d = (k - 5) * 0.038;
      const width = 2 * Math.sqrt(0.22 * 0.22 - d * d);
      box(chair, d, 0.475, 0, 0.009, 0.008, width, "#8f754f");
      box(chair, 0, 0.478, d, width, 0.006, 0.009, "#d2ae79");
    }
    for (const a of [-0.15, 0.15])
      for (const b of [-0.15, 0.15]) {
        stick(chair, [a * 1.3, 0.02, b * 1.3], [a, 0.43, b], 0.028, "#805f40");
        contact(chair, a * 1.3, 0.007, b * 1.3, 0.12, 0.12, 0.4, true);
      }
    for (const z of [-0.16, 0.16]) stick(chair, [-0.18, 0.24, z], [0.18, 0.24, z], 0.016, "#886444");
    for (const x of [-0.16, 0.16]) stick(chair, [x, 0.28, -0.18], [x, 0.28, 0.18], 0.016, "#886444");
    for (let j = -3; j <= 3; j++) {
      const x = j * 0.044;
      pipe(
        chair,
        [
          [x, 0.52, -0.152],
          [x * 0.93, 0.67, -0.19],
          [x * 0.95, 0.87, -0.208],
          [x, 0.946 - 0.4 * Math.abs(x), -0.22],
        ],
        0.009,
        wood,
      );
    }
    horizontalRing(chair, 0, 0.415, 0, 0.229, 0.013, dark);
    pipe(
      chair,
      [
        [-0.19, 0.44, -0.13],
        [-0.22, 0.91, -0.2],
        [0, 1, -0.24],
        [0.22, 0.91, -0.2],
        [0.19, 0.44, -0.13],
      ],
      0.032,
      dark,
    );
  }
  vessel(
    tableTrim,
    0,
    0.022,
    0,
    [
      [0.32, 0],
      [0.34, 0.035],
      [0.3, 0.08],
      [0.17, 0.11],
      [0.14, 0.16],
      [0.09, 0.22],
      [0.085, 0.29],
    ],
    dark,
  );
  for (const y of [0.2, 0.69]) horizontalRing(tableTrim, 0, y, 0, 0.094, 0.012, brass);
  horizontalRing(tableTrim, 0, 0.784, 0, 0.702, 0.008, brass);
  const meal = group(table, 0, 0.859, 0);
  cyl(meal, -0.14, 0.014, 0.07, 0.31, 0.26, 0.028, "#efe2c4");
  ball(meal, -0.14, 0.098, 0.07, 0.245, 0.09, 0.146, "#d9a34f");
  pipe(
    meal,
    [
      [-0.24, 0.169, 0.1],
      [-0.21, 0.181, 0.065],
      [-0.14, 0.185, 0.04],
      [-0.07, 0.177, 0.034],
      [-0.075, 0.17, -0.012],
    ],
    0.012,
    material("#a44c35"),
  );
  const mc = cup(meal, 0.34, 0, -0.15, 0.82);
  cyl(mc, 0, 0.191, 0, 0.104, 0.104, 0.008, "#779358");
  const evidence = group(table, 0, 0.858, 0);
  box(evidence, 0, 0.021, 0, 0.89, 0.042, 0.73, S.checker);
  vessel(
    evidence,
    -0.24,
    0.045,
    -0.16,
    [
      [0.065, 0],
      [0.105, 0.03],
      [0.12, 0.16],
      [0.07, 0.24],
      [0.043, 0.29],
      [0.055, 0.32],
    ],
    material("#ede7d8"),
  );
  const loupe = group(evidence, 0.16, 0.09, 0.12);
  loupe.rotation.x = -1.38;
  ring(loupe, 0, 0, 0, 0.127, 0.017, brass);
  stick(loupe, [0.08, -0.09, 0], [0.23, -0.24, 0], 0.023, brass);
  pipe(
    evidence,
    [
      [-0.38, 0.054, 0.22],
      [-0.1, 0.058, -0.09],
      [0.22, 0.061, 0.21],
      [0.39, 0.059, -0.22],
    ],
    0.006,
    material("#983e38"),
  );
  evidence.visible = false;
  const photo = mark("photo", -3.23, 0.78, 1.73);
  photo.rotation.set(-1.16, 0.12, -0.27);
  box(photo, 0, 0, 0, 0.17, 0.23, 0.006, "#f2e4c8");
  panel(photo, 0, 0.015, 0.005, 0.139, 0.159, S.snapshot);
  const back = label(photo, 0, 0, -0.005, 0.167, 0.225, ["西园星", "＆ 镜弦月"]);
  back.rotation.y = Math.PI;
  const haloMap = S.canvas(64, 64, (c, w, h) => {
    const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, "rgba(255,232,183,.55)");
    g.addColorStop(0.36, "rgba(255,212,142,.18)");
    g.addColorStop(1, "rgba(255,193,109,0)");
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  });
  const haloMaterial = new T.SpriteMaterial({
    map: haloMap,
    opacity: 0.4,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  });
  for (const [x, z, height] of [
    [-1.75, -1.58, 2.87],
    [0.92, -2.15, 2.8],
    [-2.6, 1.6, 2.94],
  ]) {
    stick(fixed, [x, 4, z], [x, height + 0.11, z], 0.009, "#524838");
    vessel(
      fixed,
      x,
      height,
      z,
      [
        [0.27, 0],
        [0.29, 0.025],
        [0.23, 0.12],
        [0.11, 0.2],
        [0.055, 0.23],
      ],
      material("#718068", { side: T.DoubleSide }),
    );
    cyl(fixed, x, height + 0.004, z, 0.25, 0.25, 0.013, led);
    const halo = new T.Sprite(haloMaterial);
    halo.position.set(x, height - 0.02, z);
    halo.scale.set(0.78, 0.32, 1);
    fixed.add(halo);
  }
  plant(fixed, -3.71, 0, -2.42, 0.95);
  plant(fixed, 2.72, 0, 1.76, 0.76);
  contact(root, -1.72, 0.004, -1.35, 3.32, 1.45, 0.42);
  contact(root, 1, 0.005, -2.32, 3.1, 1.28, 0.38);
  contact(root, 3.02, 0.005, -0.81, 0.83, 2.35, 0.36);
  contact(root, -2.68, 0.005, 1.72, 0.96, 0.96, 0.38, true);
  for (const [x, z] of [
    [-0.87, 0.09],
    [0.16, -0.89],
  ])
    contact(table, x, 0.004, z, 0.73, 0.68, 0.22, true);
  contact(fixed, -0.4, 0.004, -3.81, 7.75, 0.7, 0.31);
  for (let i = 0; i < 8; i++)
    contact(
      dayCase,
      -1.01 + (i % 4) * 0.67,
      (i < 4 ? 0.812 : 1.25) + 0.002,
      -0.04,
      0.52,
      0.51,
      0.29,
      true,
    );
  for (const x of [-0.61, -0.01, 0.59]) contact(books, x, 1.412, -0.015, 0.52, 0.39, 0.29);
  for (const x of [-0.82, -0.31, 0.44])
    contact(bar, x, 1.17, x === 0.44 ? -0.19 : 0, 0.43, 0.39, 0.24, true);
  point("cakes", -1.72, 1.49, -0.82);
  point("staff", 1, 1.35, -1.78);
  point("journal", 2.8, 1.15, -0.81);
  point("table", -2.7, 0.94, 1.72);
  point("clock", -1.98, 2.77, -3.66);
  point("photo", -3.23, 0.83, 1.73);
  slots.cabinet = cabinet;
  slots.bar = bar;
  slots.table = table;
  slots.books = books;
  return {
    root,
    fixed,
    hot,
    anchors,
    slots,
    door,
    cat,
    chime,
    hr,
    mn,
    pend,
    dayCase,
    nightCase,
    pastries,
    priceTags,
    fittings: [barTrim, cabinetTrim, tableTrim],
    meal,
    evidence,
    letter,
    bulb,
    shade,
    photo,
    sky: S.sky,
  };
};
