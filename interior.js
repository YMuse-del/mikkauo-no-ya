"use strict";

// Fittings share their textures and repeatable geometry across all viewing stations.
window.createInteriorCraft = function (M, S) {
  const { T, mesh, group, box, easedBox, cyl, stick, material } = M;
  const twoPi = Math.PI * 2;
  function lathe(profile, segments = 40) {
    return new T.LatheGeometry(
      profile.map(([r, y]) => new T.Vector2(r, y)),
      segments,
    );
  }
  function imageTexture(data, finish) {
    const image = new Image();
    image.onload = () => {
      const texture = new T.Texture(image);
      texture.colorSpace = T.SRGBColorSpace;
      texture.anisotropy = 4;
      texture.needsUpdate = true;
      finish.map = texture;
      finish.needsUpdate = true;
    };
    image.src = data;
  }
  const riverPrint = new T.MeshStandardMaterial({ color: "#fff7e5", roughness: 0.93 });
  imageTexture(window.CAFE_ART?.river || "assets/river-print.webp", riverPrint);
  const distantGarden = new T.MeshBasicMaterial({ color: "#e6e6da", side: T.DoubleSide });
  imageTexture(window.CAFE_ART?.garden || "assets/garden-backdrop.webp", distantGarden);
  const brass = material("#bb985f", { metalness: 0.77, roughness: 0.31, flatShading: false });
  const glazedClay = new T.MeshPhysicalMaterial({
    color: "#9aafa0",
    roughness: 0.32,
    clearcoat: 0.68,
    clearcoatRoughness: 0.21,
  });
  const opal = new T.MeshPhysicalMaterial({
    color: "#e6dfc9",
    roughness: 0.27,
    clearcoat: 0.78,
    side: T.DoubleSide,
    emissive: "#ffe2a0",
    emissiveIntensity: 0.22,
  });
  const shadePaper = S.canvas(128, 256, (c, w, h) => {
    c.fillStyle = "#f3e5c8";
    c.fillRect(0, 0, w, h);
    for (let y = 3; y < h; y += 12) {
      c.fillStyle = "#a290704f";
      c.fillRect(0, y, w, 1.5);
      c.fillStyle = "#fff8e2b0";
      c.fillRect(0, y + 2, w, 1);
    }
    for (let i = 0; i < 620; i++) {
      c.fillStyle = "#8b81652c";
      c.fillRect(S.rand() * w, S.rand() * h, S.rand() * 4 + 0.8, 0.6);
    }
  });
  const washi = new T.MeshStandardMaterial({
    map: shadePaper,
    emissiveMap: shadePaper,
    emissive: "#ffcf84",
    emissiveIntensity: 0.34,
    roughness: 0.9,
    side: T.DoubleSide,
  });
  const lamps = {
    paper: lathe([
      [0.066, 0],
      [0.105, 0.012],
      [0.16, 0.035],
      [0.214, 0.086],
      [0.244, 0.145],
      [0.247, 0.2],
      [0.226, 0.272],
      [0.183, 0.327],
      [0.12, 0.365],
      [0.063, 0.377],
    ]),
    opal: lathe(
      [
        [0.181, 0],
        [0.192, 0.015],
        [0.187, 0.034],
        [0.151, 0.068],
        [0.14, 0.123],
        [0.141, 0.157],
        [0.126, 0.198],
        [0.082, 0.228],
        [0.042, 0.238],
      ],
      96,
    ),
  };
  {
    const pos = lamps.opal.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        z = pos.getZ(i);
      const rib = 1 + 0.042 * Math.cos(24 * Math.atan2(x, z));
      pos.setXYZ(i, x * rib, pos.getY(i), z * rib);
    }
    lamps.opal.computeVertexNormals();
  }
  function lantern(parent, x, base, z, ceiling, kind, scale = 1) {
    const light = group(parent, x, base, z);
    light.scale.setScalar(scale);
    const h = kind === "paper" ? 0.377 : 0.238;
    mesh(light, lamps[kind], kind === "paper" ? washi : opal, 0, 0, 0);
    cyl(
      light,
      0,
      0.008,
      0,
      kind === "paper" ? 0.071 : 0.17,
      kind === "paper" ? 0.068 : 0.179,
      0.016,
      brass,
      40,
    );
    cyl(light, 0, h + 0.012, 0, 0.041, 0.062, 0.036, brass, 32);
    stick(parent, [x, base + (h + 0.028) * scale, z], [x, ceiling - 0.04, z], 0.009, "#4e493a");
    cyl(parent, x, ceiling - 0.025, z, 0.076, 0.043, 0.065, brass);
  }
  const transomMap = S.canvas(200, 240, (c, w, h) => {
    c.fillStyle = "rgba(202,218,204,.08)";
    c.fillRect(0, 0, w, h);
    c.lineWidth = 2.6;
    c.strokeStyle = "rgba(68,76,61,.78)";
    for (const [x, color] of [
      [0, "rgba(123,154,135,.45)"],
      [w - 13, "rgba(186,170,112,.44)"],
    ]) {
      c.fillStyle = color;
      c.fillRect(x, 0, 13, h);
    }
    c.strokeRect(13, -2, w - 26, h + 4);
    const mid = 66;
    c.beginPath();
    c.moveTo(0, mid);
    c.lineTo(w, mid);
    c.stroke();
    for (const [dx, tint] of [
      [0, "rgba(144,173,143,.68)"],
      [28, "rgba(222,179,95,.67)"],
    ]) {
      c.fillStyle = tint;
      c.beginPath();
      c.moveTo(w / 2, mid - 28 + dx / 2);
      c.lineTo(w / 2 + 39 - dx, mid);
      c.lineTo(w / 2, mid + 28 - dx / 2);
      c.lineTo(w / 2 - 39 + dx, mid);
      c.closePath();
      c.fill();
      c.stroke();
    }
  });
  const transom = new T.MeshPhysicalMaterial({
    map: transomMap,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    roughness: 0.22,
    clearcoat: 0.55,
  });
  const textileMap = S.canvas(256, 160, (c, w, h) => {
    c.fillStyle = "#e6ddc6";
    c.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 3) {
      c.fillStyle = y % 6 ? "#97938321" : "#fcf4df55";
      c.fillRect(0, y, w, 1);
    }
    for (let x = 0; x < w; x += 5) {
      c.fillStyle = "#9d927922";
      c.fillRect(x, 0, 1, h);
    }
    for (const [y, n] of [
      [133, 2],
      [138, 5],
      [147, 1],
    ]) {
      c.fillStyle = "#71877b";
      c.fillRect(0, y, w, n);
    }
  });
  const linen = new T.MeshStandardMaterial({ map: textileMap, side: T.DoubleSide, roughness: 0.98 });
  function valance(parent, x, z0, z1) {
    const span = z1 - z0 - 0.23;
    const rail = group(parent, x, 4.32, (z0 + z1) / 2);
    rail.rotation.y = Math.PI / 2;
    stick(rail, [-span / 2 - 0.06, 0, 0], [span / 2 + 0.06, 0, 0], 0.017, brass);
    for (const s of [-1, 1])
      stick(rail, [(s * span) / 2, 0, -0.15], [(s * span) / 2, 0, 0], 0.013, brass);
    for (let i = 0; i < 3; i++) {
      const width = span / 3 - 0.012,
        drop = 0.41 + 0.025 * Math.sin(i + z0);
      const fabric = new T.PlaneGeometry(width, drop, 32, 7),
        a = fabric.attributes.position,
        uv = fabric.attributes.uv;
      for (let k = 0; k < a.count; k++) {
        const u = uv.getX(k),
          v = uv.getY(k),
          wave = Math.sin(u * twoPi * 3 + 0.2 * Math.sin(v * 3 + i));
        a.setXYZ(
          k,
          a.getX(k) * (1 + 0.015 * (1 - v)),
          a.getY(k) - 0.019 * (1 - v) * Math.cos(u * twoPi),
          wave * (0.017 + 0.024 * (1 - v)),
        );
      }
      fabric.computeVertexNormals();
      mesh(rail, fabric, linen, ((i - 1) * span) / 3, -drop / 2 - 0.015, 0);
    }
  }
  function sprig(c, x, y, scale, angle, color) {
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.scale(scale, scale);
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(0, 0);
    c.bezierCurveTo(-9, -6, -12, -19, -5, -33);
    c.bezierCurveTo(8, -22, 9, -9, 0, 0);
    c.fill();
    c.strokeStyle = "#efe0b777";
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(-4, -26);
    c.stroke();
    c.restore();
  }
  const cushionPrint = new T.MeshStandardMaterial({
    map: S.canvas(320, 300, (c, w, h) => {
      c.fillStyle = "#c9c3a4";
      c.fillRect(0, 0, w, h);
      for (let k = -1; k < 5; k++) {
        const start = k * 92 + 21;
        c.strokeStyle = "#768470";
        c.lineWidth = 2.6;
        c.beginPath();
        c.moveTo(start - 60, h);
        c.bezierCurveTo(start + 12, 205, start - 60, 130, start + 64, -8);
        c.stroke();
        for (let i = 0; i < 11; i++) {
          const t = i / 10,
            x = start - 55 + 108 * t + 10 * Math.sin(8 * t);
          sprig(
            c,
            x,
            h * (1 - t),
            0.74 + (i % 3) * 0.12,
            i % 2 ? -0.78 : 0.78,
            i % 3 ? "#889a81" : "#5f786a",
          );
        }
      }
      for (let y = 0; y < h; y += 3) {
        c.fillStyle = "#efe0b72b";
        c.fillRect(0, y, w, 1);
      }
    }),
    roughness: 0.96,
  });

  function mapleSpray(warm) {
    const tex = S.canvas(384, 288, (c, w, h) => {
      const colors = warm
        ? ["#a7ae66", "#c7bd76", "#91a668", "#cbca87"]
        : ["#73936f", "#91a97c", "#a9b989", "#7d9b79"];
      function leaf(x, y, r, a) {
        c.save();
        c.translate(x, y);
        c.rotate(a);
        c.fillStyle = colors[Math.floor(S.rand() * colors.length)];
        c.beginPath();
        c.moveTo(0, 0);
        for (const [dx, dy] of [
          [-0.74, -0.11],
          [-0.42, -0.23],
          [-0.87, -0.62],
          [-0.37, -0.45],
          [-0.5, -0.94],
          [-0.15, -0.61],
          [0, -1.16],
          [0.15, -0.6],
          [0.55, -0.94],
          [0.36, -0.42],
          [0.88, -0.6],
          [0.43, -0.22],
          [0.74, -0.12],
          [0.23, 0],
        ])
          c.lineTo(dx * r, dy * r);
        c.closePath();
        c.fill();
        c.strokeStyle = "#e6d89a80";
        c.lineWidth = 0.8;
        c.beginPath();
        c.moveTo(0, 0);
        c.lineTo(0, -r * 0.9);
        c.stroke();
        c.restore();
      }
      for (let b = 0; b < 9; b++) {
        const x0 = w * 0.48,
          y0 = h * 0.98,
          dx = (b - 4) * w * 0.096,
          dy = -h * (0.52 + 0.35 * S.rand());
        c.lineWidth = 1.8;
        c.strokeStyle = "#685d48";
        c.beginPath();
        c.moveTo(x0, y0);
        c.quadraticCurveTo(x0 + dx * 0.2, y0 + dy * 0.48, x0 + dx, y0 + dy);
        c.stroke();
        for (let j = 1; j <= 7; j++) {
          const t = j / 7,
            px = x0 + dx * (0.4 * t + 0.6 * t * t),
            py = y0 + dy * t;
          const angle = (j % 2 ? 1 : -1) * (0.48 + 0.39 * S.rand()) + dx / w;
          leaf(px, py, 13 + S.rand() * 12, angle);
        }
      }
    });
    return new T.MeshStandardMaterial({
      map: tex,
      side: T.DoubleSide,
      alphaTest: 0.39,
      alphaToCoverage: true,
      roughness: 0.95,
    });
  }
  const sprays = [mapleSpray(false), mapleSpray(true)],
    sprayPlane = new T.PlaneGeometry(1, 1);
  function maple(parent, x, z, h, spread, twist) {
    const tree = group(parent, x, -0.06, z);
    const bark = material("#796f59", { roughness: 0.94, flatShading: false });
    const branch = (p, q, r0, r1) => {
      const a = new T.Vector3(...p),
        b = new T.Vector3(...q),
        d = b.clone().sub(a);
      const o = cyl(tree, 0, 0, 0, r1, r0, d.length(), bark, 9);
      o.position.copy(a).lerp(b, 0.5);
      o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize());
    };
    branch([0, 0, 0], [0.13, h * 0.45, 0.04], 0.126, 0.081);
    for (let i = 0; i < 8; i++) {
      const a = twist + i * 2.39996,
        radius = spread * (0.42 + (i % 4) * 0.135);
      const joint = [Math.cos(a) * radius * 0.53, h * (0.56 + 0.026 * i), Math.sin(a) * radius * 0.53];
      branch([0.13, h * 0.42, 0.04], joint, 0.071, 0.039);
      for (let j = 0; j < 3; j++) {
        const dir = a + (j - 1) * 0.48,
          end = [
            joint[0] + Math.cos(dir) * radius * 0.67,
            h * (0.65 + i * 0.042 + 0.036 * Math.cos(i + j)),
            joint[2] + Math.sin(dir) * radius * 0.67,
          ];
        branch(joint, end, 0.039, 0.01);
        const twig = mesh(tree, sprayPlane, sprays[(i + j) % 2], ...end);
        twig.scale.set(spread * (0.74 + 0.14 * (j % 2)), h * 0.29, 1);
        twig.rotation.set(-0.56 - 0.23 * j, dir + Math.PI / 2, 0.27 * Math.sin(i * 3 + j), "YXZ");
        twig.castShadow = j === 1;
      }
    }
  }
  function gardenHorizon(parent, x, z) {
    const strip = new T.PlaneGeometry(1, 1, 36, 1),
      a = strip.attributes.position,
      uv = strip.attributes.uv;
    for (let i = 0; i < a.count; i++) {
      const angle = (0.72 + 1.22 * uv.getX(i)) * Math.PI;
      a.setXYZ(i, 17 * Math.sin(angle), -2.35 + 12 * uv.getY(i), 17 * Math.cos(angle));
    }
    strip.computeVertexNormals();
    const o = mesh(parent, strip, distantGarden, x, 0, z);
    o.castShadow = o.receiveShadow = false;
  }
  function plantGarden(parent, left, rear, front) {
    const mossMap = S.canvas(384, 384, (c, w, h) => {
      c.fillStyle = "#97a17f";
      c.fillRect(0, 0, w, h);
      // Modulo the edges so the garden floor continues beyond the close flower beds.
      for (let i = 0; i < 4100; i++) {
        const x = S.rand() * w,
          y = S.rand() * h,
          r = i < 140 ? 9 + S.rand() * 24 : 0.7 + S.rand() * 3.4;
        c.fillStyle = ["#758b7059", "#a5ac8066", "#bac1975e", "#687f6c48"][i % 4];
        for (const dx of x < r ? [0, w] : x > w - r ? [0, -w] : [0]) {
          for (const dy of y < r ? [0, h] : y > h - r ? [0, -h] : [0]) {
            c.beginPath();
            c.ellipse(x + dx, y + dy, r, r * 0.52, 0.32, 0, twoPi);
            c.fill();
          }
        }
      }
    });
    mossMap.wrapS = mossMap.wrapT = T.RepeatWrapping;
    const ground = new T.MeshStandardMaterial({ map: mossMap, roughness: 0.98 });
    function bed(x0, z0, x1, z1) {
      const geo = new T.PlaneGeometry(x1 - x0, z1 - z0);
      geo.rotateX(-Math.PI / 2);
      const uv = geo.attributes.uv,
        pos = geo.attributes.position;
      const x = (x0 + x1) / 2,
        z = (z0 + z1) / 2;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, (x + pos.getX(i)) / 3.1, (z + pos.getZ(i)) / 3.1);
      mesh(parent, geo, ground, x, -0.061, z).castShadow = false;
    }
    bed(-25, -25, 20, rear);
    bed(-25, rear, left, front);

    const stoneColors = ["#889085", "#9b9d8d", "#7e8b80", "#a4a795", "#929786"].map((color) =>
      material(color, { roughness: 0.97, flatShading: false }),
    );
    const rock = new T.IcosahedronGeometry(1, 1);
    function boulder(x, y, z, w, h, d, index) {
      const block = mesh(parent, rock, stoneColors[index % stoneColors.length], x, y, z);
      block.scale.set(w, h, d);
      block.rotation.y = index * 2.4;
    }
    const wallZ = rear - 4.12;
    for (let row = 0; row < 2; row++) {
      for (let i = 0; i < 26; i++) {
        const x = left - 4.59 + i * 0.47 + row * 0.21;
        boulder(
          x,
          0.05 + row * 0.19,
          wallZ + 0.03 * Math.sin(i),
          0.29 + 0.05 * Math.sin(i * 2),
          0.16,
          0.23,
          i + row,
        );
      }
      for (let i = 0; i < 25; i++) {
        boulder(
          left - 4.52,
          0.05 + row * 0.19,
          wallZ + 0.46 + i * 0.52 + row * 0.23,
          0.22,
          0.16,
          0.34,
          i + 3 + row,
        );
      }
    }
    for (let i = 0; i < 15; i++) {
      const x = left - 3.64 + i * 0.72,
        z = rear - 2.64 + 0.56 * Math.sin(i * 0.53);
      boulder(x, -0.044, z, 0.34, 0.09, 0.27, i + 2);
    }
    // A curved lance-shaped blade with a central crease picks up light on either side.
    const blade = new T.BufferGeometry();
    blade.setAttribute(
      "position",
      new T.Float32BufferAttribute(
        [
          0, 0, 0, -0.09, 0.27, -0.024, 0, 0.3, 0.014, 0.09, 0.27, -0.024, -0.057, 0.47, -0.13, 0, 0.5,
          -0.09, 0.057, 0.47, -0.13, 0, 0.59, -0.26,
        ],
        3,
      ),
    );
    blade.setIndex([0, 1, 2, 0, 2, 3, 1, 4, 5, 1, 5, 2, 2, 5, 6, 2, 6, 3, 4, 7, 5, 5, 7, 6]);
    blade.computeVertexNormals();
    const blades = ["#73886b", "#8d9c72", "#9ca681"].map((color) =>
      material(color, { side: T.DoubleSide, roughness: 0.86, flatShading: false }),
    );
    for (let i = 0; i < 40; i++) {
      const x = left - 3.9 + (i % 20) * 0.58 + 0.23 * Math.sin(i * 2.3);
      const z = wallZ + (i < 20 ? 0.47 : 1.16) + 0.26 * Math.cos(i * 1.63);
      for (let j = 0; j < 7; j++) {
        const leaf = mesh(parent, blade, blades[(i + j) % 3], x, -0.06, z);
        leaf.rotation.y = (j * twoPi) / 7 + i * 0.51;
        leaf.rotation.x = 0.19 * Math.sin(j * 2 + i);
        leaf.scale.setScalar(0.69 + 0.44 * (0.5 + 0.5 * Math.cos(i * 1.2 + j * 0.8)));
        leaf.castShadow = false;
      }
    }
  }
  function mountPrint(parent, x, y, z, width, yaw) {
    const art = group(parent, x, y, z),
      h = width * 0.68;
    art.rotation.y = yaw;
    easedBox(art, 0, 0, 0, width, h, 0.045, 0.006, S.walnut);
    box(art, 0, 0, 0.029, width - 0.055, h - 0.055, 0.012, "#e2d8bc");
    const image = mesh(
      art,
      new T.PlaneGeometry(width - 0.145, ((width - 0.145) * 2) / 3),
      riverPrint,
      0,
      0,
      0.038,
    );
    image.castShadow = false;
  }
  function arrangement(parent, x, y, z, scale) {
    const g = group(parent, x, y, z);
    g.scale.setScalar(scale);
    mesh(
      g,
      lathe([
        [0.075, 0],
        [0.119, 0.018],
        [0.15, 0.13],
        [0.121, 0.213],
        [0.061, 0.247],
        [0.057, 0.31],
        [0.072, 0.319],
        [0.062, 0.327],
      ]),
      glazedClay,
      0,
      0,
      0,
    );
    for (let i = 0; i < 6; i++) {
      const a = i * 2.4,
        tx = 0.26 * Math.cos(a),
        tz = 0.22 * Math.sin(a),
        h = 0.59 + 0.16 * Math.cos(i * 0.9);
      stick(g, [0, 0.25, 0], [tx, h, tz], 0.0058, "#7b7760");
      for (let j = 0; j < 3; j++) {
        const t = 0.57 + j * 0.16,
          dx = 0.045 * Math.sin(i + j + 1),
          dz = 0.056 * Math.cos(i + j);
        const tip = [tx * t + dx, 0.25 + (h - 0.25) * t + 0.035, tz * t + dz];
        stick(g, [tx * t, 0.25 + (h - 0.25) * t, tz * t], tip, 0.0027, "#8b8662");
        const bud = M.ball(g, ...tip, 0.019, 0.014, 0.02, i % 2 ? "#e8ddb7" : "#d6c887");
        bud.rotation.y = a;
      }
    }
  }
  function sideboard(parent, x, z) {
    const console = group(parent, x, 0, z);
    for (const side of [-1, 1])
      for (const end of [-1, 1]) {
        const leg = easedBox(console, side * 0.41, 0.35, end * 0.17, 0.05, 0.7, 0.05, 0.005, S.walnut);
        leg.rotation.z = side * -0.035;
      }
    easedBox(console, 0, 0.715, 0, 0.99, 0.065, 0.47, 0.012, S.tableOak);
    easedBox(console, 0, 0.58, 0, 0.88, 0.2, 0.35, 0.006, S.walnut);
    for (const side of [-1, 1]) {
      easedBox(console, side * 0.213, 0.582, 0.182, 0.397, 0.145, 0.028, 0.005, S.wood);
      cyl(console, side * 0.213, 0.582, 0.206, 0.018, 0.021, 0.018, brass, 16).rotation.x = Math.PI / 2;
    }
    arrangement(console, -0.19, 0.75, -0.015, 1);
    const tray = easedBox(console, 0.22, 0.765, 0.02, 0.25, 0.032, 0.19, 0.014, S.walnut);
    tray.rotation.y = 0.12;
    return console;
  }
  function trailingPlant(parent, x, y, z) {
    const pot = group(parent, x, y, z);
    mesh(
      pot,
      lathe([
        [0.11, 0],
        [0.137, 0.025],
        [0.155, 0.196],
        [0.17, 0.204],
        [0.168, 0.227],
        [0.148, 0.232],
      ]),
      glazedClay,
      0,
      0,
      0,
    );
    cyl(pot, 0, 0.209, 0, 0.145, 0.143, 0.014, "#5b4939", 28);
    const leaf = new T.Shape();
    leaf.moveTo(0, 0);
    leaf.bezierCurveTo(-0.075, 0.043, -0.126, -0.058, 0, -0.176);
    leaf.bezierCurveTo(0.102, -0.08, 0.087, 0.038, 0, 0);
    const geo = new T.ShapeGeometry(leaf, 7),
      pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++)
      pos.setZ(i, 0.033 * (1 - Math.min(1, Math.abs(pos.getX(i)) / 0.076)));
    geo.computeVertexNormals();
    const tones = ["#677d49", "#96a76b", "#718d58", "#9aaa77"].map((c) =>
      material(c, { side: T.DoubleSide, roughness: 0.62, flatShading: false }),
    );
    for (let i = 0; i < 6; i++) {
      const dx = Math.cos(i * 2.4) * 0.31,
        len = 0.47 + 0.51 * (0.5 + 0.5 * Math.cos(i * 1.68));
      const points = [
        new T.Vector3(0, 0.21, 0),
        new T.Vector3(dx * 0.63, 0.26, 0.06),
        new T.Vector3(dx, 0.13, 0.22),
        new T.Vector3(dx + 0.043, -len * 0.42, 0.27),
        new T.Vector3(dx - 0.06, -len, 0.33),
      ];
      const vine = new T.CatmullRomCurve3(points);
      mesh(pot, new T.TubeGeometry(vine, 18, 0.006, 6, false), tones[0], 0, 0, 0);
      for (let j = 1; j <= 10; j++) {
        const q = vine.getPoint(j / 11),
          sprout = mesh(pot, geo, tones[(i + j) % 4], q.x, q.y, q.z);
        sprout.rotation.set(-0.3 + 0.26 * Math.cos(j), 0.65 * Math.sin(i + j), j % 2 ? 0.79 : -0.84);
        sprout.scale.setScalar(1.09 - j * 0.031);
      }
    }
  }
  function napkinAndSpoon(parent, x, y, z, yaw) {
    const setting = group(parent, x, y, z);
    setting.rotation.y = yaw;
    const corners = [
      [-0.093, 0.004, -0.112],
      [0.088, 0.006, -0.109],
      [0.099, 0.004, 0.096],
      [-0.091, 0.004, 0.113],
    ];
    const fold = new T.BufferGeometry();
    fold.setAttribute(
      "position",
      new T.Float32BufferAttribute([...corners.flat(), -0.014, 0.016, -0.109, 0.016, 0.013, 0.107], 3),
    );
    fold.setAttribute("uv", new T.Float32BufferAttribute([0, 1, 1, 1, 1, 0, 0, 0, 0.43, 1, 0.57, 0], 2));
    fold.setIndex([0, 3, 5, 0, 5, 4, 4, 5, 2, 4, 2, 1]);
    fold.computeVertexNormals();
    mesh(setting, fold, linen, 0, 0, 0);
    const spoon = group(setting, 0.035, 0.02, -0.003);
    spoon.rotation.y = 0.12;
    const bowl = mesh(
      spoon,
      new T.SphereGeometry(1, 20, 10, 0, twoPi, Math.PI / 2, Math.PI / 2),
      spoonMetal,
      0,
      0.012,
      -0.053,
    );
    bowl.scale.set(0.023, 0.012, 0.035);
    const stem = easedBox(spoon, 0, 0.009, 0.038, 0.011, 0.006, 0.13, 0.002, spoonMetal);
    stem.rotation.x = -0.045;
  }
  const spoonMetal = new T.MeshPhysicalMaterial({
    color: "#c2ad87",
    metalness: 0.82,
    roughness: 0.28,
    side: T.DoubleSide,
  });
  const pageInk = S.canvas(192, 240, (c, w, h) => {
    c.fillStyle = "#e7dcc4";
    c.fillRect(0, 0, w, h);
    for (let col = 0; col < 7; col++) {
      c.fillStyle = col ? "#776c5a" : "#50665b";
      for (let j = 0; j < 14 - (col % 3); j++) {
        c.fillRect(w - 23 - col * 19, 19 + j * 11, 2, 6);
        c.fillRect(w - 28 - col * 19, 21 + j * 11, 8, 1.5);
      }
    }
    c.fillStyle = "#a06e52";
    c.fillRect(16, 197, 15, 17);
  });
  const printPage = new T.MeshStandardMaterial({ map: pageInk, roughness: 1 });
  function printedPage(page) {
    // The top face of the page block carries the ink; no parallel overlay.
    page.material = [
      page.material,
      page.material,
      printPage,
      page.material,
      page.material,
      page.material,
    ];
  }
  // Rain lives on the outside window panes, never on the counter or display cabinet.
  const atmosphere = { daylight: { value: 1 }, rain: { value: 0 }, time: { value: 0 } };
  const rainMaterial = new T.ShaderMaterial({
    uniforms: { time: atmosphere.time, rain: atmosphere.rain },
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    vertexShader: `
      varying vec2 panePosition;
      varying vec2 paneUV;
      void main() {
        panePosition = position.xy;
        paneUV = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      varying vec2 panePosition;
      varying vec2 paneUV;
      uniform float time;
      uniform float rain;
      float hash(float n) { return fract(sin(n*91.37)*43127.12); }
      void main() {
        float x = (panePosition.x - panePosition.y*.025)*23.;
        float column = floor(x);
        float seed = hash(column);
        float across = abs(fract(x)-.13-.70*seed);
        float cycle = fract(panePosition.y*1.68 + time*(.29+.15*seed) + seed);
        float narrow = 1.-smoothstep(.004, .04, across);
        float streak = smoothstep(.47, .82, cycle)*narrow;
        float droplet = (1.-smoothstep(.025,.105,length(vec2(across*1.8,(cycle-.82)*1.8))));
        float rim = smoothstep(.0,.025,min(min(paneUV.x,paneUV.y),min(1.-paneUV.x,1.-paneUV.y)));
        gl_FragColor = vec4(.44,.57,.66, rain*rim*(streak*.16+droplet*.19));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  function rainPane(pane) {
    const droplets = new T.Mesh(pane.geometry, rainMaterial);
    droplets.position.z = 0.002;
    droplets.renderOrder = 1;
    droplets.userData.rain = true;
    pane.add(droplets);
    return droplets;
  }
  function windowLight(parent, left, spans) {
    const rays = group(parent);
    const lightMaterial = new T.ShaderMaterial({
      uniforms: { daylight: atmosphere.daylight, time: atmosphere.time },
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      side: T.DoubleSide,
      vertexShader: `
        varying vec2 beamUV;
        void main() {
          beamUV = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        }`,
      fragmentShader: `
        varying vec2 beamUV;
        uniform float daylight;
        uniform float time;
        void main() {
          float taper = sin(beamUV.y*3.14159265);
          float falloff = pow(1.-beamUV.x,2.);
          float shimmer = .84+.16*sin(beamUV.y*17.+beamUV.x*10.+time*.34);
          gl_FragColor = vec4(.89,.61,.28,daylight*taper*falloff*shimmer*.062);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    for (const z of spans) {
      const beam = new T.BufferGeometry();
      beam.setAttribute(
        "position",
        new T.Float32BufferAttribute(
          [
            left + 0.2,
            1.82,
            z + 0.14,
            left + 4.7,
            0.055,
            z - 3.1,
            left + 0.2,
            3.32,
            z + 0.14,
            left + 4.7,
            0.48,
            z - 3.165,
          ],
          3,
        ),
      );
      beam.setAttribute("uv", new T.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 1, 1], 2));
      beam.setIndex([0, 1, 2, 2, 1, 3]);
      const shape = new T.Mesh(beam, lightMaterial);
      rays.add(shape);
    }
    return rays;
  }
  return {
    transom,
    cushionPrint,
    distantGarden,
    lantern,
    valance,
    maple,
    gardenHorizon,
    plantGarden,
    mountPrint,
    arrangement,
    sideboard,
    printedPage,
    trailingPlant,
    napkinAndSpoon,
    opal,
    washi,
    atmosphere,
    rainPane,
    windowLight,
  };
};
