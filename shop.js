"use strict";
// A station's local origin and interaction ID remain stable when its mesh is replaced.
window.buildShop = function (scene) {
  const M = Miniature,
    { T, box, easedBox, cyl, ball, stick, group, ring, material, mesh } = M,
    S = createSurfaces(T),
    craft = createInteriorCraft(M, S);
  const root = group(scene),
    fixed = group(root),
    hot = {},
    anchors = {},
    slots = {},
    rainPanes = [];
  const wood = S.wood,
    dark = S.walnut,
    cream = "#f6e7c9",
    brass = material("#c49b54", {
      metalness: 0.86,
      roughness: 0.22,
      flatShading: false,
    });
  const dimensions = {
    left: -6.67,
    right: 3.49,
    back: -8.06,
    front: 3.28,
    eaves: 5.58,
    ridge: 7.12,
    loftHeight: 2.98,
    loftFront: -5.78,
    loftLeft: -4.25,
  };
  const placement = {
    cakes: [1.74, 0, -2.88],
    staff: [1.74, 0, 0.02],
    journal: [-0.45, 0, dimensions.back + 0.4],
    table: [-5.36, 0, 0.04],
    clock: [1.09, 2.28, dimensions.back + 0.14],
  };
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
    map: S.porcelain,
    color: "#fffcf5",
    roughness: 0.26,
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
    box(p, x, y, z, w - 0.072, h - 0.076, 0.022, field);
    for (const side of [-1, 1]) {
      box(p, x + side * (w / 2 - 0.018), y, z + 0.014, 0.036, h, 0.018, trim);
      box(p, x, y + side * (h / 2 - 0.019), z + 0.014, w - 0.072, 0.038, 0.018, trim);
    }
  }
  // Individual panes and non-overlapping joints let the mullions cast clean window shadows.
  function timberWindow(parent, x, z, width, bottom, top, divisions, angle, split, leaded = false) {
    const frame = group(parent, x, 0, z);
    frame.rotation.y = angle;
    const rail = 0.076;
    const column = 0.095;
    const heights = split === undefined ? [bottom, top] : [bottom, split, top];
    const span = (width - column) / divisions;
    for (const y of heights) easedBox(frame, 0, y, 0, width, rail, 0.15, 0.008, dark);
    for (let row = 0; row < heights.length - 1; row++) {
      const y = (heights[row] + heights[row + 1]) * 0.5;
      const height = heights[row + 1] - heights[row] - rail;
      for (let i = 0; i <= divisions; i++) {
        const localX = i * span - (width - column) / 2;
        box(frame, localX, y, 0, column, height, 0.13, dark);
        if (i < divisions) {
          const pane = panel(
            frame,
            localX + span / 2,
            y,
            0,
            span - column,
            height,
            leaded && row === heights.length - 2 ? craft.transom : glass,
          );
          rainPanes.push(craft.rainPane(pane));
        }
      }
    }
    return frame;
  }
  function plant(p, x, y, z, scale, flowers = false) {
    const g = group(p, x, y, z);
    g.scale.setScalar(scale);
    if (flowers) {
      for (let i = 0; i < 5; i++) {
        const a = i * 2.4,
          mat = S.gardenCards[i % 2],
          branch = mesh(
            g,
            new T.PlaneGeometry(0.89 + 0.09 * (i % 3), 1.42),
            mat,
            0.14 * Math.cos(a),
            0.65 + 0.07 * Math.sin(a),
            0.14 * Math.sin(a),
          );
        branch.rotation.y = a + 0.21;
        branch.rotation.z = 0.13 * Math.sin(i * 2);
      }
      return;
    }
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
          material(["#596e47", "#71854e", "#87975a", "#687b4d"][(j + n) % 4], {
            side: T.DoubleSide,
          }),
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
  const { left, right, back: rear, front, eaves, ridge, loftHeight, loftFront, loftLeft } = dimensions;
  const width = right - left,
    depth = front - rear,
    midX = (left + right) / 2,
    midZ = (rear + front) / 2;

  // Keep the familiar entrance and give its left wing and clerestory their own framing.
  const wingRight = X(0),
    wingWidth = wingRight - left;
  box(fixed, (left + wingRight) / 2, 0.32, F - 0.07, wingWidth, 0.64, 0.14, S.plaster);
  box(
    fixed,
    (left + wingRight) / 2,
    (Y(0) + 3.118) / 2,
    F - 0.07,
    wingWidth,
    Y(0) - 3.118,
    0.14,
    S.plaster,
  );
  timberWindow(fixed, (left + wingRight) / 2, F, wingWidth - 0.17, 0.66, 3.08, 3, 0, 1.95);
  easedBox(fixed, (left + wingRight) / 2, 0.607, F + 0.015, wingWidth, 0.09, 0.22, 0.01, wood);
  box(fixed, left + 0.02, 2.11, F, 0.14, 4.22, 0.2, dark);
  box(fixed, (left + wingRight) / 2, Y(18), F + 0.18, wingWidth, 0.076, 0.66, tile).rotation.x = 0.14;
  for (let x = left; x < wingRight - 0.15; x += 0.194) {
    stick(fixed, [x, Y(18) + 0.084, F - 0.12], [x, Y(18) - 0.006, F + 0.5], 0.035, tile);
  }
  {
    const clearW = 5.88,
      clearX = -2.46,
      sillY = 4.36,
      headY = 5.24;
    for (const [x0, x1] of [
      [left, clearX - clearW / 2],
      [clearX + clearW / 2, right],
    ]) {
      box(fixed, (x0 + x1) / 2, (Y(0) + eaves) / 2, F - 0.07, x1 - x0, eaves - Y(0), 0.14, S.plaster);
    }
    box(fixed, clearX, (Y(0) + sillY) / 2, F - 0.07, clearW, sillY - Y(0), 0.14, dark);
    box(fixed, clearX, (headY + eaves) / 2, F - 0.07, clearW, eaves - headY, 0.14, S.plaster);
    timberWindow(fixed, clearX, F, clearW, sillY, headY, 8, 0);
  }
  climbingVine(2.95, 0.48, F + 0.18, 3.38, 0.74, 1.3);
  climbingVine(left + 0.28, 0.55, F + 0.17, 3.25, 0.58, 0.55);

  const innerBack = rear + 0.075,
    innerFront = front - 0.14;
  const sideDepth = innerFront - innerBack,
    sideZ = (innerFront + innerBack) / 2;
  box(fixed, right, eaves / 2, sideZ, 0.15, eaves, sideDepth, S.plaster);
  const sideStart = rear + 0.22,
    sideEnd = innerFront - 0.12,
    sideCenter = (sideStart + sideEnd) / 2;
  const sideWidth = sideEnd - sideStart;
  box(fixed, left, 0.266, sideCenter, 0.15, 0.532, sideWidth, dark);
  box(fixed, left, (4.528 + eaves) / 2, sideCenter, 0.15, eaves - 4.528, sideWidth, S.plaster);
  for (const [z0, z1] of [
    [innerBack, sideStart],
    [sideEnd, innerFront],
  ]) {
    box(fixed, left, eaves / 2, (z0 + z1) / 2, 0.15, eaves, z1 - z0, S.plaster);
  }
  timberWindow(fixed, left, sideCenter, sideWidth, 0.64, 4.49, 12, Math.PI / 2, 2.62);
  const windowPosts = [2.98, 0.78, -1.52, -3.8, -6.04, rear + 0.17];
  const windowRays = craft.windowLight(fixed, left, windowPosts.slice(1));
  for (let i = 1; i < windowPosts.length; i++)
    craft.valance(fixed, left + 0.31, windowPosts[i], windowPosts[i - 1]);
  easedBox(fixed, left + 0.015, 0.58, sideCenter, 0.29, 0.09, sideWidth, 0.012, wood);
  for (const z of windowPosts) {
    easedBox(fixed, left + 0.14, eaves / 2, z, 0.23, eaves, 0.16, 0.009, dark);
  }

  // The rear opening leads into a projecting bay. The upper window belongs to the loft.
  const bayPolygon = [
    [left + 0.15, rear],
    [-5.94, rear - 1.42],
    [-3.74, rear - 1.42],
    [-3.15, rear],
  ];
  const bayNear = bayPolygon[3][0];
  const loftWindow = { x: -0.91, width: 2.43, sill: 4.27, head: 5.42 };
  const loftWinLeft = loftWindow.x - loftWindow.width / 2,
    loftWinRight = loftWindow.x + loftWindow.width / 2;
  for (const [x0, x1, y0, y1] of [
    [left, bayNear, 2.57, eaves],
    [bayNear, loftWinLeft, 0, eaves],
    [loftWinRight, right, 0, eaves],
    [loftWinLeft, loftWinRight, 0, loftWindow.sill],
    [loftWinLeft, loftWinRight, loftWindow.head, eaves],
  ]) {
    box(fixed, (x0 + x1) / 2, (y0 + y1) / 2, rear, x1 - x0, y1 - y0, 0.15, S.plaster);
  }
  timberWindow(
    fixed,
    loftWindow.x,
    rear + 0.012,
    loftWindow.width,
    loftWindow.sill,
    loftWindow.head,
    4,
    0,
    4.72,
    true,
  );
  box(fixed, midX, -0.07, midZ, width + 0.11, 0.14, depth, S.floor);
  box(fixed, -0.26, -0.15, 9.38, 23.3, 0.22, 12.22, S.stone);
  box(fixed, 5.94, -0.15, (3.27 + rear) / 2, 4.9, 0.22, 3.27 - rear, S.stone);

  box(fixed, right - 0.12, 0.56, sideZ, 0.09, 1.12, sideDepth, dark);
  easedBox(fixed, right - 0.12, 1.13, sideZ, 0.14, 0.075, sideDepth, 0.009, wood);
  const rearFinishW = right - bayNear;
  box(fixed, (right + bayNear) / 2, 0.56, rear + 0.1, rearFinishW, 1.12, 0.09, dark);
  easedBox(fixed, (right + bayNear) / 2, 1.13, rear + 0.11, rearFinishW, 0.075, 0.13, 0.008, wood);
  for (let x = bayNear + 0.22; x < right - 0.1; x += 0.39) {
    box(fixed, x, 0.56, rear + 0.15, 0.022, 1.11, 0.025, wood);
  }

  const slopeAngle = Math.atan2(ridge - eaves, width / 2);
  const slopeLength = Math.hypot(width / 2, ridge - eaves);
  for (const side of [-1, 1]) {
    const x = midX + (side * width) / 4;
    const y = (ridge + eaves) / 2;
    box(fixed, x, y, midZ, slopeLength + 0.15, 0.136, depth + 0.3, S.ceiling).rotation.z =
      -side * slopeAngle;
    box(
      fixed,
      x - side * 0.025,
      y + 0.165,
      midZ,
      slopeLength + 0.37,
      0.15,
      depth + 0.48,
      tile,
    ).rotation.z = -side * slopeAngle;
    for (let i = 0; i < 9; i++) {
      const z = rear + 0.18 + i * ((depth - 0.34) / 8);
      easedBox(fixed, x, y - 0.115, z, slopeLength + 0.03, 0.16, 0.12, 0.008, dark).rotation.z =
        -side * slopeAngle;
    }
    easedBox(
      fixed,
      side < 0 ? left + 0.05 : right - 0.05,
      eaves - 0.12,
      midZ,
      0.16,
      0.21,
      depth,
      0.008,
      dark,
    );
  }
  easedBox(fixed, midX, ridge - 0.07, midZ, 0.22, 0.23, depth + 0.25, 0.012, dark);
  const gable = new T.Shape();
  gable.moveTo(-width / 2, 0);
  gable.lineTo(width / 2, 0);
  gable.lineTo(0, ridge - eaves);
  gable.closePath();
  const gableFace = new T.ShapeGeometry(gable);
  for (const z of [rear, front]) {
    const end = mesh(
      fixed,
      gableFace,
      material("#b49a77", { side: T.DoubleSide }),
      midX,
      eaves - 0.015,
      z,
    );
    box(end, 0, (ridge - eaves) / 3, 0, 0.14, (ridge - eaves) * 0.66, 0.14, dark);
  }
  for (const z of [2.63, 0.34, -2.04, -4.95]) {
    easedBox(fixed, midX, eaves - 0.18, z, width - 0.04, 0.2, 0.18, 0.012, dark);
    stick(fixed, [midX, eaves - 0.09, z], [midX, ridge - 0.14, z], 0.057, dark);
    for (const side of [-1, 1]) {
      const x = side < 0 ? left + 0.1 : right - 0.1;
      stick(fixed, [x, eaves - 0.94, z], [x - side * 0.74, eaves - 0.19, z], 0.058, dark);
    }
  }

  craft.plantGarden(fixed, left, rear, innerFront);
  craft.gardenHorizon(fixed, midX, midZ);
  // A low bamboo screen and a stone water basin give the bay a garden foreground.
  const garden = group(fixed, -4.94, -0.057, rear - 2.58);
  const bamboo = material("#a6996d", { roughness: 0.7 });
  for (const x of [-1.66, -0.12, 1.42]) {
    cyl(garden, x, 0.56, -0.7, 0.032, 0.041, 1.12, bamboo, 12);
  }
  for (const y of [0.25, 0.84]) {
    stick(garden, [-1.7, y, -0.71], [1.46, y + 0.025, -0.71], 0.025, bamboo);
  }
  for (let i = 0; i < 16; i++) {
    const x = -1.6 + i * 0.19;
    stick(garden, [x, 0.045, -0.68], [x + 0.085, 1.03 + 0.035 * Math.sin(i), -0.68], 0.014, bamboo);
  }
  const basin = group(garden, 0.01, 0, 0.04);
  const granite = material("#878777", { roughness: 0.9, flatShading: false });
  vessel(
    basin,
    0,
    0,
    0,
    [
      [0.21, 0],
      [0.3, 0.06],
      [0.35, 0.23],
      [0.32, 0.31],
      [0.265, 0.323],
      [0.239, 0.276],
      [0.19, 0.18],
    ],
    granite,
  );
  cyl(
    basin,
    0,
    0.271,
    0,
    0.238,
    0.23,
    0.009,
    material("#667e75", { metalness: 0.29, roughness: 0.12, flatShading: false }),
    40,
  );
  stick(basin, [0.33, 0, -0.32], [0.33, 0.69, -0.32], 0.039, bamboo);
  stick(basin, [0.34, 0.643, -0.34], [0.068, 0.536, -0.06], 0.033, bamboo);
  for (const [i, x] of [-0.95, -0.54, 0.52, 0.99].entries()) {
    const rock = ball(garden, x, 0.04, 0.49 - 0.17 * Math.sin(i), 0.21, 0.096, 0.16, "#8d8979");
    rock.rotation.y = i * 1.7;
  }
  for (const [x, z, size] of [
    [left - 1.75, 2.2, 1.12],
    [left - 1.45, -0.3, 1.22],
    [left - 2.3, -2.68, 1.3],
    [left - 1.38, -4.6, 1.13],
    [-6.72, rear - 2.16, 1.41],
    [-3.83, rear - 2.74, 1.68],
    [-1.62, rear - 1.46, 1.3],
  ])
    plant(fixed, x, 0, z, size, true);
  for (const [x, z, height, spread, twist] of [
    [left - 2.76, 1.72, 4.05, 1.68, 0.46],
    [left - 3.18, -2.45, 4.82, 1.89, 2.36],
    [left - 2.18, -6.67, 3.75, 1.45, 1.18],
    [-5.88, rear - 3.69, 3.44, 1.52, 2.79],
    [-3.47, rear - 3.52, 4.24, 1.94, 0.83],
  ])
    craft.maple(fixed, x, z, height, spread, twist);
  // The front alley remains enclosed even when viewed from upstairs.
  box(fixed, 7.9, 3.05, -0.2, 0.22, 6.2, 26, S.plaster);
  box(fixed, -10.88, 3, 6.54, 0.22, 6.1, 9.2, S.plaster);
  box(fixed, 4.76, 2.5, rear - 1.96, 8, 5.1, 0.24, S.sage);
  for (const x of [-10.74, 7.72]) {
    const length = x < 0 ? 8.8 : 19;
    box(fixed, x, 1.0, x < 0 ? 6.54 : 3.7, 0.09, 2, length, S.walnut);
    for (let j = 0; j < 9; j++) box(fixed, x, 2.24, 2.2 + j * 1.2, 0.16, 4.4, 0.13, dark);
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
  rainPanes.push(craft.rainPane(panel(fixed, (winL + winR) / 2, winY, F, winR - winL, winH, glass)));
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
    const m = material(i % 2 ? "#899b7c" : "#e1cfab", {
      side: T.DoubleSide,
      roughness: 0.99,
    });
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
  panel(door, dw / 2, (0.4 + dh - 0.16) / 2, 0, dw - 0.22, dh - 0.56, glass);
  for (const x of [0.055, dw - 0.055]) box(door, x, dh / 2, 0, 0.11, dh, 0.145, dark);
  for (const [y, h] of [
    [0.2, 0.4],
    [dh - 0.08, 0.16],
  ])
    box(door, dw / 2, y, 0, dw - 0.22, h, 0.145, dark);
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
  const cabinet = mark("cakes", ...placement.cakes);
  cabinet.rotation.y = -Math.PI / 2;
  box(cabinet, 0, 0.38, 0, 2.72, 0.74, 0.99, dark);
  easedBox(cabinet, 0, 0.76, 0, 2.79, 0.09, 1.04, 0.012, S.marble);
  for (let i = 0; i < 8; i++) box(cabinet, -1.17 + i * 0.335, 0.39, 0.503, 0.31, 0.52, 0.031, wood);
  for (const x of [-1.32, 1.32])
    for (const z of [-0.47, 0.47]) easedBox(cabinet, x, 1.29, z, 0.045, 1.02, 0.045, 0.006, brass);
  const led = material("#f4e1ac", {
    emissive: "#ffdf96",
    emissiveIntensity: 0.68,
  });
  for (const y of [1.23, 1.78]) {
    panel(cabinet, 0, y + 0.01, 0, 2.68, 0.94, glass).rotation.x = -Math.PI / 2;
    easedBox(cabinet, 0, y, 0.48, 2.73, 0.035, 0.04, 0.005, brass);
    box(cabinet, 0, y + 0.017, -0.47, 2.6, 0.018, 0.02, led);
  }
  panel(cabinet, 0, 1.29, 0.49, 2.65, 1.0, glass);
  const cabinetTrim = group(cabinet);
  for (const x of [-0.88, 0, 0.88]) framedPanel(cabinetTrim, x, 0.37, 0.532, 0.83, 0.45, dark, wood);
  box(cabinetTrim, 0, 0.09, 0.505, 2.77, 0.095, 0.065, dark);
  box(cabinetTrim, 0, 0.68, 0.506, 2.77, 0.035, 0.058, brass);
  for (const end of [-1, 1]) {
    panel(cabinetTrim, end * 1.325, 1.285, 0, 0.92, 0.94, glass, (end * Math.PI) / 2);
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
    const archive = group(nightCase, x, y + 0.035, -0.04);
    archive.rotation.x = -0.19;
    const kraft = i % 2 ? "#b29770" : "#bca379";
    easedBox(archive, 0, 0.139, 0, 0.46, 0.275, 0.092, 0.007, kraft);
    easedBox(archive, -0.13, 0.275, 0, 0.146, 0.046, 0.076, 0.005, kraft);
    const flap = easedBox(archive, 0, 0.209, 0.049, 0.432, 0.12, 0.011, 0.004, "#ccb285");
    flap.rotation.z = i % 2 ? 0.015 : -0.015;
    label(archive, 0, 0.129, 0.054, 0.366, 0.124, [CAFE_MENU[i][5], "CASE FILE 0" + (i + 1)], {
      bg: "#d7c59d",
      width: 480,
      height: 160,
    });
    const seal = cyl(archive, 0.12, 0.201, 0.057, 0.022, 0.023, 0.007, "#8a4537", 16);
    seal.rotation.x = Math.PI / 2;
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
  const pastryFinishes = new Map();
  for (const pastry of pastries)
    pastry.traverse((o) => {
      if (o.isMesh && o.material.isMeshStandardMaterial) {
        if (o.userData.glazed) return;
        // Plates retain their glazed ceramic finish. Food surfaces carry grain and crumb.
        if (["e6d6ae", "f8edcf"].includes(o.material.color.getHexString())) {
          o.material = glaze;
          return;
        }
        if (!pastryFinishes.has(o.material)) {
          const finish = o.material.clone();
          Object.assign(finish, { map: dusting, bumpMap: crumb, bumpScale: 0.008, roughness: 0.89 });
          pastryFinishes.set(o.material, finish);
        }
        o.material = pastryFinishes.get(o.material);
      }
    });
  const bar = mark("staff", ...placement.staff);
  bar.rotation.y = -Math.PI / 2;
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
  const brewedCoffee = material("#593723", { roughness: 0.16, flatShading: false });
  function cup(p, x, y, z, s = 1, served = true) {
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
        [0.089, 0.056],
        [0.063, 0.028],
        [0.001, 0.026],
      ],
      glaze,
    );
    ring(g, 0.124, 0.12, 0, 0.046, 0.012, glaze);
    horizontalRing(g, 0, 0.198, 0, 0.119, 0.006, material("#d0bc98"));
    horizontalRing(g, 0, 0.026, 0, 0.083, 0.004, material("#7f927c"));
    if (served) {
      cyl(g, 0, 0.181, 0, 0.108, 0.105, 0.006, brewedCoffee, 40);
      cyl(g, 0, 0.008, 0, 0.161, 0.128, 0.012, glaze);
    }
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
  label(bar, 0.88, 1.34, 0.24, 0.53, 0.25, ["全年无休", "365 / 365"], {
    width: 480,
    height: 230,
  });
  box(bar, 0.82, 1.178, -0.18, 0.45, 0.053, 0.34, "#ebdebc");
  stick(bar, [0.66, 1.21, -0.2], [0.9, 1.21, -0.1], 0.012, "#43483e");
  // Paper prints, floating shelves and a ribbed linen curtain soften the joinery.
  const print = group(fixed, right - 0.089, 2.31, placement.cakes[2]);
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
  const curtainMat = new T.MeshStandardMaterial({
    map: linen,
    side: T.DoubleSide,
    roughness: 0.94,
  });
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
  const shade = new T.MeshPhysicalMaterial({
    color: "#254f37",
    metalness: 0.04,
    roughness: 0.26,
    thickness: 0.024,
    ior: 1.43,
    clearcoat: 0.8,
  });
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
  const shelves = group(fixed, right - 0.3, 2.17, placement.staff[2]);
  shelves.rotation.y = -Math.PI / 2;
  // The dresser crosspiece also serves as the shelf for cups and tins.
  const tinPositions = [-1.54, -1.26, -0.98, -0.7, 0.6, 0.87];
  for (const [k, x] of tinPositions.entries()) {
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
  cup(shelves, 1.21, 0.04, 0, 1, false);
  cup(shelves, 1.55, 0.04, 0, 1, false);
  // A fitted walnut dresser gives the rear wall a working coffee preparation area.
  const dresser = group(fixed, right - 0.32, 0, placement.staff[2]);
  dresser.rotation.y = -Math.PI / 2;
  box(dresser, 0, 0.66, 0, 3.55, 1.31, 0.37, dark);
  box(dresser, 0, 1.34, 0.015, 3.68, 0.068, 0.45, S.marble);
  panel(dresser, 0, 1.75, -0.142, 3.55, 0.75, S.tileFinish);
  // Folded gussets give the bean packets a different silhouette from the tins above.
  function coffeeBag(x, yaw, name, ink) {
    const bag = group(dresser, x, 1.375, 0.044);
    bag.rotation.y = yaw;
    const profile = new T.Shape();
    profile.moveTo(-0.084, 0);
    profile.lineTo(0.084, 0);
    profile.lineTo(0.102, 0.045);
    profile.lineTo(0.084, 0.234);
    profile.lineTo(0.057, 0.297);
    profile.lineTo(-0.064, 0.29);
    profile.lineTo(-0.087, 0.229);
    profile.closePath();
    mesh(
      bag,
      new T.ExtrudeGeometry(profile, {
        depth: 0.095,
        bevelEnabled: true,
        bevelSize: 0.006,
        bevelThickness: 0.007,
        bevelSegments: 2,
      }),
      material("#b79363", { roughness: 0.93 }),
      0,
      0.006,
      -0.057,
    );
    easedBox(bag, 0, 0.298, -0.009, 0.157, 0.035, 0.057, 0.006, "#ac895f").rotation.z = -0.035;
    label(bag, 0, 0.148, 0.047, 0.124, 0.128, [name, "自家焙煎"], {
      width: 160,
      height: 176,
      bg: "#e3d6b8",
      ink,
    });
  }
  coffeeBag(-1.43, 0.12, "浅煎", "#657457");
  coffeeBag(-1.17, -0.09, "深煎", "#815942");
  const filters = group(dresser, -0.76, 1.375, 0.026);
  easedBox(filters, 0, 0.043, 0, 0.283, 0.086, 0.133, 0.01, wood);
  const filterShape = new T.Shape();
  filterShape.moveTo(-0.035, 0);
  filterShape.lineTo(-0.119, 0.155);
  filterShape.quadraticCurveTo(0, 0.203, 0.119, 0.155);
  filterShape.lineTo(0.035, 0);
  filterShape.closePath();
  const foldedPaper = new T.ShapeGeometry(filterShape);
  for (let i = 0; i < 5; i++) {
    const sheet = mesh(
      filters,
      foldedPaper,
      material(i % 2 ? "#ecddba" : "#e1cba3", { side: T.DoubleSide }),
      i * 0.004,
      0.032 + 0.003 * i,
      -0.037 + i * 0.015,
    );
    sheet.rotation.x = -0.07 + i * 0.046;
  }
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 0.87;
    framedPanel(dresser, x, 0.64, 0.2, 0.81, 0.98, S.sage, wood);
    ball(dresser, x + (i % 2 ? -0.29 : 0.29), 0.91, 0.235, 0.021, 0.021, 0.017, "#bba06d");
  }
  box(dresser, 0, 2.67, -0.13, 3.64, 0.99, 0.065, S.sage);
  for (const x of [-1.82, -0.55, 0.55, 1.82]) box(dresser, x, 2.64, 0.002, 0.045, 1.08, 0.3, dark);
  for (const y of [2.168, 3.15]) box(dresser, 0, y, 0.01, 3.72, 0.074, 0.38, dark);
  box(dresser, 0, 3.205, 0.02, 3.78, 0.045, 0.42, wood);
  for (const x of [-1.18, 1.18]) {
    const front = group(dresser, x, 2.65, 0.21);
    for (const edge of [-1, 1]) {
      box(front, edge * 0.585, 0, 0, 0.043, 0.91, 0.035, wood);
      box(front, 0, edge * 0.445, 0, 1.17, 0.035, 0.033, wood);
    }
    panel(front, 0, 0, 0, 1.13, 0.85, glass);
    box(front, 0, 0.075, 0.014, 1.13, 0.021, 0.018, wood);
    ball(front, -Math.sign(x) * 0.51, -0.34, 0.034, 0.018, 0.018, 0.014, "#bd9c65");
  }
  for (const [k, x] of tinPositions.entries()) {
    label(shelves, x, 0.17, 0.105, 0.132, 0.1, [["浅煎", "中煎", "深煎", "焙茶", "伯爵", "可可"][k]], {
      width: 144,
      height: 104,
      bg: "#d5c5a3",
    });
  }
  for (let column = 0; column < 2; column++) {
    const x = -0.24 + column * 0.4;
    for (let i = 0; i < 4 - column; i++)
      cyl(dresser, x, 2.222 + i * 0.035, 0.06, 0.152, 0.108, 0.032, "#e4d6b8", 32);
    cup(dresser, x, 2.222 + (4 - column) * 0.035, 0.045, 0.74, false);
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
    const g = cup(dresser, x + 0.101, 1.914, 0.12, 0.65, false);
    g.rotation.z = 1.72;
  }
  const beanCard = group(dresser, 0.07, 1.73, 0.012);
  beanCard.rotation.z = -0.012;
  easedBox(beanCard, 0, 0, 0, 0.84, 0.42, 0.038, 0.009, wood);
  label(beanCard, 0, 0, 0.021, 0.802, 0.383, ["今日手冲", "日选手冲    ¥26", "冰手冲    ¥28"], {
    bg: "#45564c",
    ink: "#f2e5cd",
    chalk: true,
    width: 512,
    height: 256,
  });
  for (const x of [-0.29, 0.29]) {
    stick(beanCard, [x, 0.2, -0.01], [x, 0.397, -0.02], 0.0045, "#826e50");
  }
  const portraitSlot = group(root, right - 0.31, 0, placement.staff[2] + 0.83);
  portraitSlot.rotation.y = -Math.PI / 2;
  portraitSlot.name = "yuri-portrait";
  slots.yuri = portraitSlot;
  const books = mark("journal", ...placement.journal);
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
      const jacket = new T.MeshStandardMaterial({
        color: "#fffaf3",
        roughness: 0.76,
      });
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
      image.src = window.NOVEL_JACKET || "assets/cover.webp";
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
  const clock = mark("clock", ...placement.clock);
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
  const table = mark("table", ...placement.table);
  cyl(table, 0, 0.81, 0, 0.73, 0.7, 0.083, S.tableOak, 48);
  cyl(table, 0, 0.43, 0, 0.078, 0.102, 0.7, dark);
  cyl(table, 0, 0.09, 0, 0.26, 0.33, 0.09, dark);
  const tableTrim = group(table);
  const woven = S.canvas(128, 128, (ctx, w, h) => {
    ctx.fillStyle = "#c8a777";
    ctx.fillRect(0, 0, w, h);
    for (let j = 0; j < 12; j++) {
      for (let i = 0; i < 12; i++) {
        const x = (i + (j % 2) * 0.51) * 11;
        const y = j * 11;
        ctx.fillStyle = "#876744";
        ctx.fillRect(x + 2, y + 2, 6, 5);
        ctx.fillStyle = "#edd1a0";
        ctx.fillRect(x + 2, y + 7, 8, 1.5);
      }
    }
  });
  const cane = new T.MeshStandardMaterial({
    map: woven,
    roughness: 0.93,
    side: T.DoubleSide,
  });
  const upholstered = S.upholstery("#d4bd94");
  const sageFabric = S.upholstery("#a3ae8b");
  const shadeFabric = S.upholstery("#89977c");
  const almondFabric = S.upholstery("#eddbb6");
  const backrestOutline = new T.Shape();
  backrestOutline.moveTo(-0.11, 0);
  backrestOutline.quadraticCurveTo(-0.22, 0.03, -0.21, 0.24);
  backrestOutline.quadraticCurveTo(-0.21, 0.4, 0, 0.4);
  backrestOutline.quadraticCurveTo(0.21, 0.4, 0.21, 0.24);
  backrestOutline.quadraticCurveTo(0.22, 0.03, 0.11, 0);
  backrestOutline.closePath();
  const backrest = new T.ShapeGeometry(backrestOutline, 9);
  const backrestUV = backrest.attributes.uv;
  for (let i = 0; i < backrestUV.count; i++)
    backrestUV.setXY(i, (backrestUV.getX(i) + 0.22) / 0.44, backrestUV.getY(i) / 0.4);
  const chairBow = [
    [-0.19, 0.426, -0.12],
    [-0.21, 0.67, -0.211],
    [-0.177, 0.86, -0.251],
    [0, 0.897, -0.255],
    [0.177, 0.86, -0.251],
    [0.21, 0.67, -0.211],
    [0.19, 0.426, -0.12],
  ];
  function chairAt(parent, x, z, yaw, seat = upholstered) {
    const chair = group(parent, x, 0, z);
    chair.rotation.y = yaw;
    cyl(chair, 0, 0.434, 0, 0.25, 0.234, 0.063, wood, 24);
    cyl(chair, 0, 0.475, 0, 0.228, 0.237, 0.054, seat, 24);
    mesh(chair, backrest, cane, 0, 0.49, -0.22).rotation.x = -0.1;
    pipe(chair, chairBow, 0.025, dark);
    stick(chair, [-0.17, 0.51, -0.193], [0.17, 0.51, -0.193], 0.019, wood);
    for (const a of [-0.15, 0.15]) {
      for (const b of [-0.15, 0.15]) {
        stick(chair, [a * 1.27, 0.014, b * 1.25], [a, 0.42, b], 0.025, "#805f40");
      }
      stick(chair, [-0.17, 0.2, a], [0.17, 0.2, a], 0.012, "#886444");
    }
    contact(chair, 0, 0.006, 0, 0.6, 0.63, 0.25, true);
  }
  chairAt(tableTrim, 0.07, 0.94, Math.PI - 0.13, sageFabric);
  chairAt(tableTrim, -0.13, -0.92, 0.1, sageFabric);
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
  const photo = mark("photo", 0, 0, 0);
  table.add(photo);
  photo.position.set(-0.57, 0.89, 0.3);
  photo.rotation.set(-1.36, 0.12, -0.27);
  box(photo, 0, 0, 0, 0.17, 0.23, 0.006, "#f2e4c8");
  panel(photo, 0, 0.015, 0.005, 0.139, 0.159, S.snapshot);
  const back = label(photo, 0, 0, -0.005, 0.167, 0.225, ["西园星", "＆ 镜弦月"]);
  back.rotation.y = Math.PI;
  function littleTable(parent, radius, height) {
    cyl(parent, 0, height - 0.037, 0, radius, radius - 0.018, 0.074, S.tableOak, 48);
    horizontalRing(parent, 0, height - 0.037, 0, radius - 0.014, 0.012, dark);
    cyl(parent, 0, height * 0.47, 0, 0.054, 0.078, height * 0.83, dark, 20);
    cyl(parent, 0, 0.048, 0, 0.18, 0.251, 0.079, dark, 28);
    contact(parent, 0, 0.005, 0, 0.83, 0.79, 0.23, true);
  }
  function flowersAt(parent, x, y, z) {
    vessel(
      parent,
      x,
      y,
      z,
      [
        [0.033, 0],
        [0.067, 0.029],
        [0.05, 0.1],
        [0.023, 0.145],
        [0.034, 0.171],
      ],
      glaze,
    );
    for (let i = 0; i < 4; i++) {
      const a = i * 2.39;
      const tip = [x + Math.cos(a) * 0.077, y + 0.25 + (i % 2) * 0.033, z + Math.sin(a) * 0.071];
      stick(parent, [x, y + 0.12, z], tip, 0.0038, "#728460");
      for (let k = 0; k < 4; k++) {
        const theta = (k * Math.PI) / 2;
        ball(
          parent,
          tip[0] + Math.cos(theta) * 0.014,
          tip[1],
          tip[2] + Math.sin(theta) * 0.014,
          0.017,
          0.01,
          0.017,
          "#f0e4ce",
        );
      }
      ball(parent, tip[0], tip[1] + 0.006, tip[2], 0.011, 0.009, 0.011, "#c9a35b");
    }
  }
  // One story table plus three differently dressed tables face the tall garden windows.
  const seating = group(fixed);
  for (const [i, z] of [2.12, -1.97, -3.96].entries()) {
    const pair = group(seating, placement.table[0] - (i === 2 ? 0.14 : 0), 0, z);
    pair.name = "window-pair-" + (i + 1);
    littleTable(pair, i === 1 ? 0.49 : 0.52, 0.768);
    chairAt(pair, 0.07 - 0.13 * i, 0.74, Math.PI - 0.13, i === 1 ? sageFabric : upholstered);
    chairAt(pair, -0.05 + 0.1 * i, -0.75, 0.18 - i * 0.22, i === 1 ? sageFabric : upholstered);
    flowersAt(pair, -0.19, 0.775, 0.11);
    if (i === 1) craft.napkinAndSpoon(pair, 0.16, 0.77, 0.12, -0.19);
    if (i !== 1) cup(pair, 0.16, 0.77, -0.05, 0.72);
  }

  const bay = mark("bay", 0, 0, 0);
  const bayShape = new T.Shape(bayPolygon.map(([x, z]) => new T.Vector2(x, -z)));
  bayShape.closePath();
  const baySurface = new T.ShapeGeometry(bayShape);
  const bayUV = baySurface.attributes.uv;
  for (let i = 0; i < bayUV.count; i++)
    bayUV.setXY(i, (bayUV.getX(i) - left) / width, (bayUV.getY(i) + front) / depth);
  mesh(bay, baySurface, S.floor, 0, 0, 0).rotation.x = -Math.PI / 2;
  const bayCeiling = wood.clone();
  bayCeiling.side = T.DoubleSide;
  mesh(bay, baySurface, bayCeiling, 0, 2.61, 0).rotation.x = -Math.PI / 2;
  const bayAngles = bayPolygon
    .slice(1)
    .map(([x, z], i) => Math.atan2(z - bayPolygon[i][1], x - bayPolygon[i][0]));
  for (let side = 0; side < bayPolygon.length - 1; side++) {
    const [x0, z0] = bayPolygon[side],
      [x1, z1] = bayPolygon[side + 1];
    const span = Math.hypot(x1 - x0, z1 - z0);
    const wing = group(bay, (x0 + x1) / 2, 0, (z0 + z1) / 2);
    wing.rotation.y = Math.atan2(z0 - z1, x1 - x0);
    // Cut the ends of all three built-in seats on their shared angle bisectors.
    // At the front edge the join is shorter than at the glass.
    const cutLeft = side ? Math.tan((bayAngles[side] - bayAngles[side - 1]) / 2) : 0;
    const cutRight = side < 2 ? Math.tan((bayAngles[side + 1] - bayAngles[side]) / 2) : 0;
    function builtIn(x, y, z, w, h, d, radius, mat) {
      const piece = easedBox(wing, x, y, z, w, h, d, radius, mat);
      piece.geometry = piece.geometry.clone();
      const pos = piece.geometry.attributes.position;
      for (let k = 0; k < pos.count; k++) {
        const t = 0.5 + (x + pos.getX(k)) / span;
        pos.setX(k, pos.getX(k) + (z + pos.getZ(k)) * ((1 - t) * cutLeft - t * cutRight));
      }
      piece.geometry.computeVertexNormals();
      return piece;
    }
    builtIn(0, 0.249, 0, span, 0.55, 0.17, 0.004, dark);
    timberWindow(wing, 0, 0, span - 0.075, 0.56, 2.48, side === 1 ? 3 : 2, 0, 1.62, true);
    builtIn(0, 2.55, 0.014, span, 0.14, 0.23, 0.008, dark);
    builtIn(0, 0.54, 0.045, span, 0.07, 0.257, 0.007, wood);
    const benchW = span - 0.012;
    builtIn(0, 0.224, 0.23, benchW, 0.45, 0.52, 0.008, dark);
    for (const x of [-benchW * 0.25, benchW * 0.25]) {
      const t = 0.5 + x / span;
      const faceCenter = x + 0.49 * ((1 - t) * cutLeft - t * cutRight);
      const faceWidth = (benchW * (1 - (0.49 * (cutLeft + cutRight)) / span)) / 2;
      framedPanel(wing, faceCenter, 0.22, 0.49, faceWidth - 0.032, 0.31, wood, dark);
      builtIn(x, 0.483, 0.278, benchW / 2 - 0.016, 0.113, 0.43, 0.038, sageFabric);
      builtIn(x, 0.468, 0.278, benchW / 2 - 0.013, 0.011, 0.433, 0.005, shadeFabric);
      builtIn(x, 0.655, 0.152, benchW / 2 - 0.021, 0.264, 0.113, 0.035, shadeFabric);
    }
    if (side !== 1) {
      const cushion = easedBox(
        wing,
        side === 0 ? 0.19 : -0.22,
        0.685,
        0.24,
        0.32,
        0.33,
        0.113,
        0.045,
        craft.cushionPrint,
      );
      cushion.rotation.set(-0.27, 0.1, side === 0 ? -0.21 : 0.18);
    }
  }
  const bayTable = group(bay, -4.84, 0, rear - 0.17);
  littleTable(bayTable, 0.43, 0.698);
  flowersAt(bayTable, 0.03, 0.703, -0.11);
  cup(bayTable, -0.17, 0.703, 0.09, 0.68);
  craft.napkinAndSpoon(bayTable, 0.16, 0.7, 0.11, -0.28);
  // Framing spans the room opening, but leaves the bay's floor clear to the main aisle.
  easedBox(
    fixed,
    (left + 0.15 + bayNear) / 2,
    2.563,
    rear + 0.019,
    bayNear - left - 0.15,
    0.161,
    0.23,
    0.01,
    dark,
  );
  for (const x of [left + 0.15, bayNear])
    easedBox(fixed, x, 1.265, rear + 0.018, 0.125, 2.53, 0.22, 0.009, dark);

  const stairX = -2.58,
    stairWidth = 1.18,
    steps = 17,
    treadLength = 0.24;
  const stairStart = loftFront + steps * treadLength;
  const rise = loftHeight / steps;
  const loftFloor = group(fixed, 0, loftHeight, 0);
  const loftSpan = right - loftLeft,
    loftDepth = loftFront - rear;
  const loftMid = (right + loftLeft) / 2,
    loftZ = (loftFront + rear) / 2;
  easedBox(loftFloor, loftMid, -0.102, loftZ, loftSpan, 0.204, loftDepth, 0.008, S.floor);
  easedBox(loftFloor, loftMid, -0.17, loftFront + 0.027, loftSpan, 0.226, 0.16, 0.011, dark);
  easedBox(loftFloor, loftLeft, -0.147, loftZ, 0.14, 0.21, loftDepth, 0.01, dark);
  for (let i = 0; i < 14; i++) {
    const x = loftLeft + 0.27 + i * ((loftSpan - 0.54) / 13);
    easedBox(loftFloor, x, -0.192, loftZ, 0.087, 0.09, loftDepth - 0.06, 0.007, wood);
  }
  function galleryRail(x0, z0, x1, z1, sharedStart = false, sharedEnd = false) {
    const span = Math.hypot(x1 - x0, z1 - z0);
    const guard = group(loftFloor, (x0 + x1) / 2, 0, (z0 + z1) / 2);
    guard.rotation.y = Math.atan2(z0 - z1, x1 - x0);
    easedBox(guard, 0, 0.94, 0, span - 0.092, 0.083, 0.104, 0.008, wood);
    easedBox(guard, 0, 0.106, 0, span - 0.092, 0.052, 0.064, 0.006, dark);
    for (const x of [...(sharedStart ? [] : [-span / 2]), ...(sharedEnd ? [] : [span / 2])]) {
      easedBox(guard, x, 0.49, 0, 0.092, 0.98, 0.092, 0.008, dark);
      ball(guard, x, 1.011, 0, 0.048, 0.045, 0.048, "#805c42");
    }
    const count = Math.ceil(span / 0.166);
    for (let i = 1; i < count; i++) {
      const x = -span / 2 + (i * span) / count;
      box(guard, x, 0.52, 0, 0.028, 0.81, 0.031, dark);
      cyl(guard, x, 0.6, 0, 0.018, 0.012, 0.14, wood, 10);
    }
  }
  galleryRail(loftLeft + 0.04, rear + 0.09, loftLeft + 0.04, loftFront);
  galleryRail(loftLeft + 0.04, loftFront, stairX - stairWidth / 2 - 0.026, loftFront, true, true);
  galleryRail(stairX + stairWidth / 2 + 0.026, loftFront, right - 0.085, loftFront, true);
  for (const x of [loftLeft + 0.04, 0.96, right - 0.08])
    easedBox(fixed, x, 1.365, loftFront - 0.056, 0.163, 2.73, 0.17, 0.01, dark);
  // The clickable stair assembly follows the exact run used for the camera route.
  const stair = mark("loft", stairX, 0, stairStart);
  const runnerMap = S.canvas(192, 384, (c, w, h) => {
    c.fillStyle = "#63776f";
    c.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 3) {
      c.fillStyle = y % 6 ? "#d9dbc12b" : "#273d342e";
      c.fillRect(0, y, w, 1);
    }
    for (const end of [0, 1]) {
      for (const [pos, thick] of [
        [12, 2],
        [17, 5],
        [28, 1],
      ]) {
        c.fillStyle = "#c6ba95";
        c.fillRect(0, end ? h - pos - thick : pos, w, thick);
      }
    }
  });
  const runner = panel(
    stair,
    0,
    0.004,
    0.79,
    1.11,
    1.42,
    new T.MeshStandardMaterial({ map: runnerMap, roughness: 0.97 }),
  );
  runner.rotation.x = -Math.PI / 2;
  for (let i = 0; i < steps; i++) {
    const h = (i + 1) * rise;
    const z = -(i + 0.5) * treadLength;
    // Open timber treads rest on two continuous stringers. Only the front riser
    // closes each step, so successive steps cannot leave overlapping side faces.
    box(
      stair,
      0,
      h - (rise + 0.05) / 2,
      z + treadLength / 2 - 0.012,
      stairWidth - 0.086,
      rise - 0.05,
      0.024,
      dark,
    );
    easedBox(stair, 0, h - 0.025, z + 0.012, stairWidth, 0.05, treadLength + 0.025, 0.009, wood);
    box(stair, 0, h - 0.034, z + treadLength / 2 + 0.026, stairWidth - 0.066, 0.012, 0.006, "#b38556");
  }
  for (const side of [-1, 1]) {
    const x = side * (stairWidth / 2 + 0.026);
    const length = steps * treadLength;
    const railZ = -length / 2;
    const angle = Math.atan2(loftHeight, length);
    easedBox(
      stair,
      x,
      loftHeight / 2 + 0.94,
      railZ,
      0.079,
      0.064,
      Math.hypot(length, loftHeight) + 0.05,
      0.008,
      wood,
    ).rotation.x = angle;
    box(
      stair,
      x,
      loftHeight / 2 - 0.006,
      railZ,
      0.087,
      0.21,
      Math.hypot(length, loftHeight),
      dark,
    ).rotation.x = angle;
    for (const [y, z] of [
      [0, 0.02],
      [loftHeight, -length],
    ]) {
      easedBox(stair, x, y + 0.45, z, 0.098, 0.91, 0.095, 0.01, dark);
      ball(stair, x, y + 0.96, z, 0.052, 0.055, 0.052, "#aa7e54");
    }
    for (let i = 1; i < steps; i++) {
      const h = (i + 0.5) * rise;
      const z = -(i + 0.5) * treadLength;
      box(stair, x, h + 0.437, z, 0.041, 0.894, 0.04, dark);
      cyl(stair, x, h + 0.57, z, 0.02, 0.014, 0.13, wood, 10);
    }
  }

  function loungeChair(parent, x, z, yaw, fabric) {
    const armchair = group(parent, x, 0, z);
    armchair.rotation.y = yaw;
    for (const dx of [-0.23, 0.23])
      for (const dz of [-0.21, 0.21]) cyl(armchair, dx, 0.119, dz, 0.032, 0.022, 0.23, dark, 12);
    easedBox(armchair, 0, 0.251, 0, 0.55, 0.122, 0.54, 0.022, wood);
    easedBox(armchair, 0, 0.365, 0.026, 0.515, 0.15, 0.515, 0.067, fabric);
    easedBox(armchair, 0, 0.635, -0.218, 0.536, 0.516, 0.142, 0.063, fabric).rotation.x = -0.15;
    for (const dx of [-0.29, 0.29]) {
      stick(armchair, [dx, 0.2, 0.155], [dx, 0.565, 0.189], 0.025, dark);
      easedBox(armchair, dx, 0.56, -0.01, 0.065, 0.063, 0.52, 0.012, wood);
    }
    contact(armchair, 0, 0.007, 0, 0.8, 0.69, 0.37, true);
  }
  for (const [i, x] of [-3.33, -1.1].entries()) {
    const corner = group(loftFloor, x, 0, rear + 0.98);
    loungeChair(corner, -0.28, -0.47, 0.25 + i * 0.09, i ? sageFabric : shadeFabric);
    const readingTable = group(corner, 0.22, 0, -0.005);
    littleTable(readingTable, 0.34, 0.592);
    const openBook = group(readingTable, -0.015, 0.61, 0.03);
    openBook.rotation.y = i ? -0.37 : 0.2;
    for (const side of [-1, 1]) {
      box(openBook, side * 0.098, 0, 0, 0.195, 0.022, 0.27, i ? "#d6ba95" : "#a58a68");
      const page = box(openBook, side * 0.092, 0.017, 0, 0.18, 0.012, 0.248, "#e7dac0");
      page.rotation.z = side * -0.054;
      craft.printedPage(page);
    }
    cup(readingTable, 0.148, 0.596, -0.127, 0.55);
  }
  const loftBooks = group(loftFloor, 1.96, 0, rear + 0.245);
  for (const x of [-0.66, 0.66]) easedBox(loftBooks, x, 0.588, 0, 0.063, 1.16, 0.34, 0.006, wood);
  box(loftBooks, 0, 0.59, -0.15, 1.35, 1.16, 0.049, dark);
  for (const y of [0.083, 0.447, 0.805, 1.156])
    easedBox(loftBooks, 0, y, 0.006, 1.36, 0.06, 0.36, 0.007, wood);
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 9; i++) {
      const thickness = 0.069 + 0.024 * Math.cos(i * 2.3);
      const height = 0.158 + (0.1 * ((i * 7 + 3 * row) % 13)) / 12;
      const x = -0.54 + i * 0.121;
      const y = 0.111 + row * 0.36 + height / 2;
      const spine = group(loftBooks, x, y, 0.036 + 0.022 * Math.sin(i + row));
      spine.rotation.z = i === 7 ? -0.16 : 0.035 * Math.cos(i);
      box(spine, 0, 0, 0, thickness, height, 0.23, palette[(row + i * 2) % palette.length]);
      box(spine, 0, height / 2, -0.014, thickness * 0.78, 0.007, 0.181, "#d9cfaa");
      box(spine, 0, height * 0.21, 0.118, thickness * 0.61, 0.011, 0.007, "#d1b48f");
    }
  }
  flowersAt(loftBooks, 0.4, 1.19, 0.019);
  const floorLamp = group(loftFloor, 2.9, 0, rear + 0.58);
  cyl(floorLamp, 0, 0.038, 0, 0.12, 0.15, 0.068, brass, 24);
  stick(floorLamp, [0, 0.062, 0], [0, 1.4, 0], 0.016, brass);
  pipe(
    floorLamp,
    [
      [0, 1.32, 0],
      [-0.025, 1.53, 0],
      [-0.2, 1.62, 0],
      [-0.34, 1.51, 0.01],
    ],
    0.018,
    brass,
  );
  cyl(floorLamp, -0.34, 1.405, 0.01, 0.126, 0.207, 0.21, almondFabric, 30);
  cyl(floorLamp, -0.34, 1.296, 0.01, 0.17, 0.17, 0.019, led, 24);
  craft.mountPrint(loftFloor, 1.67, 1.89, rear + 0.103, 1.62, 0);
  const sill = easedBox(loftFloor, 0.72, 1.01, loftFront - 0.1, 0.46, 0.055, 0.43, 0.011, dark);
  for (const x of [0.56, 0.88])
    stick(loftFloor, [x, 0.72, loftFront - 0.012], [x, 0.98, loftFront + 0.068], 0.013, brass);
  craft.trailingPlant(loftFloor, sill.position.x, 1.038, loftFront - 0.015);
  craft.sideboard(fixed, 2.42, rear + 0.42);
  craft.arrangement(dresser, 1.44, 1.375, -0.012, 0.75);
  craft.lantern(fixed, -0.63, 4.89, loftFront - 1.25, ridge - 0.38, "paper", 1.62);
  plant(loftFloor, -3.9, 0, loftFront - 0.4, 0.68);
  plant(loftFloor, 3.13, 0, loftFront - 0.47, 0.82);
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
  const pendantLocations = {
    cakes: [cabinet.position.x, 2.73, cabinet.position.z],
    staff: [bar.position.x, 2.68, bar.position.z],
    table: [-5.09, 2.97, placement.table[2]],
    bay: [-4.82, 2.18, rear - 0.29],
  };
  const hangingFixtures = [
    pendantLocations.cakes,
    pendantLocations.staff,
    pendantLocations.table,
    [-5.11, 2.98, 2.01],
    [-5.14, 2.93, -2.14],
    [...pendantLocations.bay, 2.61],
  ];
  for (const [x, height, z, flatCeiling] of hangingFixtures) {
    const ceiling = flatCeiling ?? ridge - Math.abs(x - midX) * Math.tan(slopeAngle) - 0.07;
    if (x < 0) {
      craft.lantern(
        fixed,
        x,
        height,
        z,
        ceiling,
        flatCeiling ? "paper" : "opal",
        flatCeiling ? 0.97 : 1.17,
      );
      continue;
    }
    cyl(fixed, x, ceiling - 0.027, z, 0.089, 0.057, 0.09, brass);
    stick(fixed, [x, ceiling - 0.06, z], [x, height + 0.22, z], 0.009, "#524838");
    cyl(fixed, x, height + 0.24, z, 0.033, 0.049, 0.049, brass);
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
      material("#718068", { side: T.DoubleSide, roughness: 0.4, metalness: 0.16, flatShading: false }),
    );
    cyl(fixed, x, height + 0.004, z, 0.25, 0.25, 0.013, led);
    const halo = new T.Sprite(haloMaterial);
    halo.position.set(x, height - 0.02, z);
    halo.scale.set(0.78, 0.32, 1);
    fixed.add(halo);
  }
  plant(fixed, -6.1, 0, -5.37, 0.79);
  plant(fixed, right - 0.56, 0, loftFront + 0.4, 0.84);
  contact(cabinet, 0, 0.004, 0, 3.32, 1.45, 0.42);
  contact(bar, 0, 0.005, 0, 3.1, 1.28, 0.38);
  contact(books, 0, 0.005, 0, 2.35, 0.83, 0.36);
  contact(table, 0, 0.005, 0, 0.96, 0.96, 0.38, true);
  contact(fixed, (right + bayNear) / 2, 0.005, rear + 0.28, rearFinishW, 0.7, 0.31);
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
  point("cakes", cabinet.position.x - 0.54, 1.49, cabinet.position.z);
  point("staff", bar.position.x - 0.53, 1.35, bar.position.z);
  point("journal", books.position.x, 1.15, books.position.z + 0.29);
  point("table", table.position.x, 0.94, table.position.z);
  point("clock", clock.position.x, clock.position.y + 0.145, clock.position.z + 0.16);
  point(
    "photo",
    table.position.x + photo.position.x,
    photo.position.y + 0.06,
    table.position.z + photo.position.z,
  );
  point("bay", -4.86, 1.48, rear + 0.08);
  point("loft", stairX, 1.15, stairStart + 0.07);

  const eye = 1.59;
  const tour = {
    poses: {
      hall: [[-1.56, eye, 2.62], [-0.46, 1.55, -3.6], 72],
      cakes: [
        [cabinet.position.x - 1.88, 1.54, cabinet.position.z],
        [cabinet.position.x, 1.19, cabinet.position.z],
        56,
      ],
      staff: [
        [bar.position.x - 2.08, 1.58, bar.position.z + 0.38],
        [bar.position.x, 1.37, bar.position.z],
        58,
      ],
      journal: [
        [books.position.x, 1.58, books.position.z + 2.04],
        [books.position.x, 1.53, books.position.z],
        50,
      ],
      table: [
        [table.position.x + 1.35, 1.49, table.position.z + 0.53],
        [table.position.x, 0.92, table.position.z],
        57,
      ],
      bay: [[-4.65, 1.52, rear + 1.48], [-4.82, 1.08, rear - 0.95], 62],
      loft: [[0.03, loftHeight + 1.56, loftFront - 0.83], [-2.36, 3.57, loftFront + 0.61], 66],
    },
    aisle: [-1.25, eye, 1.38],
    stairs: [
      [stairX, eye, stairStart + 0.53],
      [stairX, eye, stairStart + 0.04],
      [stairX, eye + loftHeight / 2, stairStart - (steps * treadLength) / 2],
      [stairX, eye + loftHeight, loftFront],
      [stairX, eye + loftHeight, loftFront - 0.68],
    ],
    routes: {
      cakes: [[-0.53, eye, -0.32]],
      journal: [
        [-0.85, eye, -1.14],
        [books.position.x, eye, loftFront + 0.8],
      ],
      bay: [
        [-3.86, eye, -0.55],
        [-3.8, eye, loftFront - 0.32],
      ],
    },
    peep: [
      [table.position.x + 0.82, 1.5, table.position.z + 0.66],
      [table.position.x + photo.position.x, photo.position.y, table.position.z + photo.position.z],
      41,
    ],
    lights: {
      bar: pendantLocations.staff,
      cake: pendantLocations.cakes,
      shelf: [cabinet.position.x, 1.65, cabinet.position.z],
      table: pendantLocations.table,
      bay: pendantLocations.bay,
      loft: [2.56, loftHeight + 1.24, rear + 0.58],
      desk: [bar.position.x + 0.16, 1.655, bar.position.z + 1.1],
      deskTarget: [bar.position.x - 0.79, 1.09, bar.position.z + 0.68],
    },
  };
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
    tour,
    sky: S.sky,
    haloMap,
    craft,
    rainPanes,
    windowRays,
  };
};
