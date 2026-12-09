/* Optional build-time utilities; the published site runs directly from disk. */
import { createRequire } from "node:module";
import { readdir, readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const sharp = require(process.env.MIKKAUO_SHARP || "sharp");
const assets = fileURLToPath(new URL("../assets/", import.meta.url));
const files = await readdir(assets);
const jobs = new Set(process.argv.slice(2));
const runAll = !jobs.size;

// Existing WebP masters remain valid links; responsive variants never upscale.
for (const title of ["cafe-interior", "cafe-night"]) {
  if (!(runAll || jobs.has("--covers"))) break;
  const source = join(assets, title + ".webp");
  if (!files.includes(title + ".webp")) continue;
  const { width: natural } = await sharp(source).metadata();
  const widths = new Set([640, 1280, 1920, 2560].map((width) => Math.min(width, natural)));
  for (const width of widths) {
    const output = join(assets, title + "-" + width);
    const resize = sharp(source).resize({ width, withoutEnlargement: true });
    await resize
      .clone()
      .webp({ quality: 84 })
      .toFile(output + ".webp");
    await resize.avif({ quality: 51, effort: 4 }).toFile(output + ".avif");
    console.log("Prepared", title, width);
  }
}

if (runAll || jobs.has("--images")) {
  for (const name of files) {
    if (![".webp", ".png", ".jpg"].includes(extname(name))) continue;
    if (/^(?:icon-|apple-touch-icon|og-cover|cafe-interior|cafe-night)/.test(name)) continue;
    const path = join(assets, name);
    const output = path.slice(0, -extname(path).length) + ".avif";
    await sharp(path).avif({ quality: 52, effort: 4 }).toFile(output);
    console.log("Prepared", name, "AVIF");
  }
}

if (runAll || jobs.has("--brand")) {
  const fish = await readFile(join(assets, "fish.svg"));
  for (const [size, name] of [
    [32, "icon-32"],
    [180, "apple-touch-icon"],
    [192, "icon-192"],
    [512, "icon-512"],
  ]) {
    await sharp(fish, { density: 720 })
      .resize(size, size)
      .png()
      .toFile(join(assets, name + ".png"));
  }

  const cover = await sharp(join(assets, "cafe-interior.webp"))
    .extract({ left: 0, top: 393, width: 836, height: 631 })
    .resize(716, 630, { fit: "cover", position: "left bottom" })
    .toBuffer();
  const type = await readFile(join(assets, "share-title.svg"));
  await sharp({
    create: { width: 1200, height: 630, channels: 3, background: "#203E34" },
  })
    .composite([
      { input: cover, left: 484, top: 0 },
      { input: type, left: 0, top: 0 },
    ])
    .jpeg({ quality: 87, mozjpeg: true })
    .toFile(join(assets, "og-cover.jpg"));
  console.log("Prepared sharing artwork and four icons");
}
