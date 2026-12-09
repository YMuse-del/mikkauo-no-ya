"use strict";
// Once a GLTFLoader has loaded a local file, pass gltf.scene to
// roomAPI.installAsset('dessert-0', gltf.scene). The existing station keeps its controls.
window.Miniature = (() => {
  if (!window.THREE) return null;
  const T = THREE,
    cache = new Map(),
    geos = new Map();
  const material = (color, extra = {}) => {
    const k = color + JSON.stringify(extra);
    if (!cache.has(k)) cache.set(k, new T.MeshStandardMaterial({ color, roughness: 0.85, ...extra }));
    return cache.get(k);
  };
  function geo(k, create) {
    if (!geos.has(k)) geos.set(k, create());
    return geos.get(k);
  }
  function mesh(parent, g, m, x, y, z) {
    const o = new T.Mesh(g, m);
    o.position.set(x, y, z);
    o.castShadow = !m.transparent;
    o.receiveShadow = true;
    parent.add(o);
    return o;
  }
  const box = (p, x, y, z, w, h, d, c) => {
    const o = mesh(
      p,
      geo("box", () => new T.BoxGeometry()),
      typeof c === "object" ? c : material(c),
      x,
      y,
      z,
    );
    o.scale.set(w, h, d);
    return o;
  };
  // Use true radii in scene units: a 12 mm edge stays 12 mm on a long slab.
  function easedBox(p, x, y, z, w, h, d, radius, c) {
    const g = geo(["eased", w, h, d, radius].join(), () => {
      const g = new T.BoxGeometry(1, 1, 1, 5, 5, 5),
        pos = g.attributes.position,
        norm = g.attributes.normal,
        uv = g.attributes.uv;
      const half = [w / 2, h / 2, d / 2],
        r = Math.min(radius, ...half.map((v) => v * 0.78)),
        n = new T.Vector3();
      for (let i = 0; i < pos.count; i++) {
        const axes = [pos.getX(i), pos.getY(i), pos.getZ(i)],
          face = [norm.getX(i), norm.getY(i), norm.getZ(i)];
        n.fromArray(
          axes.map((t) => Math.sign(t) * Math.max(0, (Math.abs(t) - 0.10001) / 0.4)),
        ).normalize();
        const q = axes.map((t, k) => Math.sign(t) * (half[k] - r) + r * n.getComponent(k));
        pos.setXYZ(i, ...q);
        norm.setXYZ(i, n.x, n.y, n.z);
        const u = face[0] ? (-face[0] * q[2]) / d : face[2] ? (face[2] * q[0]) / w : q[0] / w;
        const v = face[1] ? (-face[1] * q[2]) / d : q[1] / h;
        uv.setXY(i, 0.5 + u, 0.5 + v);
      }
      return g;
    });
    return mesh(p, g, typeof c === "object" ? c : material(c), x, y, z);
  }
  function cyl(p, x, y, z, rt, rb, h, c, n = 24) {
    return mesh(
      p,
      geo([rt, rb, h, n].join(), () => new T.CylinderGeometry(rt, rb, h, n)),
      typeof c === "object" ? c : material(c),
      x,
      y,
      z,
    );
  }
  function ball(p, x, y, z, a, b, d, c) {
    const o = mesh(
      p,
      geo("sphere", () => new T.SphereGeometry(1, 16, 12)),
      material(c),
      x,
      y,
      z,
    );
    o.scale.set(a, b, d);
    return o;
  }
  function group(p, x = 0, y = 0, z = 0) {
    const g = new T.Group();
    g.position.set(x, y, z);
    p.add(g);
    return g;
  }
  function stick(p, a, b, r, c) {
    const u = new T.Vector3(...a),
      v = new T.Vector3(...b),
      delta = v.clone().sub(u);
    const o = cyl(p, 0, 0, 0, r, r, delta.length(), c, 10);
    o.position.copy(u.add(v).multiplyScalar(0.5));
    o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), delta.normalize());
    return o;
  }
  function ring(p, x, y, z, r, t, c) {
    return mesh(
      p,
      geo(["ring", r, t].join(), () => new T.TorusGeometry(r, t, 8, 36)),
      typeof c === "object" ? c : material(c),
      x,
      y,
      z,
    );
  }
  // Fold a single pastry shell into a continuous fluted surface, including its rolled rim.
  function tartShell() {
    const profile = [
      [0.51, 0.145],
      [0.545, 0.158],
      [0.603, 0.327],
      [0.632, 0.398],
      [0.622, 0.421],
      [0.598, 0.413],
      [0.582, 0.38],
    ];
    const n = 180,
      positions = [],
      uv = [],
      idx = [];
    profile.forEach(([radius, y], j) => {
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * Math.PI * 2,
          scallop = Math.cos(a * 30),
          r = radius + scallop * 0.015;
        positions.push(r * Math.cos(a), y + (j >= 3 ? 0.008 * scallop : 0), r * Math.sin(a));
        uv.push(i / n, j / (profile.length - 1));
        if (j && i) {
          const k = j * (n + 1) + i;
          idx.push(k - n - 2, k - 1, k, k - n - 2, k, k - n - 1);
        }
      }
    });
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }
  function truffle(p, x, z, angle) {
    const g = group(p, x, 0.462, z),
      shape = new T.Shape(),
      w = 0.115;
    shape.moveTo(-w, -w);
    shape.lineTo(w, -w);
    shape.lineTo(w, w);
    shape.lineTo(-w, w);
    shape.closePath();
    const o = mesh(
      g,
      geo(
        "truffle-bevel",
        () =>
          new T.ExtrudeGeometry(shape, {
            depth: 0.145,
            bevelThickness: 0.014,
            bevelSize: 0.014,
            bevelSegments: 2,
          }),
      ),
      material("#74843d"),
      0,
      0,
      0,
    );
    o.rotation.x = -Math.PI / 2;
    g.rotation.y = angle;
  }
  function creamRosette(p, x, y, z, size, twist) {
    const g = geo("piped-cream", () => {
      const positions = [],
        indices = [],
        uv = [];
      const rows = 15,
        cols = 48;
      for (let j = 0; j <= rows; j++)
        for (let i = 0; i <= cols; i++) {
          const t = j / rows,
            a = (i / cols) * Math.PI * 2;
          const radius =
            Math.pow(1 - t, 0.68) *
            (0.8 + 0.2 * Math.sin((Math.min(1, t * 4) * Math.PI) / 2)) *
            (0.87 + 0.13 * Math.cos(7 * (a - t * 2.7)));
          positions.push(radius * Math.cos(a) + 0.22 * t ** 3, t * 1.45, radius * Math.sin(a));
          uv.push(i / cols, t);
          if (j && i) {
            const k = j * (cols + 1) + i;
            indices.push(k - cols - 2, k - 1, k, k - cols - 2, k, k - cols - 1);
          }
        }
      const shape = new T.BufferGeometry();
      shape.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
      shape.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
      shape.setIndex(indices);
      shape.computeVertexNormals();
      return shape;
    });
    const m = mesh(p, g, material("#fff0d5", { flatShading: false }), x, y, z);
    m.scale.setScalar(size);
    m.rotation.y = twist;
  }
  function cake(p, i) {
    const g = group(p),
      cakeColor = [
        "#729047",
        "#cd985a",
        "#dda85c",
        "#925733",
        "#e8a59b",
        "#f3d59d",
        "#54332c",
        "#aa8258",
      ][i],
      cream = ["#637c3d", "#b6733e", "#fff0c6", "#aa794f", "#efbdb4", "#fff3df", "#70473b", "#917052"][
        i
      ];
    cyl(g, 0, 0.055, 0, 0.94, 0.79, 0.1, "#e6d6ae", 48);
    cyl(g, 0, 0.117, 0, 0.82, 0.92, 0.045, "#f8edcf", 48);
    if ([1, 2, 5, 6, 7].includes(i)) {
      const shape = new T.Shape();
      if (i === 7) {
        shape.moveTo(-0.58, -0.42);
        shape.lineTo(0.58, -0.42);
        shape.lineTo(0.58, 0.42);
        shape.lineTo(-0.58, 0.42);
      } else {
        shape.moveTo(0, 0.72);
        shape.lineTo(-0.56, -0.41);
        shape.quadraticCurveTo(0, -0.65, 0.56, -0.41);
      }
      shape.closePath();
      const heights = i === 1 ? [0.48, 0.06] : [0.14, 0.1, 0.15, 0.1, 0.075];
      let y = 0.14;
      heights.forEach((h, j) => {
        const m = mesh(
          g,
          geo(
            "slice" + i + "-" + j,
            () =>
              new T.ExtrudeGeometry(shape, {
                depth: h,
                bevelEnabled: true,
                bevelSegments: 1,
                bevelSize: 0.018,
                bevelThickness: 0.012,
                curveSegments: 10,
              }),
          ),
          material(
            i === 1 ? (j ? "#915333" : cakeColor) : j === 4 ? cream : j % 2 ? "#f8e5c8" : cakeColor,
          ),
          0,
          y,
          0,
        );
        m.rotation.x = -Math.PI / 2;
        y += h;
      });
      if (i === 5 || i === 6) {
        for (let k = 0; k < 4; k++) creamRosette(g, -0.27 + k * 0.17, 0.69, 0.22, 0.111, k * 0.83);
        const fruit = ball(g, 0, 0.85, 0.08, 0.15, 0.2, 0.15, i === 5 ? "#ba5142" : "#6f2a36");
        fruit.rotation.z = 0.24;
        fruit.material = new T.MeshPhysicalMaterial({
          color: i === 5 ? "#ad3831" : "#612936",
          roughness: 0.27,
          clearcoat: 0.55,
          clearcoatRoughness: 0.24,
        });
        fruit.userData.glazed = true;
        if (i === 5) {
          for (let j = 0; j < 28; j++) {
            const u = 1 - (2 * (j + 0.5)) / 28,
              a = j * 2.399,
              s = Math.sqrt(1 - u * u);
            ball(fruit, s * Math.cos(a), u, s * Math.sin(a), 0.038, 0.052, 0.032, "#e1ac69");
          }
        }
        const leaf = ball(g, -0.03, 1.02, 0.06, 0.12, 0.025, 0.065, "#687e46");
        leaf.rotation.z = 0.2;
      }
      if (i === 2) {
        creamRosette(g, -0.05, 0.67, 0, 0.18, 1.1);
        const fruit = cyl(g, 0, 0.9, 0.02, 0.14, 0.14, 0.05, "#e9a141");
        fruit.rotation.x = 0.9;
      }
    } else {
      if (i === 0) {
        mesh(
          g,
          geo("fluted-tart", tartShell),
          material("#c59356", { side: T.DoubleSide, flatShading: false }),
          0,
          0,
          0,
        );
        cyl(g, 0, 0.399, 0, 0.597, 0.583, 0.032, "#647e3b", 96);
        truffle(g, -0.145, 0.07, 0.25);
        truffle(g, 0.105, -0.07, -0.18);
        truffle(g, -0.105, -0.19, 0.6);
        for (let j = 0; j < 3; j++) {
          const leaf = ball(
            g,
            0.17 + j * 0.033,
            0.442 + j * 0.017,
            0.16 - j * 0.04,
            0.095,
            0.013,
            0.036,
            ["#658340", "#546f38", "#78904c"][j],
          );
          leaf.rotation.y = 0.3 + j * 0.6;
          leaf.rotation.z = 0.22 + j * 0.13;
        }
      } else cyl(g, 0, 0.27, 0, 0.65, 0.57, 0.26, cakeColor, 48);
      if (i === 3) {
        ball(g, 0, 0.4, 0, 0.5, 0.48, 0.5, cream);
        for (let j = 0; j < 12; j++) {
          const r = 0.5 * (1 - j / 16),
            s = ring(g, 0, 0.3 + j * 0.042, 0, r, 0.028, "#b18358");
          s.rotation.x = Math.PI / 2 + 0.05 * Math.sin(j);
        }
        ball(g, 0, 0.87, 0, 0.16, 0.13, 0.15, "#704328");
      }
      if (i === 4) {
        cyl(g, 0, 0.39, 0, 0.58, 0.59, 0.43, cream, 48);
        for (let j = 0; j < 4; j++) {
          const m = ball(g, 0.06 * j - 0.12, 0.65, 0.02, 0.2, 0.07, 0.085, "#edb095");
          m.rotation.z = 0.2 * j;
        }
      }
    }
    return g;
  }
  function evidence(p, i) {
    const g = group(p);
    for (let a = 0; a < 6; a++)
      for (let b = 0; b < 6; b++)
        box(
          g,
          (a - 2.5) * 0.26,
          0.045,
          (b - 2.5) * 0.26,
          0.26,
          0.09,
          0.26,
          (a + b) % 2 ? "#58604b" : "#e1ceaa",
        );
    const metal = material("#b7904f", { metalness: 0.84, roughness: 0.28 });
    if (i === -1 || i % 3 === 0) {
      const h = group(g, -0.27, 0.44, 0.27);
      if (i === -1) h.scale.setScalar(0.72);
      h.rotation.x = -0.62;
      ring(h, 0, 0.15, 0, 0.34, 0.048, metal);
      mesh(
        h,
        new T.CircleGeometry(0.315, 48),
        new T.MeshPhysicalMaterial({
          color: "#bdd2c5",
          transparent: true,
          opacity: 0.25,
          roughness: 0.12,
          clearcoat: 0.72,
          ior: 1.44,
          transmission: 0.31,
          thickness: 0.02,
          depthWrite: false,
          side: T.DoubleSide,
        }),
        0,
        0.15,
        0,
      );
      stick(h, [0.22, -0.1, 0], [0.63, -0.54, 0], 0.072, "#734b33");
    }
    if (i === -1 || i % 3 === 1) {
      const k = group(g, 0.39, 0.16, 0.43);
      k.rotation.order = "YXZ";
      k.rotation.x = -Math.PI / 2;
      k.rotation.z = 0.7;
      if (i === -1) k.scale.setScalar(0.67);
      ring(k, 0, 0.34, 0, 0.17, 0.046, metal);
      box(k, 0, -0.1, 0, 0.085, 0.57, 0.08, metal);
      box(k, 0.07, -0.31, 0, 0.19, 0.071, 0.08, metal);
      box(k, 0.07, -0.18, 0, 0.18, 0.065, 0.08, metal);
    }
    if (i === -1 || i % 3 === 2) {
      const pts = [
        [0.18, 0.09],
        [0.33, 0.18],
        [0.35, 0.42],
        [0.25, 0.65],
        [0.12, 0.75],
        [0.13, 0.86],
        [0.17, 0.91],
        [0.145, 0.91],
        [0.105, 0.84],
        [0.094, 0.7],
      ].map(([x, y]) => new T.Vector2(x, y));
      mesh(
        g,
        new T.LatheGeometry(pts, 48),
        new T.MeshPhysicalMaterial({ color: "#eee6cf", roughness: 0.34, clearcoat: 0.45 }),
        0.23,
        0,
        -0.24,
      );
    }
    return g;
  }
  function lighting(scene) {
    const ambient = new T.HemisphereLight("#fff2d4", "#af9981", 2);
    scene.add(ambient);
    const sun = new T.DirectionalLight("#ffedc7", 2.35);
    sun.position.set(-3, 8, 5);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 0.1, far: 28 });
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.018;
    scene.add(sun);
    const fill = new T.DirectionalLight("#efecd0", 0.7);
    fill.position.set(6, 4, -3);
    scene.add(fill);
    return { ambient, sun, fill };
  }
  function renderer() {
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("webgl2", {
      alpha: true,
      antialias: true,
      powerPreference: "high-performance",
    });
    if (!context) return null;
    const r = new T.WebGLRenderer({ canvas, context, alpha: true, antialias: true });
    r.setPixelRatio(Math.min(devicePixelRatio, 2));
    r.shadowMap.enabled = true;
    r.shadowMap.type = T.PCFShadowMap;
    r.outputColorSpace = T.SRGBColorSpace;
    r.toneMapping = T.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.07;
    return r;
  }
  return {
    T,
    box,
    easedBox,
    cyl,
    ball,
    stick,
    group,
    ring,
    material,
    mesh,
    cake,
    evidence,
    lighting,
    renderer,
  };
})();
