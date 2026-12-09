"use strict";
window.createSurfaces = function (T) {
  let seed = 127463;
  const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  function canvas(w, h, paint) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    paint(c.getContext("2d"), w, h);
    const tex = new T.CanvasTexture(c);
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }
  function noise(ctx, w, h, amount) {
    const im = ctx.getImageData(0, 0, w, h);
    for (let i = 0; i < im.data.length; i += 4) {
      const v = (rand() - 0.5) * amount;
      for (let k = 0; k < 3; k++) im.data[i + k] += v;
    }
    ctx.putImageData(im, 0, 0);
  }
  function wash(ctx, w, h, strength) {
    for (let i = 0; i < 18; i++) {
      const x = rand() * w,
        y = rand() * h,
        spread = 0.12 * w + rand() * 0.3 * w;
      const tone = ctx.createRadialGradient(x, y, 0, x, y, spread);
      tone.addColorStop(
        0,
        i % 3 === 0 ? "rgba(122,86,53," + strength + ")" : "rgba(251,230,192," + strength + ")",
      );
      tone.addColorStop(1, "rgba(212,175,128,0)");
      ctx.fillStyle = tone;
      ctx.fillRect(0, 0, w, h);
    }
  }
  function plank(ctx, x, y, w, h, base, subtle = false) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.fillStyle = base;
    ctx.fillRect(x, y, w, h);
    for (let i = 0; i < 45; i++) {
      const ly = y + rand() * h;
      ctx.beginPath();
      ctx.moveTo(x, ly);
      ctx.bezierCurveTo(
        x + w * 0.3,
        ly + rand() * h * 0.14,
        x + w * 0.65,
        ly - rand() * h * 0.15,
        x + w,
        ly + 0.5,
      );
      ctx.strokeStyle =
        i % 4
          ? subtle
            ? "rgba(64,48,36,.032)"
            : "rgba(65,36,17,.09)"
          : subtle
            ? "rgba(241,218,178,.06)"
            : "rgba(254,226,172,.14)";
      ctx.lineWidth = 0.4 + rand() * 1.8;
      ctx.stroke();
    }
    ctx.restore();
  }
  const wood = canvas(512, 256, (c, w, h) => {
    plank(c, 0, 0, w, h, "#b18a66");
    // Long, nested growth rings read on the wide faces of joinery.
    for (let i = 0; i < 18; i++) {
      const y = 31 + i * 9.5;
      c.beginPath();
      c.moveTo(-4, y);
      c.bezierCurveTo(131, y + 2, 166, y + 7, 220, y + 10 + 7 * Math.cos(i * 0.45));
      c.bezierCurveTo(276, y + 15 + 8 * Math.cos(i * 0.38), 315, y - 3, 388, y - 2);
      c.quadraticCurveTo(449, y - 5, w + 4, y);
      c.lineWidth = i % 4 ? 0.85 : 1.45;
      c.strokeStyle = i % 3 ? "rgba(93,63,39,.12)" : "rgba(224,194,154,.20)";
      c.stroke();
    }
    noise(c, w, h, 7);
    wash(c, w, h, 0.055);
  });
  const lacquer = canvas(256, 256, (c, w, h) => {
    c.fillStyle = "#758777";
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 140; i++) {
      const x = rand() * w,
        y = rand() * h;
      c.fillStyle = i % 3 ? "rgba(55,74,61,.11)" : "rgba(195,195,157,.17)";
      c.fillRect(x, y, 0.6 + rand(), 10 + rand() * 25);
    }
    noise(c, w, h, 3);
  });
  const porcelain = canvas(256, 256, (c, w, h) => {
    c.fillStyle = "#ede8dc";
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 510; i++) {
      c.fillStyle = i % 6 ? "rgba(147,130,99,.18)" : "rgba(120,105,82,.38)";
      c.beginPath();
      c.arc(rand() * w, rand() * h, 0.28 + rand() * 0.62, 0, Math.PI * 2);
      c.fill();
    }
  });
  const plaster = canvas(256, 256, (c, w, h) => {
    c.fillStyle = "#e9dabe";
    c.fillRect(0, 0, w, h);
    noise(c, w, h, 12);
    wash(c, w, h, 0.06);
    for (let n = 0; n < 210; n++) {
      c.strokeStyle = "#af9c7720";
      c.beginPath();
      const x = rand() * w,
        y = rand() * h;
      c.moveTo(x, y);
      c.quadraticCurveTo(x + 3, y - 1, x + 7, y - 2);
      c.stroke();
    }
  });
  const floor = canvas(512, 512, (c, w, h) => {
    c.fillStyle = "#a49178";
    c.fillRect(0, 0, w, h);
    c.translate(256, 256);
    c.rotate(Math.PI / 4);
    const unit = 512 / (8 * Math.SQRT2),
      n = 4,
      pal = ["#b59f82", "#bca789", "#c1a98a", "#b9a185", "#bca68c"];
    for (let i = -18; i < 18; i++)
      for (let j = -6; j < 7; j++) {
        const x = (i + j * 2 * n) * unit,
          y = i * unit;
        plank(c, x + 0.32, y + 0.32, unit * n - 0.65, unit - 0.65, pal[Math.floor(rand() * 5)], true);
        c.save();
        c.translate(x + n * unit, y + unit);
        c.rotate(-Math.PI / 2);
        plank(c, 0.32, 0.32, unit * n - 0.65, unit - 0.65, pal[Math.floor(rand() * 5)], true);
        c.restore();
      }
  });
  const stone = canvas(512, 512, (c, w, h) => {
    c.fillStyle = "#79786d";
    c.fillRect(0, 0, w, h);
    const pal = ["#b4af9c", "#a9aa9d", "#bcb7a5", "#aaa698", "#c3bda9"];
    for (let y = -1; y < 8; y++)
      for (let j = -1; j < 5; j++) {
        const x = j * 128 + (y % 2) * 64;
        c.fillStyle = pal[Math.floor(rand() * 5)];
        c.beginPath();
        c.roundRect(x + 2, y * 64 + 2, 125, 61, 3);
        c.fill();
        c.strokeStyle = "#e1dac842";
        c.stroke();
      }
    noise(c, w, h, 19);
  });
  const marble = canvas(512, 256, (c, w, h) => {
    c.fillStyle = "#e2d7bd";
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 15; i++) {
      c.beginPath();
      const x = rand() * w;
      c.moveTo(x, 0);
      c.bezierCurveTo(x - 60, 85, x + 85, 145, x + 100, 256);
      c.strokeStyle = "#97887135";
      c.lineWidth = 0.4 + rand() * 2;
      c.stroke();
    }
    noise(c, w, h, 8);
  });
  const checker = canvas(256, 256, (c) => {
    for (let x = 0; x < 8; x++)
      for (let y = 0; y < 8; y++) {
        c.fillStyle = (x + y) % 2 ? "#393c33" : "#e6dcc2";
        c.fillRect(x * 32, y * 32, 32, 32);
      }
    noise(c, 256, 256, 13);
  });
  function mapped(tex, color = "#ffffff", rx = 1, ry = 1, roughness = 0.85) {
    const map = tex.clone();
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.repeat.set(rx, ry);
    map.needsUpdate = true;
    return new T.MeshStandardMaterial({ map, color, roughness });
  }
  // Albedo and relief share the same tile boundaries, including the grout.
  function tileSheet(relief) {
    return canvas(512, 256, (c, w, h) => {
      const tones = ["#9ba998", "#aebaa6", "#a6b49f", "#98a996", "#abb9a3", "#a2af9c"];
      c.fillStyle = relief ? "#616161" : "#d0c5a9";
      c.fillRect(0, 0, w, h);
      for (let row = 0; row < 4; row++) {
        for (let col = -1; col < 4; col++) {
          const x = col * 128 + (row % 2) * 64;
          const y = row * 64;
          const tint = c.createLinearGradient(x, y, x + 24, y + 61);
          tint.addColorStop(0, relief ? "#a5a5a5" : "#b7c3b1");
          tint.addColorStop(0.1, relief ? "#cdcdcd" : tones[(col + 7 + row * 3) % tones.length]);
          tint.addColorStop(1, relief ? "#ababab" : tones[(col + 9 + row) % tones.length]);
          c.fillStyle = tint;
          c.beginPath();
          c.roundRect(x + 1.5, y + 1.5, 125, 61, 3);
          c.fill();
        }
      }
      if (!relief) noise(c, w, h, 6);
    });
  }
  const tileFinish = mapped(tileSheet(false), "#ffffff", 2, 1, 0.36);
  tileFinish.bumpMap = tileSheet(true);
  tileFinish.bumpMap.wrapS = tileFinish.bumpMap.wrapT = T.RepeatWrapping;
  tileFinish.bumpMap.repeat.copy(tileFinish.map.repeat);
  tileFinish.bumpMap.colorSpace = T.NoColorSpace;
  tileFinish.bumpScale = 0.003;

  // A single woven swatch supplies the cushions' colour and fine thread relief.
  const weave = canvas(128, 128, (c, w, h) => {
    c.fillStyle = "#d1cbbc";
    c.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 4) {
      c.fillStyle = "rgba(112,103,83,.20)";
      c.fillRect(0, y, w, 1);
      for (let x = (y % 8) / 2; x < w; x += 4) {
        c.fillStyle = "rgba(255,249,227,.48)";
        c.fillRect(x, y + 1, 1.7, 2.6);
      }
    }
    for (let i = 0; i < 48; i++) {
      c.fillStyle = "rgba(109,100,82,.16)";
      c.fillRect(rand() * w, rand() * h, 2 + rand() * 5, 1);
    }
  });
  function upholstery(color) {
    const fabric = mapped(weave, color, 2, 1, 0.94);
    fabric.bumpMap = fabric.map;
    fabric.bumpScale = 0.0008;
    return fabric;
  }
  const joinedOak = canvas(512, 512, (c, w, h) => {
    const tones = ["#b58b62", "#c09972", "#b68d67", "#c49a70", "#bf9268"];
    for (let i = 0; i < tones.length; i++) {
      const y = Math.floor((i * h) / tones.length),
        end = Math.ceil(((i + 1) * h) / tones.length);
      plank(c, 0, y, w, end - y, tones[i], true);
      c.fillStyle = "rgba(84,62,45,.26)";
      c.fillRect(0, y, w, 1.1);
    }
    noise(c, w, h, 5);
  });
  const ceilingWood = canvas(512, 256, (c, w, h) => {
    const tones = ["#ab896b", "#b39272", "#a98767", "#b08c6b"];
    for (let row = 0; row < 4; row++) {
      plank(c, 0, row * 64, w, 64, tones[row], true);
      c.fillStyle = "#8d7156";
      c.fillRect(0, row * 64, w, 1.5);
    }
  });
  function sign(
    lines,
    { bg = "#e6d5b1", ink = "#42382c", vertical = false, chalk = false, width = 768, height = 360 } = {},
  ) {
    const tex = canvas(width, height, (c, w, h) => {
      c.fillStyle = bg;
      c.fillRect(0, 0, w, h);
      noise(c, w, h, chalk ? 16 : 8);
      c.strokeStyle = chalk ? "#eee1bb6b" : "#7a62483f";
      c.lineWidth = 2;
      c.strokeRect(11, 11, w - 22, h - 22);
      c.fillStyle = ink;
      c.textAlign = "center";
      c.textBaseline = "middle";
      if (vertical) {
        const a = [...lines[0]];
        const sz = Math.min(w * 0.36, (h * 0.76) / a.length);
        c.font = "600 " + sz + 'px "Mikkauo Song","Noto Serif SC",serif';
        a.forEach((v, i) => c.fillText(v, w * 0.55, h * 0.1 + (i + 0.5) * sz));
        c.font = w * 0.085 + 'px "Mikkauo Song","Noto Serif SC",serif';
        c.fillText(lines[1] || "", w * 0.5, h * 0.9);
      } else {
        const sizes =
          lines.length === 1 ? [0.52] : lines.length === 2 ? [0.37, 0.12] : [0.29, 0.14, 0.11];
        const yy = lines.length === 1 ? [0.5] : lines.length === 2 ? [0.4, 0.76] : [0.31, 0.59, 0.8];
        lines.forEach((s, i) => {
          c.font =
            (i === 0 ? "600 " : "") +
            Math.min(h * sizes[i], ((w * 0.85) / Math.max(1, s.length)) * 1.15) +
            "px " +
            (i === 0 ? '"Mikkauo Song",serif' : '"Cormorant Garamond","Mikkauo Song",serif');
          c.fillText(s, w * 0.5, h * yy[i], w * 0.9);
        });
      }
    });
    return new T.MeshStandardMaterial({ map: tex, roughness: 0.93, side: T.DoubleSide });
  }
  function catMap() {
    const tex = canvas(192, 224, (c) => {
      const outline = (fill, points) => {
        c.beginPath();
        points(c);
        c.closePath();
        c.fillStyle = fill;
        c.fill();
        c.lineWidth = 4;
        c.strokeStyle = "#5a5042";
        c.stroke();
      };
      outline("#fbecd1", (p) => {
        p.moveTo(42, 76);
        p.lineTo(40, 29);
        p.quadraticCurveTo(54, 27, 75, 50);
        p.quadraticCurveTo(92, 42, 113, 48);
        p.lineTo(145, 22);
        p.lineTo(151, 77);
        p.bezierCurveTo(164, 96, 149, 121, 126, 126);
        p.bezierCurveTo(141, 143, 150, 171, 137, 188);
        p.bezierCurveTo(164, 193, 166, 176, 174, 174);
        p.bezierCurveTo(192, 181, 177, 208, 144, 204);
        p.lineTo(61, 205);
        p.bezierCurveTo(35, 194, 49, 150, 67, 129);
        p.bezierCurveTo(37, 124, 28, 96, 42, 76);
      });
      c.fillStyle = "#ad7246";
      c.beginPath();
      c.moveTo(43, 38);
      c.quadraticCurveTo(100, 61, 66, 85);
      c.lineTo(43, 73);
      c.fill();
      c.fillStyle = "#514b43";
      c.beginPath();
      c.ellipse(121, 151, 12, 23, -0.5, 0, 7);
      c.fill();
      for (const x of [68, 117]) {
        c.beginPath();
        c.arc(x, 90, 6, Math.PI, Math.PI * 2);
        c.stroke();
      }
      c.fillStyle = "#a57a6a";
      c.fillRect(89, 98, 7, 5);
    });
    return new T.MeshStandardMaterial({
      map: tex,
      transparent: true,
      alphaTest: 0.35,
      side: T.DoubleSide,
      roughness: 1,
    });
  }
  const snapshot = canvas(120, 148, (c, w, h) => {
    c.fillStyle = "#9a9278";
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#e6cfa2";
    c.fillRect(10, 10, 100, 84);
    c.fillStyle = "#745b40";
    c.fillRect(52, 10, 5, 84);
    c.fillRect(10, 48, 100, 4);
    c.fillRect(0, 100, w, 48);
    c.fillStyle = "#677658";
    c.beginPath();
    c.ellipse(77, 95, 18, 6, 0, 0, Math.PI * 2);
    c.fill();
    noise(c, w, h, 21);
  });
  // Watercolour branch cards have cut-out silhouettes and veins at the scale of a leaf.
  function gardenCard(variant) {
    const tex = canvas(300, 370, (c, w, h) => {
      const palettes = [
        ["#475e43", "#698258", "#8e9c64", "#aab47b"],
        ["#4e6349", "#759575", "#91a982", "#b1ba8c"],
      ];
      const palette = palettes[variant % 2];
      function leaf(x, y, a, len, tone) {
        c.save();
        c.translate(x, y);
        c.rotate(a);
        const d = len * 0.27;
        c.fillStyle = tone;
        c.beginPath();
        c.moveTo(0, 1);
        c.bezierCurveTo(-d * 1.15, -len * 0.3, -d, -len * 0.68, len * 0.08, -len);
        c.quadraticCurveTo(d * 1.55, -len * 0.48, 0, 1);
        c.fill();
        c.strokeStyle = "#e1dab34d";
        c.lineWidth = 0.8;
        c.beginPath();
        c.moveTo(0, -2);
        c.quadraticCurveTo(d * 0.15, -len * 0.42, len * 0.065, -len * 0.92);
        c.stroke();
        for (let i = 1; i < 4; i++) {
          c.beginPath();
          c.moveTo(d * 0.07, -len * i * 0.18);
          c.lineTo((i % 2 ? -1 : 1) * d * 0.61, -len * (i * 0.18 + 0.14));
          c.stroke();
        }
        c.restore();
      }
      for (let j = 0; j < 12; j++) {
        const x0 = w * 0.49 + (rand() - 0.5) * 27,
          y0 = h * 0.98,
          dx = (j / 11 - 0.5) * w * 0.78,
          dy = -(h * 0.49 + rand() * h * 0.31);
        c.strokeStyle = "#65714e";
        c.lineWidth = 1.4 + rand() * 1.5;
        c.beginPath();
        c.moveTo(x0, y0);
        c.quadraticCurveTo(x0 + dx * 0.4, y0 + dy * 0.67, x0 + dx, y0 + dy);
        c.stroke();
        for (let k = 0; k < 11; k++) {
          const t = 0.16 + k * 0.077,
            x = x0 + dx * t * (0.8 + 0.2 * t),
            y = y0 + dy * t;
          leaf(
            x,
            y,
            (k % 2 ? 1 : -1) * (0.63 + rand() * 0.62) + (dx / w) * 0.5,
            18 + rand() * 24,
            palette[(j + k) % 4],
          );
        }
        if (variant === 1 && j % 3 === 0) {
          const x = x0 + dx,
            y = y0 + dy;
          for (let k = 0; k < 24; k++) {
            const a = k * 2.4,
              r = Math.sqrt(k / 24) * 17,
              px = x + Math.cos(a) * r,
              py = y + Math.sin(a) * r * 0.7;
            const tone = ["#989bb0", "#b8b5c8", "#cec7d4", "#acb0c8"][k % 4];
            for (let z = 0; z < 4; z++) {
              const q = (z * Math.PI) / 2 + a;
              c.fillStyle = tone;
              c.beginPath();
              c.ellipse(px + Math.cos(q) * 2.3, py + Math.sin(q) * 2.3, 3.2, 1.9, q, 0, Math.PI * 2);
              c.fill();
            }
            c.fillStyle = "#ddd4ae";
            c.fillRect(px - 0.6, py - 0.6, 1.2, 1.2);
          }
        }
      }
    });
    return new T.MeshStandardMaterial({
      map: tex,
      side: T.DoubleSide,
      alphaTest: 0.38,
      alphaToCoverage: true,
      roughness: 0.97,
    });
  }
  const floorFinish = mapped(floor, "#e7d9c3", 3, 2, 0.61);
  const satin = canvas(128, 128, (ctx, w, h) => {
    ctx.fillStyle = "#bcbcbc";
    ctx.fillRect(0, 0, w, h);
    noise(ctx, w, h, 22);
  });
  satin.colorSpace = T.NoColorSpace;
  satin.wrapS = satin.wrapT = T.RepeatWrapping;
  satin.repeat.set(9, 7);
  floorFinish.roughnessMap = satin;
  const sky = canvas(512, 256, (c, w, h) => {
    let gr = c.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, "#a1bec5");
    gr.addColorStop(0.48, "#f8e6ba");
    gr.addColorStop(0.65, "#a39d75");
    gr.addColorStop(1, "#645b46");
    c.fillStyle = gr;
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#fff1d2";
    c.fillRect(356, 94, 55, 33);
  });
  sky.mapping = T.EquirectangularReflectionMapping;
  return {
    canvas,
    rand,
    wood: mapped(wood),
    tableOak: mapped(joinedOak, "#fff3df", 1, 1, 0.47),
    ceiling: mapped(ceilingWood, "#faead5", 2, 12, 0.89),
    tileFinish,
    upholstery,
    porcelain,
    walnut: mapped(wood, "#987d65", 1, 1, 0.56),
    dark: mapped(wood, "#775f49"),
    sage: mapped(lacquer, "#e6e4d2", 1, 1, 0.53),
    plaster: mapped(plaster, "#ffffff", 4, 2.5),
    floor: floorFinish,
    gardenCards: [gardenCard(0), gardenCard(1)],
    stone: mapped(stone, "#ede8d8", 6, 6),
    marble: mapped(marble),
    checker: mapped(checker),
    sky,
    sign,
    catMap,
    snapshot: new T.MeshStandardMaterial({ map: snapshot, roughness: 0.87 }),
  };
};
